import { Container, Sprite, Texture, type FederatedPointerEvent } from 'pixi.js'
import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import type { EngineSize } from '~/engine/types'
import {
  clampLights3DParam,
  type Lights3DLayer,
  type Lights3DType,
} from '@/layers/lights3d/model'

export interface Lights3DTransform {
  offsetX: number
  offsetY: number
  scale: number
  scaleX?: number
  scaleY?: number
  rotation: number
  opacity: number
  zIndex: number
}

/** Lighting needs crisper edges than fog, but the scene is simple enough to stay cheap. */
const CANVAS_MAX_SIDE = 1600
const FOV = 50
const WALL_Z = -4
const WALL_WIDTH = 40
const WALL_HEIGHT = 16
const FLOOR_DEPTH = 16
/** Surface colour in light-pools mode: pale, so pools show the light's own colour. */
const LIGHT_POOL_SURFACE = '#c8c8c8'
/** Lights per counted type are spread across this width. */
const LANE_WIDTH = 9
/** Golden angle: spreads per-light phases so lights never move in lockstep. */
const PHASE_STEP = 2.39996

/** Base intensities at 100% (three.js physical units, tuned for this stage). */
const BASE_INTENSITY: Record<Lights3DType, number> = {
  ambient: 1.6,
  hemisphere: 2.6,
  directional: 3.2,
  point: 28,
  spot: 140,
  rectArea: 9,
}

const BEAM_VERTEX_SHADER = /* glsl */ `
  varying float vT;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    // Unit cone: apex at y = 0, base at y = -1.
    vT = -position.y;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = normalize(-mv.xyz);
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mv;
  }
`

/** Haze inside a spot light's cone: brightest at the lens and along the axis. */
const BEAM_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vT;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float facing = pow(abs(dot(normalize(vNormal), normalize(vView))), 2.0);
    float along = pow(1.0 - clamp(vT, 0.0, 1.0), 1.3) * smoothstep(0.0, 0.06, vT);
    gl_FragColor = vec4(uColor * uOpacity * facing * along, 1.0);
  }
`

interface LightRig {
  key: string
  lights: THREE.Light[]
  /** Spot / directional aim points. */
  targets: THREE.Object3D[]
  glows: THREE.Sprite[]
  beams: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[]
  panels: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[]
}

let rectAreaInitialized = false

function createGlowTexture(): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.18, 'rgba(255,255,255,0.75)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.18)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** Horizontal slot for light `i` of `count`, centred on the stage. */
function lane(i: number, count: number): number {
  return count === 1 ? 0 : (i / (count - 1) - 0.5) * LANE_WIDTH
}

/**
 * A three.js stage (back wall + floor) lit by one type of light, rendered offscreen and
 * composited into the Pixi stack as a full-frame sprite. Light motion is a pure function of
 * elapsed time, so preview, seeking and export match.
 */
export class PixiLights3DRenderer {
  private readonly container: Container
  private readonly sprite: Sprite
  private readonly canvas: HTMLCanvasElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly surfaceMaterial: THREE.MeshStandardMaterial
  private readonly wall: THREE.Mesh
  private readonly floor: THREE.Mesh
  private readonly wallGeometry: THREE.PlaneGeometry
  private readonly floorGeometry: THREE.PlaneGeometry
  private readonly glowTexture: THREE.CanvasTexture
  private readonly beamGeometry: THREE.ConeGeometry
  private readonly panelGeometry: THREE.PlaneGeometry
  private readonly rigRoot = new THREE.Group()
  private rig: LightRig | null = null
  private texture: Texture | null = null
  private canvasKey = ''
  private disposed = false
  private readonly tmpColor = new THREE.Color()
  private readonly tmpDir = new THREE.Vector3()
  private selectionBounds = { x: 0, y: 0, width: 0, height: 0 }
  private pointerDownHandler?: (event: FederatedPointerEvent) => void

  /** `container` is owned by the caller and already attached to the layer stack. */
  constructor(container: Container) {
    this.container = container

    this.sprite = new Sprite(Texture.EMPTY)
    this.sprite.anchor.set(0.5)
    this.sprite.eventMode = 'none'
    this.container.addChild(this.sprite)

    this.canvas = document.createElement('canvas')
    this.canvas.width = 64
    this.canvas.height = 64
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      // Export reads the canvas after the frame; keep the last image around.
      preserveDrawingBuffer: true,
    })
    this.renderer.setPixelRatio(1)
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    if (!rectAreaInitialized) {
      RectAreaLightUniformsLib.init()
      rectAreaInitialized = true
    }

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60)
    this.camera.position.set(0, 1.7, 7)
    this.camera.lookAt(0, 1.6, -2)

    this.surfaceMaterial = new THREE.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.6, metalness: 0.1 })
    this.wallGeometry = new THREE.PlaneGeometry(WALL_WIDTH, WALL_HEIGHT)
    const wall = new THREE.Mesh(this.wallGeometry, this.surfaceMaterial)
    wall.position.set(0, WALL_HEIGHT / 2, WALL_Z)
    this.scene.add(wall)
    this.wall = wall

    this.floorGeometry = new THREE.PlaneGeometry(WALL_WIDTH, FLOOR_DEPTH)
    const floor = new THREE.Mesh(this.floorGeometry, this.surfaceMaterial)
    floor.rotation.x = -Math.PI / 2
    floor.position.set(0, 0, WALL_Z + FLOOR_DEPTH / 2)
    this.scene.add(floor)
    this.floor = floor

    this.glowTexture = createGlowTexture()
    this.beamGeometry = new THREE.ConeGeometry(1, 1, 40, 1, true)
    this.beamGeometry.translate(0, -0.5, 0)
    this.panelGeometry = new THREE.PlaneGeometry(1, 1)
    this.scene.add(this.rigRoot)
  }

  private ensureCanvas(size: EngineSize) {
    const scale = Math.min(1, CANVAS_MAX_SIDE / Math.max(size.width, size.height))
    const w = Math.max(64, Math.round(size.width * scale))
    const h = Math.max(64, Math.round(size.height * scale))
    const key = `${w}x${h}`
    if (key === this.canvasKey && this.texture) return
    this.canvasKey = key
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    // Keep the stage filling portrait frames: widen the vertical FOV a little when narrow.
    this.camera.fov = w >= h ? FOV : Math.min(75, FOV * (1 + (h / w - 1) * 0.35))
    this.camera.updateProjectionMatrix()
    this.texture?.destroy(false)
    this.texture = Texture.from(this.canvas)
    this.sprite.texture = this.texture
  }

  private disposeRig() {
    const rig = this.rig
    if (!rig) return
    for (const light of rig.lights) light.dispose()
    for (const glow of rig.glows) glow.material.dispose()
    for (const beam of rig.beams) beam.material.dispose()
    for (const panel of rig.panels) panel.material.dispose()
    this.rigRoot.clear()
    this.rig = null
  }

  /** Rebuild the lights when the type or count changes (three.js recompiles shaders then). */
  private ensureRig(type: Lights3DType, count: number) {
    const key = `${type}:${count}`
    if (this.rig?.key === key) return
    this.disposeRig()
    const rig: LightRig = { key, lights: [], targets: [], glows: [], beams: [], panels: [] }
    const addGlow = () => {
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTexture,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          toneMapped: false,
        }),
      )
      this.rigRoot.add(glow)
      rig.glows.push(glow)
    }

    if (type === 'ambient') {
      rig.lights.push(new THREE.AmbientLight())
    } else if (type === 'hemisphere') {
      rig.lights.push(new THREE.HemisphereLight())
    } else if (type === 'directional') {
      const light = new THREE.DirectionalLight()
      const target = new THREE.Object3D()
      light.target = target
      rig.lights.push(light)
      rig.targets.push(target)
      this.rigRoot.add(target)
    } else {
      for (let i = 0; i < count; i++) {
        if (type === 'point') {
          rig.lights.push(new THREE.PointLight(0xffffff, 1, 0, 2))
          addGlow()
        } else if (type === 'spot') {
          const light = new THREE.SpotLight(0xffffff, 1, 0, 0.4, 0.35, 2)
          const target = new THREE.Object3D()
          light.target = target
          rig.lights.push(light)
          rig.targets.push(target)
          this.rigRoot.add(target)
          const beam = new THREE.Mesh(
            this.beamGeometry,
            new THREE.ShaderMaterial({
              vertexShader: BEAM_VERTEX_SHADER,
              fragmentShader: BEAM_FRAGMENT_SHADER,
              uniforms: { uColor: { value: new THREE.Color() }, uOpacity: { value: 0 } },
              blending: THREE.AdditiveBlending,
              transparent: true,
              depthWrite: false,
              side: THREE.DoubleSide,
              toneMapped: false,
            }),
          )
          beam.frustumCulled = false
          this.rigRoot.add(beam)
          rig.beams.push(beam)
          addGlow()
        } else {
          rig.lights.push(new THREE.RectAreaLight(0xffffff, 1, 1, 1))
          const panel = new THREE.Mesh(
            this.panelGeometry,
            new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }),
          )
          this.rigRoot.add(panel)
          rig.panels.push(panel)
        }
      }
    }
    for (const light of rig.lights) this.rigRoot.add(light)
    this.rig = rig
  }

  /** Light `i`'s colour: the chosen colour, or a hue wheel that drifts slowly over time. */
  private lightColor(layer: Lights3DLayer, i: number, count: number, time: number): THREE.Color {
    if (layer.colorMode === 'single') return this.tmpColor.set(layer.color)
    return this.tmpColor.setHSL(((i / Math.max(1, count) + time * 0.04) % 1 + 1) % 1, 0.85, 0.6)
  }

  private updateRig(layer: Lights3DLayer, elapsed: number) {
    const rig = this.rig
    if (!rig) return
    const type = layer.lightType
    const intensity = clampLights3DParam('intensity', layer.intensity)
    const speed = clampLights3DParam('speed', layer.speed)
    const sweep = clampLights3DParam('sweep', layer.sweep)
    const spread = clampLights3DParam('spread', layer.spread)
    const glow = clampLights3DParam('glow', layer.glow)
    const t = elapsed * (0.1 + speed * 1.4)
    const strength = BASE_INTENSITY[type] * intensity
    const count = rig.lights.length

    if (type === 'ambient') {
      const light = rig.lights[0] as THREE.AmbientLight
      light.color.copy(this.lightColor(layer, 0, 1, t))
      light.intensity = strength
      return
    }
    if (type === 'hemisphere') {
      const light = rig.lights[0] as THREE.HemisphereLight
      light.color.copy(this.lightColor(layer, 0, 1, t))
      light.groundColor.set(layer.groundColor)
      light.intensity = strength
      return
    }
    if (type === 'directional') {
      const light = rig.lights[0] as THREE.DirectionalLight
      light.color.copy(this.lightColor(layer, 0, 1, t))
      light.intensity = strength
      const reach = 0.2 + sweep * 0.8
      light.position.set(Math.sin(t * 0.5) * 7 * reach, 7, 3 + Math.cos(t * 0.5) * 3 * reach)
      rig.targets[0]!.position.set(0, 0, WALL_Z + 2)
      return
    }

    for (let i = 0; i < count; i++) {
      const phase = i * PHASE_STEP
      const color = this.lightColor(layer, i, count, t)
      const x0 = lane(i, count)

      if (type === 'point') {
        const light = rig.lights[i] as THREE.PointLight
        light.color.copy(color)
        light.intensity = strength
        light.distance = 3 + spread * 10
        light.position.set(
          x0 + Math.sin(t * 0.9 + phase) * 2.4 * sweep,
          0.5 + (0.5 + 0.5 * Math.sin(t * 0.7 + phase * 1.7)) * 2.8 * (0.3 + sweep * 0.7),
          WALL_Z + 1.4 + (0.5 + 0.5 * Math.cos(t * 0.6 + phase)) * 1.6 * sweep,
        )
        const sprite = rig.glows[i]!
        sprite.position.copy(light.position)
        sprite.scale.setScalar(0.2 + glow * 1.1)
        sprite.material.color.copy(color)
        sprite.material.opacity = Math.min(1, glow * (0.4 + intensity * 0.6))
        sprite.visible = glow > 0.001
        continue
      }

      if (type === 'spot') {
        const light = rig.lights[i] as THREE.SpotLight
        light.color.copy(color)
        light.intensity = strength
        light.angle = 0.1 + spread * 0.55
        light.position.set(x0, 5.4, 1.2)
        const target = rig.targets[i]!
        target.position.set(
          x0 * 0.6 + Math.sin(t + phase) * 3.2 * sweep,
          0,
          WALL_Z + 2.6 + Math.cos(t * 0.8 + phase) * 2 * sweep,
        )
        // Visible haze cone from the lens to where the beam lands.
        const beam = rig.beams[i]!
        this.tmpDir.subVectors(target.position, light.position)
        const length = this.tmpDir.length()
        const radius = Math.tan(light.angle) * length
        beam.position.copy(light.position)
        beam.scale.set(radius, length, radius)
        beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), this.tmpDir.normalize())
        beam.material.uniforms.uColor!.value.copy(color)
        beam.material.uniforms.uOpacity!.value = glow * intensity * 0.32
        beam.visible = glow > 0.001
        const sprite = rig.glows[i]!
        sprite.position.copy(light.position)
        sprite.scale.setScalar(0.15 + glow * 0.6)
        sprite.material.color.copy(color)
        sprite.material.opacity = Math.min(1, glow * (0.5 + intensity * 0.5))
        sprite.visible = glow > 0.001
        continue
      }

      // Rect area: glowing panels on the back wall, tilting to sweep light across the floor.
      const light = rig.lights[i] as THREE.RectAreaLight
      light.color.copy(color)
      light.intensity = strength
      light.width = 0.5 + spread * 2.2
      light.height = 1 + spread * 2.8
      light.position.set(x0, 2.2, WALL_Z + 0.35)
      // RectAreaLight shines along its local -Z: turning it by π aims it away from the wall,
      // and a positive X tilt (applied after the turn) angles it down toward the floor.
      light.rotation.set(
        0.25 + (0.5 + 0.5 * Math.sin(t * 0.6 + phase)) * 0.35 * sweep,
        Math.PI + Math.sin(t + phase) * 0.7 * sweep,
        0,
      )
      const panel = rig.panels[i]!
      panel.position.copy(light.position)
      panel.rotation.copy(light.rotation)
      panel.scale.set(light.width, light.height, 1)
      panel.material.color.copy(color).multiplyScalar(0.35 + Math.min(1.5, intensity) * 0.65)
    }
  }

  update(layer: Lights3DLayer, size: EngineSize, elapsed: number, transform: Lights3DTransform) {
    if (this.disposed) return
    const viewW = Math.max(1, size.width)
    const viewH = Math.max(1, size.height)

    this.ensureCanvas({ width: viewW, height: viewH })
    this.ensureRig(layer.lightType, clampLights3DParam('count', layer.count))

    const stage = layer.stage
    this.wall.visible = stage !== 'none'
    this.floor.visible = stage !== 'none'
    // Light pools catch light on a pale surface; unlit areas stay black, which `add` drops.
    this.surfaceMaterial.color.set(stage === 'lightOnly' ? LIGHT_POOL_SURFACE : layer.surfaceColor)
    this.surfaceMaterial.roughness = 1 - clampLights3DParam('gloss', layer.gloss) * 0.85
    this.updateRig(layer, elapsed)

    this.renderer.render(this.scene, this.camera)
    this.texture?.source.update()

    const displayW = viewW * transform.scale * (transform.scaleX ?? 1)
    const displayH = viewH * transform.scale * (transform.scaleY ?? 1)
    const cx = viewW / 2 + transform.offsetX * viewW * 0.5
    const cy = viewH / 2 + transform.offsetY * viewH * 0.5

    this.container.visible = true
    this.container.zIndex = transform.zIndex
    this.container.position.set(cx, cy)
    this.container.rotation = (transform.rotation * Math.PI) / 180
    this.sprite.width = displayW
    this.sprite.height = displayH
    this.sprite.alpha = Math.min(1, Math.max(0, transform.opacity))
    // Without an opaque stage the frame is only light: add it onto the layers below.
    this.sprite.blendMode = stage === 'full' ? 'normal' : 'add'

    this.selectionBounds = {
      x: cx - displayW / 2,
      y: cy - displayH / 2,
      width: displayW,
      height: displayH,
    }
  }

  setPointerDownHandler(handler: ((event: FederatedPointerEvent) => void) | null) {
    if (this.pointerDownHandler) {
      this.sprite.off('pointerdown', this.pointerDownHandler)
    }
    this.pointerDownHandler = handler ?? undefined
    if (handler) this.sprite.on('pointerdown', handler)
    this.sprite.eventMode = handler ? 'static' : 'none'
    this.sprite.cursor = handler ? 'move' : 'default'
  }

  containsTarget(node: Container | null): boolean {
    if (!node) return false
    let current: Container | null = node
    while (current) {
      if (current === this.container || current === this.sprite) return true
      if (current === this.container.parent) break
      current = current.parent
    }
    return false
  }

  getBoundsRect() {
    return { ...this.selectionBounds }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.setPointerDownHandler(null)
    try {
      this.disposeRig()
      this.container.removeChild(this.sprite)
      this.sprite.destroy()
      this.texture?.destroy(false)
      this.texture = null
      this.surfaceMaterial.dispose()
      this.wallGeometry.dispose()
      this.floorGeometry.dispose()
      this.beamGeometry.dispose()
      this.panelGeometry.dispose()
      this.glowTexture.dispose()
      this.renderer.dispose()
      // Browsers cap live WebGL contexts; give this one back immediately.
      this.renderer.forceContextLoss()
    } catch {
      /* teardown race */
    }
  }
}
