import { Container, Sprite, Texture, type FederatedPointerEvent } from 'pixi.js'
import * as THREE from 'three'
import type { EngineSize } from '~/engine/types'
import {
  MIST3D_MAX_COUNT,
  clampMist3DParam,
  type Mist3DLayer,
} from '@/layers/mist3d/model'
import { hexToRgb } from '~/features/audio/frequencyBands'

export interface Mist3DTransform {
  offsetX: number
  offsetY: number
  scale: number
  scaleX?: number
  scaleY?: number
  rotation: number
  opacity: number
  zIndex: number
  /** 1 = normal; includes audio / timeline modulation. */
  thickness: number
}

interface Billboard {
  x0: number
  band: number
  z0: number
  size: number
  stretch: number
  seed: number
  alpha: number
  bobPhase: number
}

/** Fog is soft, so the offscreen canvas can run well under full resolution. */
const CANVAS_MAX_SIDE = 960
const CAMERA_HEIGHT = 1.6
const FOV = 52
/** Billboards fade in from this distance… */
const FAR = 46
/** …and fade out before they reach the lens. */
const NEAR = 2
/** Half-width of the fog field; wide enough that wrapping happens off-screen. */
const FIELD_HALF_WIDTH = 44
/** Height of the ground fog sheet above the floor (camera sits at CAMERA_HEIGHT). */
const GROUND_FOG_HEIGHT = 0.35

const NOISE_GLSL = /* glsl */ `
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0, 0, 0)), hash(i + vec3(1, 0, 0)), f.x),
          mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
          mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec3(1.7, 9.2, 3.1);
      a *= 0.5;
    }
    return v;
  }
`

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aCenter;
  attribute vec2 aSize;
  attribute float aSeed;
  attribute float aAlpha;

  varying vec2 vUv;
  varying float vDepth;
  varying float vSeed;
  varying float vAlpha;

  void main() {
    vUv = uv;
    vSeed = aSeed;
    vAlpha = aAlpha;
    // Camera-facing billboard: expand the quad in view space.
    vec4 mv = modelViewMatrix * vec4(aCenter, 1.0);
    mv.xy += position.xy * aSize;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uTurbulence;
  uniform float uThickness;
  uniform float uGlow;
  uniform float uNear;
  uniform float uFar;
  uniform vec3 uColor;
  uniform vec2 uResolution;

  varying vec2 vUv;
  varying float vDepth;
  varying float vSeed;
  varying float vAlpha;

  ${NOISE_GLSL}
  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p * vec2(1.0, 1.15)) * 2.0;
    float falloff = 1.0 - smoothstep(0.15, 1.0, r);
    if (falloff <= 0.0) discard;

    float churn = uTime * (0.04 + uTurbulence * 0.3);
    vec3 q = vec3(vUv * (1.6 + uTurbulence * 1.8) + vSeed * 13.7, churn + vSeed * 4.1);
    // Domain warp gives curling wisps instead of round blobs.
    q.xy += (fbm(q + vec3(0.0, 0.0, churn * 0.5)) - 0.5) * (0.6 + uTurbulence * 1.4);
    float n = fbm(q);

    float edge = mix(0.46, 0.3, uTurbulence);
    float shape = falloff * smoothstep(edge, edge + 0.34, n + falloff * 0.16);

    // Close billboards cover the whole lens; fade them early so the fog doesn't wall off the view.
    float nearFade = smoothstep(uNear, uNear + 7.0, vDepth);
    float farFade = 1.0 - smoothstep(uFar * 0.55, uFar, vDepth);
    float alpha = clamp(shape * vAlpha * nearFade * farFade * uThickness, 0.0, 1.0);
    if (alpha < 0.002) discard;

    // Backlight: fog near the middle of the frame glows as if lit from behind.
    vec2 screen = gl_FragCoord.xy / uResolution - 0.5;
    screen.x *= uResolution.x / uResolution.y;
    float glow = uGlow * exp(-dot(screen, screen) * 5.0);
    // Distant fog reads paler; dense cores a touch brighter.
    float distance01 = clamp(vDepth / uFar, 0.0, 1.0);
    vec3 col = uColor * (0.7 + n * 0.45) * (1.0 - distance01 * 0.15);
    col += glow * mix(uColor, vec3(1.0), 0.6) * (0.4 + (1.0 - shape) * 0.6);

    gl_FragColor = vec4(col, alpha);
  }
`

const GROUND_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

/** Low fog sheet hugging the ground; fills the bottom of the frame where billboards are faded out. */
const GROUND_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uTurbulence;
  uniform float uThickness;
  uniform float uFar;
  uniform float uTravel;
  uniform float uDrift;
  uniform float uHalfWidth;
  uniform vec3 uColor;

  varying vec3 vWorld;

  ${NOISE_GLSL}

  void main() {
    float churn = uTime * (0.03 + uTurbulence * 0.2);
    // Sample in fog space so the sheet scrolls with the billboards.
    vec2 fogXZ = vec2(vWorld.x - uDrift, vWorld.z - uTravel) * 0.11;
    vec3 q = vec3(fogXZ, churn);
    q.xy += (fbm(q * 0.7 + vec3(3.1, 7.4, churn)) - 0.5) * (0.8 + uTurbulence);
    float n = fbm(q);
    float shape = smoothstep(0.32, 0.78, n);

    float depth = -vWorld.z;
    // Fade well before the horizon: at grazing angles the noise aliases into streaks.
    float farFade = 1.0 - smoothstep(uFar * 0.12, uFar * 0.42, depth);
    float sideFade = 1.0 - smoothstep(uHalfWidth * 0.7, uHalfWidth, abs(vWorld.x));
    float alpha = clamp((0.18 + shape * 0.42) * farFade * sideFade * uThickness, 0.0, 1.0);
    if (alpha < 0.002) discard;

    vec3 col = uColor * (0.62 + n * 0.4);
    gl_FragColor = vec4(col, alpha);
  }
`

function hashString(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed: number) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function wrap(value: number, min: number, max: number): number {
  const span = max - min
  return ((((value - min) % span) + span) % span) + min
}

/**
 * Three.js fog volume rendered offscreen and composited into the Pixi stack as a
 * full-frame sprite. The camera dollies through camera-facing noise billboards;
 * every position is a pure function of elapsed time so preview, seeking and export match.
 */
export class PixiMist3DRenderer {
  private readonly container: Container
  private readonly sprite: Sprite
  private readonly canvas: HTMLCanvasElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly geometry: THREE.InstancedBufferGeometry
  private readonly material: THREE.ShaderMaterial
  private readonly groundGeometry: THREE.PlaneGeometry
  private readonly groundMaterial: THREE.ShaderMaterial
  private readonly centers: THREE.InstancedBufferAttribute
  private readonly sizes: THREE.InstancedBufferAttribute
  private readonly seeds: THREE.InstancedBufferAttribute
  private readonly alphas: THREE.InstancedBufferAttribute
  private texture: Texture | null = null
  private billboards: Billboard[] = []
  private order: number[] = []
  private depths = new Float32Array(MIST3D_MAX_COUNT)
  private seedKey = ''
  private canvasKey = ''
  private disposed = false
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
      antialias: false,
      premultipliedAlpha: true,
      // Export reads the canvas after the frame; keep the last image around.
      preserveDrawingBuffer: true,
    })
    this.renderer.setPixelRatio(1)
    this.renderer.setClearColor(0x000000, 0)

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, FAR + 10)
    this.camera.position.set(0, CAMERA_HEIGHT, 0)
    this.camera.lookAt(0, CAMERA_HEIGHT * 0.55, -20)

    const quad = new THREE.PlaneGeometry(1, 1)
    this.geometry = new THREE.InstancedBufferGeometry()
    this.geometry.index = quad.index
    this.geometry.setAttribute('position', quad.getAttribute('position'))
    this.geometry.setAttribute('uv', quad.getAttribute('uv'))

    this.centers = new THREE.InstancedBufferAttribute(new Float32Array(MIST3D_MAX_COUNT * 3), 3)
    this.sizes = new THREE.InstancedBufferAttribute(new Float32Array(MIST3D_MAX_COUNT * 2), 2)
    this.seeds = new THREE.InstancedBufferAttribute(new Float32Array(MIST3D_MAX_COUNT), 1)
    this.alphas = new THREE.InstancedBufferAttribute(new Float32Array(MIST3D_MAX_COUNT), 1)
    for (const attr of [this.centers, this.sizes, this.seeds, this.alphas]) {
      attr.setUsage(THREE.DynamicDrawUsage)
    }
    this.geometry.setAttribute('aCenter', this.centers)
    this.geometry.setAttribute('aSize', this.sizes)
    this.geometry.setAttribute('aSeed', this.seeds)
    this.geometry.setAttribute('aAlpha', this.alphas)
    this.geometry.instanceCount = 0

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uTurbulence: { value: 0.4 },
        uThickness: { value: 1 },
        uGlow: { value: 0 },
        uNear: { value: NEAR },
        uFar: { value: FAR },
        uColor: { value: new THREE.Color(1, 1, 1) },
        uResolution: { value: new THREE.Vector2(64, 64) },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
    })

    const mesh = new THREE.Mesh(this.geometry, this.material)
    // Billboards are placed in the shader; the CPU-side bounds are meaningless.
    mesh.frustumCulled = false
    mesh.renderOrder = 1
    this.scene.add(mesh)

    const groundDepth = FAR + 8
    this.groundGeometry = new THREE.PlaneGeometry(FIELD_HALF_WIDTH * 2, groundDepth, 1, 1)
    this.groundMaterial = new THREE.ShaderMaterial({
      vertexShader: GROUND_VERTEX_SHADER,
      fragmentShader: GROUND_FRAGMENT_SHADER,
      uniforms: {
        // Shared uniform objects: one write per frame updates both materials.
        uTime: this.material.uniforms.uTime!,
        uTurbulence: this.material.uniforms.uTurbulence!,
        uThickness: this.material.uniforms.uThickness!,
        uFar: this.material.uniforms.uFar!,
        uColor: this.material.uniforms.uColor!,
        uTravel: { value: 0 },
        uDrift: { value: 0 },
        uHalfWidth: { value: FIELD_HALF_WIDTH },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    })
    const ground = new THREE.Mesh(this.groundGeometry, this.groundMaterial)
    ground.rotation.x = -Math.PI / 2
    ground.position.set(0, GROUND_FOG_HEIGHT, -groundDepth / 2 + 4)
    ground.renderOrder = 0
    this.scene.add(ground)
  }

  private ensurePool(seedKey: string) {
    if (this.seedKey === seedKey && this.billboards.length === MIST3D_MAX_COUNT) return
    this.seedKey = seedKey
    const rand = mulberry32(hashString(seedKey))
    this.billboards = Array.from({ length: MIST3D_MAX_COUNT }, () => ({
      x0: (rand() * 2 - 1) * FIELD_HALF_WIDTH,
      band: Math.pow(rand(), 1.6),
      z0: rand() * FAR,
      size: 0.6 + rand() * 0.8,
      stretch: 1.3 + rand() * 1.1,
      seed: rand(),
      alpha: 0.1 + rand() * 0.18,
      bobPhase: rand() * Math.PI * 2,
    }))
    this.order = this.billboards.map((_, i) => i)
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
    this.camera.updateProjectionMatrix()
    ;(this.material.uniforms.uResolution!.value as THREE.Vector2).set(w, h)
    this.texture?.destroy(false)
    this.texture = Texture.from(this.canvas)
    this.sprite.texture = this.texture
  }

  update(layer: Mist3DLayer, size: EngineSize, elapsed: number, transform: Mist3DTransform) {
    if (this.disposed) return
    const viewW = Math.max(1, size.width)
    const viewH = Math.max(1, size.height)

    this.ensurePool(layer.id)
    this.ensureCanvas({ width: viewW, height: viewH })

    const density = clampMist3DParam('density', layer.density)
    const sizeAmt = clampMist3DParam('size', layer.size)
    const speedAmt = clampMist3DParam('speed', layer.speed)
    const wind = clampMist3DParam('wind', layer.wind)
    const height = clampMist3DParam('height', layer.height)
    const turbulence = clampMist3DParam('turbulence', layer.turbulence)
    const glow = clampMist3DParam('glow', layer.glow)
    const thickness = clampMist3DParam('thickness', transform.thickness)

    const activeCount = Math.round(density * MIST3D_MAX_COUNT)
    const travel = elapsed * (0.4 + speedAmt * 7.5)
    const drift = elapsed * wind * 2.4
    const fogTop = 0.2 + height * 7
    const worldSize = 2 + sizeAmt * 9

    // Positions first, then paint far → near so nearer fog layers over distant fog.
    for (let i = 0; i < activeCount; i++) {
      const b = this.billboards[i]!
      this.depths[i] = wrap(b.z0 + travel, 0, FAR)
    }
    const active = this.order.slice(0, activeCount)
    active.sort((a, b) => this.depths[b]! - this.depths[a]!)

    for (let slot = 0; slot < active.length; slot++) {
      const i = active[slot]!
      const b = this.billboards[i]!
      const depth = this.depths[i]!
      // Distance from camera 0…FAR maps to world z −FAR…0.
      const z = -FAR + depth
      const x = wrap(b.x0 + drift * (0.6 + b.seed * 0.8), -FIELD_HALF_WIDTH, FIELD_HALF_WIDTH)
      const bob = Math.sin(elapsed * 0.25 + b.bobPhase) * 0.25
      const y = b.band * fogTop + bob
      const s = worldSize * b.size
      this.centers.setXYZ(slot, x, y, z)
      this.sizes.setXY(slot, s * b.stretch, s)
      this.seeds.setX(slot, b.seed)
      this.alphas.setX(slot, b.alpha)
    }
    this.centers.needsUpdate = true
    this.sizes.needsUpdate = true
    this.seeds.needsUpdate = true
    this.alphas.needsUpdate = true
    this.geometry.instanceCount = active.length

    const [r, g, bl] = hexToRgb(layer.color)
    const u = this.material.uniforms
    ;(u.uColor!.value as THREE.Color).setRGB(r / 255, g / 255, bl / 255)
    u.uTime!.value = elapsed
    u.uTurbulence!.value = turbulence
    u.uThickness!.value = thickness
    u.uGlow!.value = glow
    this.groundMaterial.uniforms.uTravel!.value = travel
    this.groundMaterial.uniforms.uDrift!.value = drift
    // Density 0 means no fog at all, so hide the ground sheet too.
    this.groundMaterial.visible = activeCount > 0

    this.renderer.render(this.scene, this.camera)
    this.texture?.source.update()

    const layerScale = transform.scale
    const displayW = viewW * layerScale * (transform.scaleX ?? 1)
    const displayH = viewH * layerScale * (transform.scaleY ?? 1)
    const cx = viewW / 2 + transform.offsetX * viewW * 0.5
    const cy = viewH / 2 + transform.offsetY * viewH * 0.5

    this.container.visible = true
    this.container.zIndex = transform.zIndex
    this.container.position.set(cx, cy)
    this.container.rotation = (transform.rotation * Math.PI) / 180
    this.sprite.width = displayW
    this.sprite.height = displayH
    this.sprite.alpha = Math.min(1, Math.max(0, transform.opacity))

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
      this.container.removeChild(this.sprite)
      this.sprite.destroy()
      this.texture?.destroy(false)
      this.texture = null
      this.geometry.dispose()
      this.material.dispose()
      this.groundGeometry.dispose()
      this.groundMaterial.dispose()
      this.renderer.dispose()
      // Browsers cap live WebGL contexts; give this one back immediately.
      this.renderer.forceContextLoss()
    } catch {
      /* teardown race */
    }
  }
}
