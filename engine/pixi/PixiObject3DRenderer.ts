import { Container, Rectangle, Sprite, Texture, type FederatedPointerEvent } from 'pixi.js'
import * as THREE from 'three'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Font } from 'three/addons/loaders/FontLoader.js'
import type { EngineSize } from '~/engine/types'
import {
  text3dLayerGeometryKey,
  type Object3DLayer,
  type Text3DLayer,
  type Text3DShadingStyle,
} from '~/types/layers'
import type { Object3DTemplate } from '~/types/object3dTemplate'
import { createBuiltinDefaultTextTemplate } from '~/types/object3dTemplate'
import { hexToRgb } from '~/utils/frequencyBands'
import { mergeObject3DOptionValues, resolveText3DFromObject3D } from '~/utils/object3dResolve'
import {
  clearObject3DRoot,
  runObject3DSceneCode,
  type Object3DSandboxAudio,
} from '~/utils/object3dSandbox'
import { loadText3DFont } from '~/utils/text3dFontLoader'
import { resolveText3DFontUrl } from '~/utils/text3dFonts'

export interface Object3DRenderTransform {
  offsetX: number
  offsetY: number
  scale: number
  rotationZDeg: number
  rotationXDeg: number
  rotationYDeg: number
  extrudeDepthMul: number
  emissiveIntensity: number
  opacity: number
  zIndex: number
}

export interface Object3DRenderAudio {
  bass: number
  mids: number
  treble: number
  volume: number
  kick: number
  beat: number
  energy: number
}

interface SelectionBoundsRect {
  x: number
  y: number
  width: number
  height: number
}

const BASE_HEIGHT_FRACTION = 0.22
const FRAME_PADDING = 1.6
const CANVAS_MAX_SIDE = 1536
const CANVAS_BASE_HEIGHT = 512
const GEOMETRY_SIZE = 100

const SHADING_PRESETS: Record<Text3DShadingStyle, { metalness: number; roughness: number }> = {
  flat: { metalness: 0, roughness: 1 },
  soft: { metalness: 0.15, roughness: 0.55 },
  glossy: { metalness: 0.75, roughness: 0.18 },
}

function hexToThreeColor(hex: string): THREE.Color {
  const [r, g, b] = hexToRgb(hex)
  return new THREE.Color(r / 255, g / 255, b / 255)
}

/**
 * Three.js object layer (text / model / code) rendered offscreen and composited
 * into the Pixi layer stack as a sprite.
 */
export class PixiObject3DRenderer {
  private readonly container: Container
  private readonly sprite: Sprite
  private readonly canvas: HTMLCanvasElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly material: THREE.MeshStandardMaterial
  private readonly contentRoot: THREE.Group
  private mesh: THREE.Mesh | null = null
  private texture: Texture | null = null

  private geometryKey = ''
  private fontKey = ''
  private font: Font | null = null
  private fontLoadToken = 0
  private modelUrl = ''
  private modelLoadToken = 0
  private codeKey = ''
  private codeError: string | null = null
  private canvasWidth = 1
  private canvasHeight = 1
  private aspect = 1
  private cameraDistance = 400
  private disposed = false
  private fitted = false
  private fillFrame = false
  private fillViewportKey = ''
  private fitTarget: THREE.Object3D | null = null

  private selectionEnabled = false
  private selected = false
  private selectionBounds: SelectionBoundsRect = { x: 0, y: 0, width: 0, height: 0 }
  private pointerDownHandler?: (event: FederatedPointerEvent) => void

  constructor(parent: Container) {
    this.container = new Container()
    this.container.visible = false
    parent.addChild(this.container)

    this.sprite = new Sprite(Texture.EMPTY)
    this.sprite.anchor.set(0.5)
    this.container.addChild(this.sprite)

    this.canvas = document.createElement('canvas')
    this.canvas.width = CANVAS_BASE_HEIGHT
    this.canvas.height = CANVAS_BASE_HEIGHT
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
    })
    this.renderer.setPixelRatio(1)
    this.renderer.setClearColor(0x000000, 0)

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(35, 1, 1, 5000)
    this.camera.position.set(0, 0, this.cameraDistance)
    this.camera.lookAt(0, 0, 0)

    const ambient = new THREE.AmbientLight(0xffffff, 0.55)
    const key = new THREE.DirectionalLight(0xffffff, 1.15)
    key.position.set(120, 180, 260)
    const fill = new THREE.DirectionalLight(0xffffff, 0.35)
    fill.position.set(-160, -60, 120)
    this.scene.add(ambient, key, fill)

    this.contentRoot = new THREE.Group()
    this.scene.add(this.contentRoot)

    this.material = new THREE.MeshStandardMaterial({ color: 0xffffff })
  }

  getLastCodeError(): string | null {
    return this.codeError
  }

  private ensureFont(layer: Text3DLayer) {
    const key = `${layer.fontId}:${layer.fontWeight}`
    if (key === this.fontKey) return
    this.fontKey = key
    const token = ++this.fontLoadToken
    const url = resolveText3DFontUrl(layer.fontId, layer.fontWeight)
    loadText3DFont(url)
      .then((font) => {
        if (this.disposed || token !== this.fontLoadToken) return
        this.font = font
        this.geometryKey = ''
      })
      .catch(() => {
        /* keep previous geometry/font on load failure */
      })
  }

  private fitCameraToObject(object: THREE.Object3D, viewport?: EngineSize) {
    this.fitTarget = object
    const box = new THREE.Box3().setFromObject(object)
    const fill = this.fillFrame && viewport && viewport.width > 1 && viewport.height > 1

    if (box.isEmpty()) {
      this.aspect = fill ? viewport.width / viewport.height : 1
      this.cameraDistance = 400
    } else {
      const size = box.getSize(new THREE.Vector3())
      const center = box.getCenter(new THREE.Vector3())
      object.position.sub(center)
      const width = Math.max(1, size.x)
      const height = Math.max(1, size.y)
      this.aspect = fill ? viewport.width / Math.max(1, viewport.height) : width / height

      const padding = fill ? 1.02 : FRAME_PADDING
      const fovRad = (this.camera.fov * Math.PI) / 180
      const paddedHalfHeight = (height / 2) * padding
      const paddedHalfWidth = (width / 2) * padding
      const distForHeight = paddedHalfHeight / Math.tan(fovRad / 2)
      const fovH = 2 * Math.atan(Math.tan(fovRad / 2) * this.aspect)
      const distForWidth = paddedHalfWidth / Math.tan(fovH / 2)
      // Cover the viewport when fillFrame; otherwise contain the object.
      this.cameraDistance = Math.max(
        fill ? Math.min(distForHeight, distForWidth) : Math.max(distForHeight, distForWidth),
        50,
      )
    }

    if (fill) {
      const maxSide = CANVAS_MAX_SIDE
      const scale = Math.min(1, maxSide / Math.max(viewport.width, viewport.height))
      this.canvasWidth = Math.max(64, Math.round(viewport.width * scale))
      this.canvasHeight = Math.max(64, Math.round(viewport.height * scale))
      this.fillViewportKey = `${this.canvasWidth}x${this.canvasHeight}:${this.camera.fov.toFixed(2)}`
    } else {
      this.canvasHeight = Math.min(CANVAS_MAX_SIDE, Math.max(64, Math.round(CANVAS_BASE_HEIGHT)))
      this.canvasWidth = Math.min(CANVAS_MAX_SIDE, Math.max(64, Math.round(this.canvasHeight * this.aspect)))
      this.fillViewportKey = ''
    }

    this.canvas.width = this.canvasWidth
    this.canvas.height = this.canvasHeight
    this.renderer.setSize(this.canvasWidth, this.canvasHeight, false)
    this.camera.aspect = this.aspect
    this.camera.position.set(0, 0, this.cameraDistance)
    this.camera.lookAt(0, 0, 0)
    this.camera.updateProjectionMatrix()

    if (this.texture) {
      this.texture.destroy(false)
    }
    this.texture = Texture.from(this.canvas)
    this.sprite.texture = this.texture
    this.fitted = true
  }

  private syncFillFrameViewport(size: EngineSize) {
    if (!this.fillFrame || !this.fitTarget) return
    const maxSide = CANVAS_MAX_SIDE
    const scale = Math.min(1, maxSide / Math.max(size.width, size.height))
    const w = Math.max(64, Math.round(size.width * scale))
    const h = Math.max(64, Math.round(size.height * scale))
    const key = `${w}x${h}:${this.camera.fov.toFixed(2)}`
    if (key === this.fillViewportKey) return
    this.fitCameraToObject(this.fitTarget, size)
  }

  private rebuildTextGeometry(layer: Text3DLayer) {
    if (!this.font) return
    const displayText = layer.text.trim() || ' '

    const geometry = new TextGeometry(displayText, {
      font: this.font,
      size: GEOMETRY_SIZE,
      depth: Math.max(1, layer.extrudeDepth),
      curveSegments: Math.max(1, Math.round(layer.curveSegments)),
      bevelEnabled: layer.bevelEnabled,
      bevelThickness: Math.max(0, layer.bevelSize) * 0.6,
      bevelSize: Math.max(0, layer.bevelSize),
      bevelSegments: Math.max(1, Math.round(layer.bevelSegments)),
    })
    geometry.center()
    geometry.computeBoundingBox()

    clearObject3DRoot(this.contentRoot)
    this.mesh = new THREE.Mesh(geometry, this.material)
    this.contentRoot.add(this.mesh)
    this.fitCameraToObject(this.mesh)
  }

  private ensureModel(url: string) {
    if (!url || url === this.modelUrl) return
    this.modelUrl = url
    const token = ++this.modelLoadToken
    const loader = new GLTFLoader()
    loader.load(
      url,
      (gltf) => {
        if (this.disposed || token !== this.modelLoadToken) return
        clearObject3DRoot(this.contentRoot)
        this.mesh = null
        this.contentRoot.add(gltf.scene)
        this.fitCameraToObject(this.contentRoot)
        this.geometryKey = `model:${url}`
      },
      undefined,
      () => {
        /* keep previous content on failure */
      },
    )
  }

  private ensureCode(code: string, options: Record<string, number | string | boolean>, time: number) {
    const key = `${code}\n${JSON.stringify(options)}`
    if (key === this.codeKey) return

    // Build into a staging root so syntax/runtime errors keep the last good preview.
    const staging = new THREE.Group()
    this.scene.add(staging)
    const result = runObject3DSceneCode(code, {
      THREE,
      scene: this.scene,
      camera: this.camera,
      root: staging,
      options,
      time,
      audio: {},
    })

    if (result.error) {
      this.scene.remove(staging)
      clearObject3DRoot(staging)
      this.codeError = result.error
      // Keep previous codeKey unset so a later successful edit retries; but avoid
      // re-running the same broken snippet every frame.
      this.codeKey = key
      return
    }

    this.codeError = null
    this.codeKey = key
    clearObject3DRoot(this.contentRoot)
    this.mesh = null
    while (staging.children.length > 0) {
      const child = staging.children[0]
      staging.remove(child)
      this.contentRoot.add(child)
    }
    if (typeof staging.userData.update === 'function') {
      this.contentRoot.userData.update = staging.userData.update
    }
    this.scene.remove(staging)
    this.fitCameraToObject(this.contentRoot)
    this.geometryKey = `code:${key.length}`
  }

  private applyPerspective(perspectiveStrength: number) {
    const t = Math.max(0, Math.min(1, perspectiveStrength))
    const fov = 12 + t * 55
    if (Math.abs(this.camera.fov - fov) < 0.01) return
    this.camera.fov = fov
    this.camera.position.set(0, 0, this.cameraDistance)
    this.camera.lookAt(0, 0, 0)
    this.camera.updateProjectionMatrix()
  }

  private compositeToSprite(size: EngineSize, transform: Object3DRenderTransform) {
    if (!this.texture || !this.fitted) {
      this.container.visible = false
      return
    }

    this.container.visible = true
    this.container.zIndex = transform.zIndex

    this.contentRoot.rotation.set(
      (transform.rotationXDeg * Math.PI) / 180,
      (transform.rotationYDeg * Math.PI) / 180,
      0,
    )

    this.renderer.render(this.scene, this.camera)
    this.texture.source.update()

    const scale = Math.max(0.05, transform.scale)
    let displayWidth: number
    let displayHeight: number
    let cx: number
    let cy: number

    if (this.fillFrame) {
      displayWidth = size.width * scale
      displayHeight = size.height * scale
      cx = size.width / 2 + transform.offsetX * size.width * 0.5
      cy = size.height / 2 - transform.offsetY * size.height * 0.5
    } else {
      displayHeight = size.height * BASE_HEIGHT_FRACTION * scale
      displayWidth = displayHeight * this.aspect
      cx = size.width / 2 + transform.offsetX * size.width * 0.5
      cy = size.height / 2 - transform.offsetY * size.height * 0.5
    }

    this.container.position.set(cx, cy)
    this.container.rotation = -(transform.rotationZDeg * Math.PI) / 180
    this.sprite.width = displayWidth
    this.sprite.height = displayHeight
    this.sprite.alpha = Math.min(1, Math.max(0, transform.opacity))

    this.updateSelectionBounds(cx, cy, displayWidth, displayHeight, transform.rotationZDeg)
  }

  updateConfig(
    layer: Object3DLayer,
    template: Object3DTemplate | null | undefined,
    size: EngineSize,
    transform: Object3DRenderTransform,
    extras?: { time?: number; audio?: Object3DRenderAudio },
  ) {
    if (this.disposed) return
    if (!layer.visible) {
      this.container.visible = false
      return
    }

    try {
      const tmpl = template ?? createBuiltinDefaultTextTemplate()
      const source = tmpl.data.source
      const options = mergeObject3DOptionValues(tmpl, layer.optionValues)
      const time = extras?.time ?? 0
      const audio: Object3DSandboxAudio = extras?.audio ?? {}
      this.fillFrame = tmpl.data.fillFrame === true

      if (source === 'text') {
        this.fillFrame = false
        const textLayer = resolveText3DFromObject3D(layer, tmpl)
        this.ensureFont(textLayer)
        const geoKey = text3dLayerGeometryKey(textLayer)
        if (geoKey !== this.geometryKey && this.font) {
          this.geometryKey = geoKey
          this.rebuildTextGeometry(textLayer)
        }
        if (!this.mesh || !this.texture) {
          this.container.visible = false
          return
        }
        const preset = SHADING_PRESETS[textLayer.shadingStyle] ?? SHADING_PRESETS.soft
        this.material.metalness = preset.metalness
        this.material.roughness = preset.roughness
        this.material.color = hexToThreeColor(textLayer.color)
        this.material.emissive = hexToThreeColor(textLayer.emissiveColor)
        this.material.emissiveIntensity = Math.max(0, transform.emissiveIntensity)
        this.applyPerspective(textLayer.perspectiveStrength)
        if (this.mesh) {
          this.mesh.scale.z = Math.max(0.05, transform.extrudeDepthMul)
        }
        this.compositeToSprite(size, transform)
        return
      }

      if (source === 'model') {
        const url = tmpl.data.modelUrl ?? ''
        this.ensureModel(url)
        if (!this.texture || this.geometryKey !== `model:${url}`) {
          this.container.visible = false
          return
        }
        const color = typeof options.color === 'string' ? options.color : null
        if (color) {
          this.contentRoot.traverse((node) => {
            const mesh = node as THREE.Mesh
            if (!mesh.isMesh) return
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
            for (const mat of mats) {
              if (mat && 'color' in mat) {
                ;(mat as THREE.MeshStandardMaterial).color = hexToThreeColor(color)
              }
            }
          })
        }
        this.applyPerspective(
          typeof options.perspectiveStrength === 'number' ? options.perspectiveStrength : 0.35,
        )
        this.compositeToSprite(size, transform)
        return
      }

      // code
      const code = tmpl.data.sceneCode ?? ''
      this.ensureCode(code, options, time)
      // Keep showing the last good frame while the current edit has an error.
      if (!this.texture || !this.fitted) {
        this.container.visible = false
        return
      }
      const update = this.contentRoot.userData.update
      if (typeof update === 'function') {
        try {
          update(time, audio)
        } catch {
          /* ignore per-frame snippet errors */
        }
      }
      this.applyPerspective(
        typeof options.perspectiveStrength === 'number'
          ? options.perspectiveStrength
          : tmpl.data.perspectiveStrength ?? 0.35,
      )
      this.syncFillFrameViewport(size)
      this.compositeToSprite(size, transform)
    } catch {
      this.container.visible = false
    }
  }

  private updateSelectionBounds(
    cx: number,
    cy: number,
    displayWidth: number,
    displayHeight: number,
    rotationZDeg: number,
  ) {
    const rot = (-rotationZDeg * Math.PI) / 180
    if (Math.abs(rot) < 1e-6) {
      this.selectionBounds = {
        x: cx - displayWidth / 2,
        y: cy - displayHeight / 2,
        width: displayWidth,
        height: displayHeight,
      }
    } else {
      const cos = Math.cos(rot)
      const sin = Math.sin(rot)
      const hw = displayWidth / 2
      const hh = displayHeight / 2
      const corners = [
        { x: -hw, y: -hh },
        { x: hw, y: -hh },
        { x: hw, y: hh },
        { x: -hw, y: hh },
      ]
      let minX = Infinity
      let minY = Infinity
      let maxX = -Infinity
      let maxY = -Infinity
      for (const c of corners) {
        const gx = cx + c.x * cos - c.y * sin
        const gy = cy + c.x * sin + c.y * cos
        minX = Math.min(minX, gx)
        minY = Math.min(minY, gy)
        maxX = Math.max(maxX, gx)
        maxY = Math.max(maxY, gy)
      }
      this.selectionBounds = { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
    }
    if (this.selectionEnabled) {
      this.sprite.hitArea = new Rectangle(
        -displayWidth / 2,
        -displayHeight / 2,
        displayWidth,
        displayHeight,
      )
    }
  }

  getContainer(): Container {
    return this.container
  }

  getBoundsRect(): SelectionBoundsRect {
    return { ...this.selectionBounds }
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

  setSelectionInteractivity(
    enabled: boolean,
    selected: boolean,
    onPointerDown?: (event: FederatedPointerEvent) => void,
    locked = false,
  ) {
    this.selectionEnabled = enabled
    this.selected = selected

    if (this.pointerDownHandler) {
      this.sprite.off('pointerdown', this.pointerDownHandler)
      this.pointerDownHandler = undefined
    }

    if (!enabled || !onPointerDown) {
      this.sprite.eventMode = 'none'
      this.sprite.cursor = 'default'
      this.sprite.hitArea = null
      return
    }

    this.pointerDownHandler = onPointerDown
    this.sprite.on('pointerdown', this.pointerDownHandler)
    this.sprite.eventMode = 'static'
    this.sprite.cursor = locked || !selected ? 'pointer' : 'move'
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.container.visible = false
    try {
      this.texture?.destroy(false)
      clearObject3DRoot(this.contentRoot)
      this.material.dispose()
      this.renderer.dispose()
      this.container.removeChild(this.sprite)
      this.sprite.destroy()
      this.container.destroy()
    } catch {
      /* teardown race */
    }
  }
}

/** @deprecated Use PixiObject3DRenderer */
export { PixiObject3DRenderer as PixiText3DRenderer }
export type { Object3DRenderTransform as Text3DRenderTransform }
