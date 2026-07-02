import * as THREE from 'three'
import {
  DEFAULT_WAVETABLE_PARAMS,
  type WavetableParams,
} from '@/components/home/wavetableBackgroundTypes'

const TABLE_SIZE = 256
const TABLE_COUNT = 48

export interface WavetableSceneOptions {
  reducedMotion?: boolean
  maxDpr?: number
  params?: Partial<WavetableParams>
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function generateWavetables(): Float32Array[] {
  const tables: Float32Array[] = []

  for (let t = 0; t < TABLE_COUNT; t++) {
    const morph = t / (TABLE_COUNT - 1)
    const table = new Float32Array(TABLE_SIZE)

    for (let i = 0; i < TABLE_SIZE; i++) {
      const phase = (i / TABLE_SIZE) * Math.PI * 2
      const sine = Math.sin(phase)
      const saw = 2 * ((phase / (Math.PI * 2)) % 1) - 1
      const square = Math.sign(sine) * 0.85
      const tri =
        2 * Math.abs(2 * ((phase / (Math.PI * 2)) % 1) - 1) - 1

      const segment = morph * 4
      let value: number
      if (segment < 1) value = lerp(sine, saw, segment)
      else if (segment < 2) value = lerp(saw, square, segment - 1)
      else if (segment < 3) value = lerp(square, tri, segment - 2)
      else value = lerp(tri, sine, segment - 3)

      table[i] = value
    }

    tables.push(table)
  }

  return tables
}

function sampleWavetable(
  tables: Float32Array[],
  phase: number,
  tableIndex: number,
): number {
  const wrappedPhase = ((phase % 1) + 1) % 1
  const wrappedIndex = ((tableIndex % TABLE_COUNT) + TABLE_COUNT) % TABLE_COUNT
  const i0 = Math.floor(wrappedIndex)
  const i1 = (i0 + 1) % TABLE_COUNT
  const blend = wrappedIndex - i0

  const sampleAt = (table: Float32Array) => {
    const pos = wrappedPhase * (TABLE_SIZE - 1)
    const left = Math.floor(pos)
    const right = (left + 1) % TABLE_SIZE
    const frac = pos - left
    return table[left]! * (1 - frac) + table[right]! * frac
  }

  return lerp(sampleAt(tables[i0]!), sampleAt(tables[i1]!), blend)
}

function noise2D(x: number, z: number) {
  return (
    Math.sin(x * 1.7 + z * 0.9) * 0.55 +
    Math.sin(x * 3.1 - z * 1.4) * 0.3 +
    Math.sin(x * 5.3 + z * 2.2) * 0.15
  )
}

export class WavetableScene {
  private readonly tables = generateWavetables()
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly lines: THREE.LineSegments
  private readonly glowLines: THREE.LineSegments
  private readonly fieldGroup: THREE.Group
  private positions: Float32Array
  private readonly params: WavetableParams
  private readonly reducedMotion: boolean

  private width = 1
  private height = 1
  private maxDpr = 2
  private elapsed = 0
  private rafId = 0
  private running = false
  private destroyed = false
  private lineCount = 0
  private samplesPerLine = 0

  private constructor(
    renderer: THREE.WebGLRenderer,
    container: HTMLElement,
    options: WavetableSceneOptions,
  ) {
    this.reducedMotion = options.reducedMotion ?? false
    this.maxDpr = options.maxDpr ?? 2
    this.params = { ...DEFAULT_WAVETABLE_PARAMS, ...options.params }

    this.renderer = renderer
    this.renderer.setClearColor(0x000000, 1)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxDpr))
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.FogExp2(0x000000, 0.045)

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
    this.updateCamera()

    const { geometry, positions } = this.buildGeometry(this.params)
    this.positions = positions
    this.lineCount = this.params.lineCount
    this.samplesPerLine = this.params.samplesPerLine

    const material = new THREE.LineBasicMaterial({
      color: new THREE.Color(this.params.color),
      transparent: true,
      opacity: this.params.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    this.lines = new THREE.LineSegments(geometry, material)

    const glowGeometry = geometry.clone()
    const glowMaterial = new THREE.LineBasicMaterial({
      color: new THREE.Color(this.params.color),
      transparent: true,
      opacity: this.params.opacity * 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.glowLines = new THREE.LineSegments(glowGeometry, glowMaterial)

    const field = new THREE.Group()
    field.add(this.glowLines)
    field.add(this.lines)
    field.scale.set(1.02, 1.08, 1)
    this.fieldGroup = field
    this.scene.add(field)
    this.updateFieldTransform()

    this.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight)
    this.updateVertices(0)
    this.renderFrame()
  }

  static async create(
    container: HTMLElement,
    options: WavetableSceneOptions = {},
    signal?: AbortSignal,
  ): Promise<WavetableScene> {
    if (signal?.aborted) {
      throw new DOMException('WavetableScene create aborted', 'AbortError')
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'

    if (signal?.aborted) {
      renderer.dispose()
      throw new DOMException('WavetableScene create aborted', 'AbortError')
    }

    const scene = new WavetableScene(renderer, container, options)

    if (signal?.aborted) {
      scene.destroy()
      throw new DOMException('WavetableScene create aborted', 'AbortError')
    }

    return scene
  }

  private buildGeometry(params: WavetableParams) {
    const lineCount = Math.max(8, Math.floor(params.lineCount))
    const samplesPerLine = Math.max(16, Math.floor(params.samplesPerLine))
    const segmentCount = lineCount * (samplesPerLine - 1)
    const positions = new Float32Array(segmentCount * 2 * 3)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return { geometry, positions, lineCount, samplesPerLine }
  }

  private rebuildGeometry(params: WavetableParams) {
    const nextLineCount = Math.max(8, Math.floor(params.lineCount))
    const nextSamples = Math.max(16, Math.floor(params.samplesPerLine))

    if (nextLineCount === this.lineCount && nextSamples === this.samplesPerLine) {
      return
    }

    this.lines.geometry.dispose()
    const { geometry, positions, lineCount, samplesPerLine } = this.buildGeometry(params)
    this.lines.geometry = geometry
    this.glowLines.geometry = geometry.clone()
    this.positions = positions
    this.lineCount = lineCount
    this.samplesPerLine = samplesPerLine
  }

  private updateFieldTransform() {
    const {
      fieldPositionX,
      fieldPositionY,
      fieldPositionZ,
      fieldRotationX,
      fieldRotationY,
      fieldRotationZ,
    } = this.params

    this.fieldGroup.position.set(fieldPositionX, fieldPositionY, fieldPositionZ)
    this.fieldGroup.rotation.set(
      THREE.MathUtils.degToRad(fieldRotationX),
      THREE.MathUtils.degToRad(fieldRotationY),
      THREE.MathUtils.degToRad(fieldRotationZ),
    )
  }

  private updateCamera() {
    const { cameraTilt, cameraYaw, cameraDistance } = this.params
    const tilt = clamp(cameraTilt, -1.2, 1.2)
    const yaw = clamp(cameraYaw, -1.2, 1.2)
    const distance = clamp(cameraDistance, 6, 150)

    const x = Math.sin(yaw) * Math.cos(tilt) * distance
    const y = Math.sin(tilt) * distance + 2.2
    const z = Math.cos(yaw) * Math.cos(tilt) * distance

    this.camera.position.set(x, y, z)
    this.camera.lookAt(0, 0, -this.params.fieldDepth * 0.18)
  }

  private updateVertices(time: number) {
    const {
      amplitude,
      frequency,
      fieldWidth,
      fieldDepth,
      scrollSpeed,
      morphSpeed,
      noiseStrength,
    } = this.params

    const lineCount = this.lineCount
    const samplesPerLine = this.samplesPerLine
    let index = 0

    const writePoint = (x: number, y: number, z: number) => {
      this.positions[index++] = x
      this.positions[index++] = y
      this.positions[index++] = z
    }

    for (let line = 0; line < lineCount; line++) {
      const zNorm = lineCount <= 1 ? 0 : line / (lineCount - 1)
      const z = lerp(fieldDepth * 0.5, -fieldDepth * 0.5, zNorm)

      let prevX = 0
      let prevY = 0
      let prevZ = z

      for (let sample = 0; sample < samplesPerLine; sample++) {
        const xNorm = sample / (samplesPerLine - 1)
        const x = lerp(-fieldWidth * 0.5, fieldWidth * 0.5, xNorm)

        const phase =
          xNorm * frequency +
          time * scrollSpeed * (0.65 + zNorm * 0.35) +
          zNorm * 0.4
        const tableIndex =
          zNorm * TABLE_COUNT +
          time * morphSpeed * 6 +
          noise2D(xNorm * 2.2, zNorm * 3.1) * noiseStrength * 2.5

        const wave = sampleWavetable(this.tables, phase, tableIndex)
        const turbulence =
          noise2D(x * 0.35 + time * 0.4, z * 0.25 - time * 0.25) *
          noiseStrength
        const y = wave * amplitude + turbulence

        if (sample > 0) {
          writePoint(prevX, prevY, prevZ)
          writePoint(x, y, z)
        }

        prevX = x
        prevY = y
        prevZ = z
      }
    }

    const positionAttr = this.lines.geometry.getAttribute('position') as THREE.BufferAttribute
    positionAttr.needsUpdate = true

    const glowPositionAttr = this.glowLines.geometry.getAttribute('position') as THREE.BufferAttribute
    glowPositionAttr.array.set(this.positions)
    glowPositionAttr.needsUpdate = true
  }

  private renderFrame() {
    if (this.destroyed) return
    this.renderer.render(this.scene, this.camera)
  }

  private tick = (now: number) => {
    if (!this.running || this.destroyed) return
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000)
    this.lastFrame = now
    if (!this.reducedMotion) {
      this.elapsed += dt
      this.updateVertices(this.elapsed)
    }
    this.renderFrame()
    this.rafId = requestAnimationFrame(this.tick)
  }

  private lastFrame = 0

  setParams(next: Partial<WavetableParams>) {
    if (this.destroyed) return
    Object.assign(this.params, next)

    const material = this.lines.material as THREE.LineBasicMaterial
    const glowMaterial = this.glowLines.material as THREE.LineBasicMaterial
    if (next.color !== undefined) {
      material.color.set(next.color)
      glowMaterial.color.set(next.color)
    }
    if (next.opacity !== undefined) {
      material.opacity = next.opacity
      glowMaterial.opacity = next.opacity * 0.28
    }

    this.rebuildGeometry(this.params)
    this.updateFieldTransform()
    this.updateCamera()
    this.updateVertices(this.elapsed)
    this.renderFrame()
  }

  resize(width: number, height: number, maxDpr = this.maxDpr) {
    if (this.destroyed) return
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.maxDpr = maxDpr
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr))
    this.renderer.setSize(this.width, this.height, false)
    this.camera.aspect = this.width / this.height
    this.camera.updateProjectionMatrix()
    this.renderFrame()
  }

  resume() {
    if (this.destroyed || this.running) return
    this.running = true
    this.lastFrame = performance.now()
    this.rafId = requestAnimationFrame(this.tick)
  }

  pause() {
    this.running = false
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = 0
    }
  }

  destroy() {
    if (this.destroyed) return
    this.destroyed = true
    this.pause()
    this.lines.geometry.dispose()
      ; (this.lines.material as THREE.Material).dispose()
    this.glowLines.geometry.dispose()
      ; (this.glowLines.material as THREE.Material).dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
