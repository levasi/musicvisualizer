import { Container, Rectangle, Sprite, Texture, type FederatedPointerEvent } from 'pixi.js'
import * as THREE from 'three'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import type { Font } from 'three/addons/loaders/FontLoader.js'
import type { EngineSize } from '~/engine/types'
import {
  text3dLayerGeometryKey,
  type Text3DLayer,
  type Text3DShadingStyle,
} from '~/types/layers'
import { loadText3DFont } from '~/utils/text3dFontLoader'
import { resolveText3DFontUrl } from '~/utils/text3dFonts'
import { hexToRgb } from '~/utils/frequencyBands'

export interface Text3DRenderTransform {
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

interface SelectionBoundsRect {
  x: number
  y: number
  width: number
  height: number
}

/** Cap-height of the rendered plane at scale 1, as a fraction of viewport height. */
const BASE_HEIGHT_FRACTION = 0.22
/** Padding around the glyph bounding box baked into the render frame (tolerates rotation + bevel). */
const FRAME_PADDING = 1.6
const CANVAS_MAX_SIDE = 1536
const CANVAS_BASE_HEIGHT = 512
/** Text geometry is generated at this nominal size; on-screen size is controlled by `scale` + camera framing. */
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
 * Extruded 3D text rendered offscreen with Three.js and composited into the Pixi
 * layer stack as a sprite (mirrors PixiCircularSpectrum's "own dedicated renderer" pattern,
 * except the draw call is a WebGL render-to-canvas instead of Pixi Graphics).
 */
export class PixiText3DRenderer {
  private readonly container: Container
  private readonly sprite: Sprite
  private readonly canvas: HTMLCanvasElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly material: THREE.MeshStandardMaterial
  private mesh: THREE.Mesh | null = null
  private texture: Texture | null = null

  private geometryKey = ''
  private fontKey = ''
  private font: Font | null = null
  private fontLoadToken = 0
  private canvasWidth = 1
  private canvasHeight = 1
  private aspect = 1
  private cameraDistance = 400
  private disposed = false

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

    this.material = new THREE.MeshStandardMaterial({ color: 0xffffff })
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

  private rebuildGeometry(layer: Text3DLayer) {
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

    if (this.mesh) {
      this.scene.remove(this.mesh)
      this.mesh.geometry.dispose()
    }

    this.mesh = new THREE.Mesh(geometry, this.material)
    this.scene.add(this.mesh)

    const box = geometry.boundingBox ?? new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1))
    const width = Math.max(1, box.max.x - box.min.x)
    const height = Math.max(1, box.max.y - box.min.y)
    this.aspect = width / height

    this.canvasHeight = Math.min(CANVAS_MAX_SIDE, Math.max(64, Math.round(CANVAS_BASE_HEIGHT)))
    this.canvasWidth = Math.min(CANVAS_MAX_SIDE, Math.max(64, Math.round(this.canvasHeight * this.aspect)))
    this.canvas.width = this.canvasWidth
    this.canvas.height = this.canvasHeight
    this.renderer.setSize(this.canvasWidth, this.canvasHeight, false)
    this.camera.aspect = this.aspect

    // Fit the padded bounding box height/width into the camera frustum at a fixed distance.
    const fovRad = (this.camera.fov * Math.PI) / 180
    const paddedHalfHeight = (height / 2) * FRAME_PADDING
    const paddedHalfWidth = (width / 2) * FRAME_PADDING
    const distForHeight = paddedHalfHeight / Math.tan(fovRad / 2)
    const fovH = 2 * Math.atan(Math.tan(fovRad / 2) * this.aspect)
    const distForWidth = paddedHalfWidth / Math.tan(fovH / 2)
    this.cameraDistance = Math.max(distForHeight, distForWidth)
    this.camera.position.set(0, 0, this.cameraDistance)
    this.camera.lookAt(0, 0, 0)
    this.camera.updateProjectionMatrix()

    if (this.texture) {
      this.texture.destroy(false)
    }
    this.texture = Texture.from(this.canvas)
    this.sprite.texture = this.texture
  }

  private applyPerspective(perspectiveStrength: number) {
    const t = Math.max(0, Math.min(1, perspectiveStrength))
    const fov = 12 + t * 55
    if (Math.abs(this.camera.fov - fov) < 0.01) return
    this.camera.fov = fov
    if (this.mesh?.geometry.boundingBox) {
      const box = this.mesh.geometry.boundingBox
      const width = Math.max(1, box.max.x - box.min.x)
      const height = Math.max(1, box.max.y - box.min.y)
      const fovRad = (fov * Math.PI) / 180
      const paddedHalfHeight = (height / 2) * FRAME_PADDING
      const paddedHalfWidth = (width / 2) * FRAME_PADDING
      const distForHeight = paddedHalfHeight / Math.tan(fovRad / 2)
      const fovH = 2 * Math.atan(Math.tan(fovRad / 2) * this.aspect)
      const distForWidth = paddedHalfWidth / Math.tan(fovH / 2)
      this.cameraDistance = Math.max(distForHeight, distForWidth)
    }
    this.camera.position.set(0, 0, this.cameraDistance)
    this.camera.lookAt(0, 0, 0)
    this.camera.updateProjectionMatrix()
  }

  updateConfig(layer: Text3DLayer, size: EngineSize, transform: Text3DRenderTransform) {
    if (this.disposed) return
    if (!layer.visible) {
      this.container.visible = false
      return
    }

    try {
      this.ensureFont(layer)

      const geoKey = text3dLayerGeometryKey(layer)
      if (geoKey !== this.geometryKey && this.font) {
        this.geometryKey = geoKey
        this.rebuildGeometry(layer)
      }

      if (!this.mesh || !this.texture) {
        this.container.visible = false
        return
      }

      this.container.visible = true
      this.container.zIndex = transform.zIndex

      const preset = SHADING_PRESETS[layer.shadingStyle] ?? SHADING_PRESETS.soft
      this.material.metalness = preset.metalness
      this.material.roughness = preset.roughness
      this.material.color = hexToThreeColor(layer.color)
      this.material.emissive = hexToThreeColor(layer.emissiveColor)
      this.material.emissiveIntensity = Math.max(0, transform.emissiveIntensity)

      this.applyPerspective(layer.perspectiveStrength)

      this.mesh.rotation.set(
        (transform.rotationXDeg * Math.PI) / 180,
        (transform.rotationYDeg * Math.PI) / 180,
        0,
      )
      this.mesh.scale.z = Math.max(0.05, transform.extrudeDepthMul)

      this.renderer.render(this.scene, this.camera)
      this.texture.source.update()

      const cx = size.width / 2 + transform.offsetX * size.width * 0.5
      const cy = size.height / 2 - transform.offsetY * size.height * 0.5
      this.container.position.set(cx, cy)
      this.container.rotation = -(transform.rotationZDeg * Math.PI) / 180

      const displayHeight = size.height * BASE_HEIGHT_FRACTION * Math.max(0.05, transform.scale)
      const displayWidth = displayHeight * this.aspect
      this.sprite.width = displayWidth
      this.sprite.height = displayHeight
      this.sprite.alpha = Math.min(1, Math.max(0, transform.opacity))

      this.updateSelectionBounds(cx, cy, displayWidth, displayHeight, transform.rotationZDeg)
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
        { x: -hw, y: -hh }, { x: hw, y: -hh }, { x: hw, y: hh }, { x: -hw, y: hh },
      ]
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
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
      this.mesh?.geometry.dispose()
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
