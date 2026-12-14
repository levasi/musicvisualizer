import * as THREE from 'three'
import {
  DEFAULT_WAVETABLE_PARAMS,
  type WavetableParams,
} from '@/components/home/wavetable/wavetableBackgroundTypes'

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

const RIPPLE_DURATION_SEC = 2.4
const RIPPLES_PER_CLICK = 4
const RIPPLE_STAGGER_SEC = 0.14
const RIPPLE_SPEED = 11
const RIPPLE_BASE_AMP = 2.1
/** Hero background target — keeps motion smooth without maxing CPU/GPU. */
const TARGET_FPS = 30
/** LFO rate for wavetable playhead — sine sweep slows at the ends like a knob. */
const HIGHLIGHT_SCAN_HZ = 0.28
const HIGHLIGHT_COLOR = '#ffe566'
const HIGHLIGHT_OPACITY = 1
const HIGHLIGHT_GLOW_OPACITY = 0.62
const HIGHLIGHT_FILL_OPACITY = 0.14
const SCENE_BACKGROUND = 0x141418
const BOUNDING_BOX_COLOR = 0x3a4034
const BOUNDING_BOX_OPACITY = 0.35
const BASE_PLANE_COLOR = 0x1c1f1a
const BASE_PLANE_OPACITY = 0.55

interface WavetableRipple {
  x: number
  z: number
  startTime: number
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
  private readonly highlightGlowLines: THREE.LineSegments
  private readonly highlightLines: THREE.LineSegments
  private readonly highlightFill: THREE.Mesh
  private readonly boundingBox: THREE.LineSegments
  private readonly basePlane: THREE.Mesh
  private readonly fieldGroup: THREE.Group
  private positions: Float32Array
  private colors!: Float32Array
  private highlightPositions!: Float32Array
  private highlightFillPositions!: Float32Array
  private highlightedLineIndex = 0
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
  private vertexCount = 0
  private ripples: WavetableRipple[] = []
  private readonly targetFrameMs = 1000 / TARGET_FPS
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointerNdc = new THREE.Vector2()
  private readonly localHit = new THREE.Vector3()
  private pointerDownHandler: ((event: PointerEvent) => void) | null = null

  private constructor(
    renderer: THREE.WebGLRenderer,
    container: HTMLElement,
    options: WavetableSceneOptions,
  ) {
    this.reducedMotion = options.reducedMotion ?? false
    this.maxDpr = options.maxDpr ?? 2
    this.params = { ...DEFAULT_WAVETABLE_PARAMS, ...options.params }

    this.renderer = renderer
    this.renderer.setClearColor(SCENE_BACKGROUND, 1)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxDpr))
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.scene.fog = new THREE.FogExp2(SCENE_BACKGROUND, 0.028)

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
    this.updateCamera()

    const { geometry, positions, colors, lineCount, samplesPerLine, vertexCount } =
      this.buildGeometry(this.params)
    this.positions = positions
    this.colors = colors
    this.lineCount = lineCount
    this.samplesPerLine = samplesPerLine
    this.vertexCount = vertexCount
    this.fillStaticPositions()

    const material = new THREE.LineBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: this.params.opacity,
      blending: THREE.NormalBlending,
      depthWrite: false,
    })

    this.lines = new THREE.LineSegments(geometry, material)

    const glowMaterial = new THREE.LineBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: this.params.opacity * 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.glowLines = new THREE.LineSegments(geometry, glowMaterial)
    this.fillLineDepthColors()

    const highlightGeometry = this.buildHighlightGeometry()
    const highlightColor = new THREE.Color(HIGHLIGHT_COLOR)

    const highlightGlowMaterial = new THREE.LineBasicMaterial({
      color: highlightColor,
      transparent: true,
      opacity: HIGHLIGHT_GLOW_OPACITY,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.highlightGlowLines = new THREE.LineSegments(highlightGeometry, highlightGlowMaterial)

    const highlightMaterial = new THREE.LineBasicMaterial({
      color: highlightColor,
      transparent: true,
      opacity: HIGHLIGHT_OPACITY,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.highlightLines = new THREE.LineSegments(highlightGeometry, highlightMaterial)

    const highlightFillGeometry = this.buildHighlightFillGeometry()
    this.highlightFill = new THREE.Mesh(
      highlightFillGeometry,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(HIGHLIGHT_COLOR),
        transparent: true,
        opacity: HIGHLIGHT_FILL_OPACITY,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )

    this.boundingBox = new THREE.LineSegments(
      this.buildBoundingBoxGeometry(),
      new THREE.LineBasicMaterial({
        color: BOUNDING_BOX_COLOR,
        transparent: true,
        opacity: BOUNDING_BOX_OPACITY,
        depthWrite: false,
      }),
    )

    this.basePlane = new THREE.Mesh(
      this.buildBasePlaneGeometry(),
      new THREE.MeshBasicMaterial({
        color: BASE_PLANE_COLOR,
        transparent: true,
        opacity: BASE_PLANE_OPACITY,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )

    this.syncHighlightPositions()

    const field = new THREE.Group()
    field.add(this.basePlane)
    field.add(this.glowLines)
    field.add(this.lines)
    field.add(this.highlightFill)
    field.add(this.boundingBox)
    field.add(this.highlightGlowLines)
    field.add(this.highlightLines)
    this.fieldGroup = field
    this.scene.add(field)
    this.updateFieldTransform()

    this.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight)
    this.updateVertices(0)
    this.renderFrame()
    this.bindPointerEvents()
  }

  private bindPointerEvents() {
    const canvas = this.renderer.domElement
    canvas.style.pointerEvents = 'auto'
    canvas.style.cursor = 'crosshair'

    this.pointerDownHandler = (event: PointerEvent) => {
      if (event.button !== 0) return
      if (this.triggerRippleAtClient(event.clientX, event.clientY)) {
        event.stopPropagation()
      }
    }

    canvas.addEventListener('pointerdown', this.pointerDownHandler)
  }

  private unbindPointerEvents() {
    if (!this.pointerDownHandler) return
    this.renderer.domElement.removeEventListener('pointerdown', this.pointerDownHandler)
    this.pointerDownHandler = null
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
      powerPreference: 'default',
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

  private countVertices(lineCount: number, samplesPerLine: number) {
    return Math.max(0, lineCount * Math.max(0, samplesPerLine - 1) * 2)
  }

  private verticesPerLine() {
    return Math.max(0, (this.samplesPerLine - 1) * 2)
  }

  private buildGeometry(params: WavetableParams) {
    const lineCount = Math.max(8, Math.floor(params.lineCount))
    const samplesPerLine = Math.max(16, Math.floor(params.samplesPerLine))
    const vertexCount = this.countVertices(lineCount, samplesPerLine)
    const positions = new Float32Array(vertexCount * 3)
    const colors = new Float32Array(vertexCount * 3)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return { geometry, positions, colors, lineCount, samplesPerLine, vertexCount }
  }

  private fillLineDepthColors() {
    const baseColor = new THREE.Color(this.params.color)
    const lineCount = this.lineCount
    const vertsPerLine = this.verticesPerLine()

    for (let line = 0; line < lineCount; line += 1) {
      const zNorm = lineCount <= 1 ? 0 : line / (lineCount - 1)
      const fade = 0.18 + 0.82 * (1 - zNorm)
      const startVertex = line * vertsPerLine

      for (let v = 0; v < vertsPerLine; v += 1) {
        const base = (startVertex + v) * 3
        this.colors[base] = baseColor.r * fade
        this.colors[base + 1] = baseColor.g * fade
        this.colors[base + 2] = baseColor.b * fade
      }
    }

    const colorAttr = this.lines.geometry.getAttribute('color') as THREE.BufferAttribute
    colorAttr.needsUpdate = true
  }

  private buildHighlightFillGeometry() {
    const quadCount = Math.max(0, this.samplesPerLine - 1)
    this.highlightFillPositions = new Float32Array(quadCount * 6 * 3)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.highlightFillPositions, 3),
    )
    return geometry
  }

  private buildBoundingBoxGeometry() {
    const { fieldWidth, fieldDepth, amplitude } = this.params
    const halfW = fieldWidth * 0.5
    const halfD = fieldDepth * 0.5
    const top = amplitude * 1.45
    const bottom = -amplitude * 1.35

    const corners = [
      [-halfW, bottom, halfD],
      [halfW, bottom, halfD],
      [halfW, bottom, -halfD],
      [-halfW, bottom, -halfD],
      [-halfW, top, halfD],
      [halfW, top, halfD],
      [halfW, top, -halfD],
      [-halfW, top, -halfD],
    ] as const

    const edges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ] as const

    const positions = new Float32Array(edges.length * 2 * 3)
    let offset = 0
    for (const [a, b] of edges) {
      positions[offset++] = corners[a]![0]
      positions[offset++] = corners[a]![1]
      positions[offset++] = corners[a]![2]
      positions[offset++] = corners[b]![0]
      positions[offset++] = corners[b]![1]
      positions[offset++] = corners[b]![2]
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return geometry
  }

  private buildBasePlaneGeometry() {
    const { fieldWidth, fieldDepth, amplitude } = this.params
    const geometry = new THREE.PlaneGeometry(fieldWidth, fieldDepth)
    geometry.rotateX(-Math.PI / 2)
    geometry.translate(0, -amplitude * 1.35, 0)
    return geometry
  }

  private syncHighlightFill() {
    const vertsPerLine = this.verticesPerLine()
    if (vertsPerLine <= 0 || this.highlightedLineIndex < 0) return

    const startVertex = this.highlightedLineIndex * vertsPerLine
    const floorY = -this.params.amplitude * 1.35
    const points: Array<{ x: number; y: number; z: number }> = []

    points.push({
      x: this.positions[startVertex * 3]!,
      y: this.positions[startVertex * 3 + 1]!,
      z: this.positions[startVertex * 3 + 2]!,
    })

    for (let v = 0; v < vertsPerLine; v += 2) {
      const base = (startVertex + v) * 3
      points.push({
        x: this.positions[base + 3]!,
        y: this.positions[base + 4]!,
        z: this.positions[base + 5]!,
      })
    }

    let offset = 0
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i]!
      const b = points[i + 1]!

      this.highlightFillPositions[offset++] = a.x
      this.highlightFillPositions[offset++] = a.y
      this.highlightFillPositions[offset++] = a.z
      this.highlightFillPositions[offset++] = b.x
      this.highlightFillPositions[offset++] = b.y
      this.highlightFillPositions[offset++] = b.z
      this.highlightFillPositions[offset++] = b.x
      this.highlightFillPositions[offset++] = floorY
      this.highlightFillPositions[offset++] = b.z

      this.highlightFillPositions[offset++] = a.x
      this.highlightFillPositions[offset++] = a.y
      this.highlightFillPositions[offset++] = a.z
      this.highlightFillPositions[offset++] = b.x
      this.highlightFillPositions[offset++] = floorY
      this.highlightFillPositions[offset++] = b.z
      this.highlightFillPositions[offset++] = a.x
      this.highlightFillPositions[offset++] = floorY
      this.highlightFillPositions[offset++] = a.z
    }

    const positionAttr = this.highlightFill.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute
    positionAttr.needsUpdate = true
  }

  private buildHighlightGeometry() {
    const vertsPerLine = this.verticesPerLine()
    this.highlightPositions = new Float32Array(vertsPerLine * 3)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.highlightPositions, 3),
    )
    return geometry
  }

  private syncHighlightPositions() {
    const vertsPerLine = this.verticesPerLine()
    if (vertsPerLine <= 0 || this.highlightedLineIndex < 0) return

    const startVertex = this.highlightedLineIndex * vertsPerLine
    for (let v = 0; v < vertsPerLine; v += 1) {
      const src = (startVertex + v) * 3
      const dst = v * 3
      this.highlightPositions[dst] = this.positions[src]!
      this.highlightPositions[dst + 1] = this.positions[src + 1]!
      this.highlightPositions[dst + 2] = this.positions[src + 2]!
    }

    const positionAttr = this.highlightLines.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute
    positionAttr.needsUpdate = true
    this.syncHighlightFill()
  }

  private highlightLineForTime(time: number) {
    if (this.lineCount <= 1) return 0

    const normalized = Math.sin(time * HIGHLIGHT_SCAN_HZ * Math.PI * 2) * 0.5 + 0.5
    return Math.min(this.lineCount - 1, Math.floor(normalized * this.lineCount))
  }

  private updateHighlightedLine() {
    if (this.lineCount <= 0) return

    const nextLine = this.highlightLineForTime(this.elapsed)
    if (nextLine === this.highlightedLineIndex) return

    this.highlightedLineIndex = nextLine
    this.syncHighlightPositions()
  }

  private fillStaticPositions() {
    const { fieldWidth, fieldDepth } = this.params
    const lineCount = this.lineCount
    const samplesPerLine = this.samplesPerLine
    let vertex = 0

    for (let line = 0; line < lineCount; line++) {
      const zNorm = lineCount <= 1 ? 0 : line / (lineCount - 1)
      const z = lerp(fieldDepth * 0.5, -fieldDepth * 0.5, zNorm)

      let prevX = 0
      let prevZ = z

      for (let sample = 0; sample < samplesPerLine; sample++) {
        const xNorm = sample / (samplesPerLine - 1)
        const x = lerp(-fieldWidth * 0.5, fieldWidth * 0.5, xNorm)

        if (sample > 0) {
          const base = vertex * 3
          this.positions[base] = prevX
          this.positions[base + 2] = prevZ
          this.positions[base + 3] = x
          this.positions[base + 5] = z
          vertex += 2
        }

        prevX = x
        prevZ = z
      }
    }
  }

  private rebuildGeometry(params: WavetableParams) {
    const nextLineCount = Math.max(8, Math.floor(params.lineCount))
    const nextSamples = Math.max(16, Math.floor(params.samplesPerLine))

    if (nextLineCount === this.lineCount && nextSamples === this.samplesPerLine) {
      return
    }

    this.lines.geometry.dispose()
    const { geometry, positions, colors, lineCount, samplesPerLine, vertexCount } =
      this.buildGeometry(params)
    this.lines.geometry = geometry
    this.glowLines.geometry = geometry
    this.positions = positions
    this.colors = colors
    this.lineCount = lineCount
    this.samplesPerLine = samplesPerLine
    this.vertexCount = vertexCount
    this.highlightedLineIndex = this.highlightLineForTime(this.elapsed)
    this.fillStaticPositions()
    this.fillLineDepthColors()

    this.highlightLines.geometry.dispose()
    const highlightGeometry = this.buildHighlightGeometry()
    this.highlightGlowLines.geometry = highlightGeometry
    this.highlightLines.geometry = highlightGeometry

    this.highlightFill.geometry.dispose()
    this.highlightFill.geometry = this.buildHighlightFillGeometry()

    this.boundingBox.geometry.dispose()
    this.boundingBox.geometry = this.buildBoundingBoxGeometry()

    this.basePlane.geometry.dispose()
    this.basePlane.geometry = this.buildBasePlaneGeometry()

    this.syncHighlightPositions()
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

  private sampleRippleDisplacement(x: number, z: number, time: number) {
    if (this.ripples.length === 0) return 0

    const intensity = clamp(this.params.rippleIntensity, 0, 4)
    if (intensity <= 0) return 0

    const rippleAmp = RIPPLE_BASE_AMP * intensity
    let displacement = 0

    for (const ripple of this.ripples) {
      const age = time - ripple.startTime
      if (age < 0 || age > RIPPLE_DURATION_SEC) continue

      const dx = x - ripple.x
      const dz = z - ripple.z
      const dist = Math.hypot(dx, dz)
      const waveFront = age * RIPPLE_SPEED
      const fade = Math.exp(-age * 1.05)

      for (let ring = 0; ring < 3; ring += 1) {
        const front = waveFront - ring * 1.35
        const ringDist = Math.abs(dist - front)
        if (ringDist > 3.5) continue

        const phase = (dist - front) * 2.8 - age * 5.2
        displacement +=
          Math.sin(phase) *
          rippleAmp *
          fade *
          Math.exp(-ringDist * 0.42) *
          (1 - ring * 0.18)
      }
    }

    return displacement
  }

  private pruneRipples(time: number) {
    if (this.ripples.length === 0) return
    this.ripples = this.ripples.filter(
      (ripple) => time - ripple.startTime < RIPPLE_DURATION_SEC + RIPPLE_STAGGER_SEC * RIPPLES_PER_CLICK,
    )
  }

  triggerRippleAtClient(clientX: number, clientY: number): boolean {
    if (this.destroyed || this.reducedMotion) return false
    if (this.params.rippleIntensity <= 0) return false

    const canvas = this.renderer.domElement
    const rect = canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return false
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return false
    }

    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1

    this.raycaster.setFromCamera(this.pointerNdc, this.camera)
    this.raycaster.params.Line = { threshold: 0.32 }

    this.fieldGroup.updateMatrixWorld(true)
    const hits = this.raycaster.intersectObject(this.lines, false)
    if (hits.length === 0) return false

    const hit = hits[0]
    if (!hit?.point) return false

    this.localHit.copy(hit.point)
    this.fieldGroup.worldToLocal(this.localHit)

    const halfW = this.params.fieldWidth * 0.5
    const halfD = this.params.fieldDepth * 0.5
    if (Math.abs(this.localHit.x) > halfW || Math.abs(this.localHit.z) > halfD) {
      return false
    }

    this.spawnRippleAt(this.localHit.x, this.localHit.z)
    return true
  }

  private spawnRippleAt(x: number, z: number) {
    const start = this.elapsed

    for (let i = 0; i < RIPPLES_PER_CLICK; i += 1) {
      this.ripples.push({
        x,
        z,
        startTime: start + i * RIPPLE_STAGGER_SEC,
      })
    }

    this.pruneRipples(start)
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
    const hasRipples = this.ripples.length > 0
    let vertex = 0

    for (let line = 0; line < lineCount; line++) {
      const zNorm = lineCount <= 1 ? 0 : line / (lineCount - 1)
      const z = lerp(fieldDepth * 0.5, -fieldDepth * 0.5, zNorm)
      const scroll = time * scrollSpeed * (0.65 + zNorm * 0.35)
      const morphBase = zNorm * TABLE_COUNT + time * morphSpeed * 6
      const noiseZ = zNorm * 3.1

      let prevY = 0

      for (let sample = 0; sample < samplesPerLine; sample++) {
        const xNorm = sample / (samplesPerLine - 1)
        const x = lerp(-fieldWidth * 0.5, fieldWidth * 0.5, xNorm)

        const phase = xNorm * frequency + scroll + zNorm * 0.4
        const tableIndex =
          morphBase + noise2D(xNorm * 2.2, noiseZ) * noiseStrength * 2.5

        const wave = sampleWavetable(this.tables, phase, tableIndex)
        const turbulence =
          noise2D(x * 0.35 + time * 0.4, z * 0.25 - time * 0.25) * noiseStrength
        const ripple = hasRipples ? this.sampleRippleDisplacement(x, z, time) : 0
        const y = wave * amplitude + turbulence + ripple

        if (sample > 0) {
          const base = vertex * 3
          this.positions[base + 1] = prevY
          this.positions[base + 4] = y
          vertex += 2
        }

        prevY = y
      }
    }

    const positionAttr = this.lines.geometry.getAttribute('position') as THREE.BufferAttribute
    positionAttr.needsUpdate = true
    this.syncHighlightPositions()
  }

  private renderFrame() {
    if (this.destroyed) return
    this.renderer.render(this.scene, this.camera)
  }

  private tick = (now: number) => {
    if (!this.running || this.destroyed) return
    this.rafId = requestAnimationFrame(this.tick)

    const frameDeltaMs = now - this.lastFrame
    if (frameDeltaMs < this.targetFrameMs) return

    const dt = Math.min(0.05, frameDeltaMs / 1000)
    this.lastFrame = now
    if (!this.reducedMotion) {
      this.elapsed += dt
      this.pruneRipples(this.elapsed)
      this.updateVertices(this.elapsed)
      this.updateHighlightedLine()
      this.renderFrame()
    }
  }

  private lastFrame = 0

  setParams(next: Partial<WavetableParams>) {
    if (this.destroyed) return
    Object.assign(this.params, next)

    const material = this.lines.material as THREE.LineBasicMaterial
    const glowMaterial = this.glowLines.material as THREE.LineBasicMaterial
    if (next.color !== undefined) {
      this.fillLineDepthColors()
    }
    if (next.opacity !== undefined) {
      material.opacity = next.opacity
      glowMaterial.opacity = next.opacity * 0.22
    }

    this.rebuildGeometry(this.params)
    if (next.fieldWidth !== undefined || next.fieldDepth !== undefined || next.amplitude !== undefined) {
      this.fillStaticPositions()
      this.boundingBox.geometry.dispose()
      this.boundingBox.geometry = this.buildBoundingBoxGeometry()
      this.basePlane.geometry.dispose()
      this.basePlane.geometry = this.buildBasePlaneGeometry()
    }
    this.updateFieldTransform()
    this.updateCamera()
    if (!this.reducedMotion) {
      this.updateVertices(this.elapsed)
    }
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
    this.unbindPointerEvents()
    this.lines.geometry.dispose()
    this.highlightLines.geometry.dispose()
    this.highlightFill.geometry.dispose()
    this.boundingBox.geometry.dispose()
    this.basePlane.geometry.dispose()
      ; (this.lines.material as THREE.Material).dispose()
      ; (this.glowLines.material as THREE.Material).dispose()
      ; (this.highlightGlowLines.material as THREE.Material).dispose()
      ; (this.highlightLines.material as THREE.Material).dispose()
      ; (this.highlightFill.material as THREE.Material).dispose()
      ; (this.boundingBox.material as THREE.Material).dispose()
      ; (this.basePlane.material as THREE.Material).dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
