import * as THREE from 'three'
import {
  DEFAULT_SPECTROGRAM_PARAMS,
  MAX_ZOOM,
  MIN_ZOOM,
  type SpectrogramParams,
} from '@/components/home/spectrogram/spectrogramBackgroundTypes'

/** Frequency bins across the field (log-spaced, low → high). */
const BINS = 160
/** Time slices kept in history (newest at the front). */
const ROWS = 110
/** Draw one waterfall line every N history rows. */
const LINE_ROW_STEP = 2
/** Synthesized spectrum frames per second — one history row each. */
const ROWS_PER_SEC = 30
const ROW_DT = 1 / ROWS_PER_SEC
/** Hero background target — keeps motion smooth without maxing CPU/GPU. */
const TARGET_FPS = 30

const FIELD_WIDTH = 18
const FIELD_DEPTH = 15
const FIELD_HEIGHT = 2.8

/** Widens every spectral peak — higher = rounder, softer hills. */
const PEAK_SPREAD = 2.1
/** Neighbour-averaging passes across frequency after synthesis. */
const BLUR_PASSES = 3
/** Per-row smoothing toward the new spectrum (rise faster than fall, like a meter). */
const ATTACK = 0.45
const RELEASE = 0.12

const MIN_FREQ = 30
const MAX_FREQ = 16000
const BPM = 112

/** Fixed camera framing; the field turns in place under it (see drag handling). */
const CAMERA_TARGET = new THREE.Vector3(2.75, -0.4, -3.5)
const CAMERA_OFFSET = new THREE.Vector3(-6.25, 6.6, 18)
/** Degrees of field rotation per pixel dragged. */
const DRAG_DEG_PER_PX_Y = 0.2
const DRAG_DEG_PER_PX_X = 0.1
/** Tilt range while dragging, so the field can't flip under or over itself. */
const DRAG_MIN_ROTATION_X = -45
const DRAG_MAX_ROTATION_X = 60
/** How quickly the displayed rotation catches up with the target (per second). */
const ROTATION_EASE = 10
const WHEEL_ZOOM_SPEED = 0.0015
/** Report wheel zoom once the wheel goes quiet, not on every tick. */
const WHEEL_REPORT_DELAY_MS = 200

const SCENE_BACKGROUND = 0x141418
const PLAYHEAD_COLOR = '#d9f99d'

/** Root-position chord voicings (Hz), one per bar: Am – F – C – G. */
const CHORDS: number[][] = [
  [110.0, 130.81, 164.81, 220.0],
  [87.31, 130.81, 174.61, 220.0],
  [130.81, 164.81, 196.0, 261.63],
  [98.0, 146.83, 196.0, 246.94],
]
/** Lead arpeggio steps (index into the chord, octave multiplier). */
const ARP_PATTERN: [number, number][] = [
  [0, 4], [2, 4], [1, 4], [3, 4], [2, 4], [1, 8], [3, 4], [2, 4],
]

export interface SpectrogramSceneOptions {
  reducedMotion?: boolean
  maxDpr?: number
  params?: Partial<SpectrogramParams>
  /** Called when a drag, pan or zoom finishes, with the params it changed. */
  onViewChange?: (change: Partial<SpectrogramParams>) => void
  /**
   * Bind drag/pan/wheel-zoom on the canvas. Off by default: for visitors the hero must not
   * catch the wheel (it would stop the page scrolling) or the mouse. See setInteractive.
   */
  interactive?: boolean
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

/** Wrap an angle in degrees into [-180, 180). */
function wrapDegrees(deg: number) {
  return ((((deg + 180) % 360) + 360) % 360) - 180
}

const LOG_RANGE = Math.log(MAX_FREQ / MIN_FREQ)

function freqToBin(freq: number) {
  return (Math.log(freq / MIN_FREQ) / LOG_RANGE) * (BINS - 1)
}

/**
 * Procedural "song": kick, snare, hats, a chord pad with harmonics and a lead arpeggio,
 * rendered straight into a magnitude spectrum so the hero needs no audio file.
 */
class SpectrumSynth {
  private readonly frame = new Float32Array(BINS)
  private readonly scratch = new Float32Array(BINS)
  private readonly smoothed = new Float32Array(BINS)

  private addPeak(freq: number, amp: number, baseWidth = 1.1) {
    const width = baseWidth * PEAK_SPREAD
    const center = freqToBin(freq)
    if (center < -4 || center > BINS + 4) return
    const from = Math.max(0, Math.floor(center - width * 4))
    const to = Math.min(BINS - 1, Math.ceil(center + width * 4))
    const inv = 1 / (2 * width * width)
    for (let b = from; b <= to; b++) {
      const d = b - center
      this.frame[b]! += amp * Math.exp(-d * d * inv)
    }
  }

  private addBand(lowHz: number, highHz: number, amp: number, roughness: number) {
    const lo = freqToBin(lowHz)
    const hi = freqToBin(highHz)
    for (let b = Math.max(0, Math.floor(lo - 6)); b <= Math.min(BINS - 1, Math.ceil(hi + 6)); b++) {
      const edge = b < lo ? Math.exp(-((lo - b) ** 2) / 8) : b > hi ? Math.exp(-((b - hi) ** 2) / 8) : 1
      this.frame[b]! += amp * edge * (1 - roughness * 0.3 + roughness * 0.3 * Math.random())
    }
  }

  /** Magnitude spectrum (0–1) at song time `t` seconds. */
  sample(t: number): Float32Array {
    const f = this.frame
    const beat = (t * BPM) / 60
    const beatFrac = beat - Math.floor(beat)
    const beatIndex = Math.floor(beat)
    const bar = Math.floor(beat / 4)
    const chord = CHORDS[bar % CHORDS.length]!

    // Noise floor that rolls off toward the highs, gently breathing.
    const breath = 0.75 + 0.25 * Math.sin(t * 0.35)
    for (let b = 0; b < BINS; b++) {
      const tilt = 1 - b / BINS
      f[b] = (0.05 + 0.07 * tilt) * breath * (0.9 + 0.1 * Math.random())
    }

    // Kick on every beat: a pitch-dropping low thump.
    const kickEnv = Math.exp(-beatFrac * 7)
    const kickPitch = 48 + 90 * Math.exp(-beatFrac * 22)
    this.addPeak(kickPitch, 1.05 * kickEnv, 2.6)
    this.addPeak(kickPitch * 2, 0.35 * kickEnv, 2)

    // Snare on 2 and 4: tonal body plus broadband noise.
    if (beatIndex % 2 === 1) {
      const snareEnv = Math.exp(-beatFrac * 9)
      this.addPeak(190, 0.5 * snareEnv, 1.6)
      this.addBand(400, 7000, 0.42 * snareEnv, 0.55)
    }

    // Closed hats on 8ths, a little louder on the offbeat.
    const eighth = beat * 2
    const eighthFrac = eighth - Math.floor(eighth)
    const hatEnv = Math.exp(-eighthFrac * 16) * (Math.floor(eighth) % 2 === 1 ? 0.5 : 0.32)
    this.addBand(6500, 15000, hatEnv, 0.6)

    // Bass: chord root, pumping against the kick (sidechain feel).
    const pump = 0.45 + 0.55 * (1 - Math.exp(-beatFrac * 5))
    this.addPeak(chord[0]! / 2, 0.75 * pump, 1.3)
    this.addPeak(chord[0]!, 0.38 * pump, 1.1)

    // Pad: every chord tone with decaying harmonics and slow swell.
    const swell = 0.55 + 0.25 * Math.sin(t * 0.9) * Math.sin(t * 0.23)
    for (const note of chord) {
      for (let h = 1; h <= 7; h++) {
        this.addPeak(note * 2 * h, (0.34 * swell * pump) / (h * 0.9), 0.9)
      }
    }

    // Lead arpeggio on 8ths.
    const step = ARP_PATTERN[Math.floor(eighth) % ARP_PATTERN.length]!
    const leadEnv = 0.25 + 0.75 * Math.exp(-eighthFrac * 4)
    const lead = chord[step[0]]! * step[1]
    const vibrato = 1 + 0.004 * Math.sin(t * 34)
    for (let h = 1; h <= 5; h++) {
      this.addPeak(lead * h * vibrato, (0.6 * leadEnv) / h, 0.8)
    }

    // Blur across frequency so neighbouring bins blend into rounded hills.
    const tmp = this.scratch
    for (let pass = 0; pass < BLUR_PASSES; pass++) {
      for (let b = 0; b < BINS; b++) {
        const l = f[Math.max(0, b - 1)]!
        const r = f[Math.min(BINS - 1, b + 1)]!
        tmp[b] = (l + 2 * f[b]! + r) * 0.25
      }
      f.set(tmp)
    }

    // Soft-knee compression into 0–1, then ease each bin toward it over time.
    const out = this.smoothed
    for (let b = 0; b < BINS; b++) {
      const target = clamp(1 - Math.exp(-f[b]! * 1.35), 0, 1)
      const prev = out[b]!
      out[b] = prev + (target - prev) * (target > prev ? ATTACK : RELEASE)
    }

    return out
  }
}

const COLORMAP_GLSL = /* glsl */ `
  vec3 spectroColor(float m) {
    vec3 c0 = vec3(0.078, 0.078, 0.094);
    vec3 c1 = vec3(0.086, 0.137, 0.149);
    vec3 c2 = vec3(0.180, 0.329, 0.333);
    vec3 c3 = vec3(0.400, 0.600, 0.200);
    vec3 c4 = vec3(0.698, 0.851, 0.145);
    vec3 c5 = vec3(0.960, 1.000, 0.620);
    if (m < 0.18) return mix(c0, c1, m / 0.18);
    if (m < 0.42) return mix(c1, c2, (m - 0.18) / 0.24);
    if (m < 0.66) return mix(c2, c3, (m - 0.42) / 0.24);
    if (m < 0.86) return mix(c3, c4, (m - 0.66) / 0.20);
    return mix(c4, c5, clamp((m - 0.86) / 0.14, 0.0, 1.0));
  }
`

const VERTEX_SHADER = /* glsl */ `
  uniform sampler2D uData;
  uniform float uHeight;
  uniform float uLift;
  varying float vMag;
  varying float vAge;
  varying float vFreq;

  void main() {
    float m = texture2D(uData, uv).r;
    vMag = m;
    vAge = uv.y;
    vFreq = uv.x;
    vec3 p = position;
    p.y += m * uHeight + uLift;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const SURFACE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uBackground;
  varying float vMag;
  varying float vAge;
  varying float vFreq;
  ${COLORMAP_GLSL}

  void main() {
    vec3 color = spectroColor(vMag) * 0.62;
    float fade = smoothstep(0.35, 1.0, vAge);
    float sideFade = smoothstep(0.0, 0.06, vFreq) * smoothstep(1.0, 0.94, vFreq);
    color = mix(uBackground, color, (1.0 - fade * 0.85) * sideFade);
    gl_FragColor = vec4(color, 1.0);
  }
`

const LINE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uBackground;
  uniform float uOpacity;
  varying float vMag;
  varying float vAge;
  varying float vFreq;
  ${COLORMAP_GLSL}

  void main() {
    vec3 color = spectroColor(clamp(vMag * 1.08 + 0.12, 0.0, 1.0));
    float fade = 1.0 - smoothstep(0.25, 1.0, vAge);
    float sideFade = smoothstep(0.0, 0.06, vFreq) * smoothstep(1.0, 0.94, vFreq);
    gl_FragColor = vec4(color, uOpacity * fade * sideFade);
  }
`

export class SpectrogramScene {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly field: THREE.Group
  private readonly surface: THREE.Mesh
  private readonly lines: THREE.LineSegments
  private readonly playhead: THREE.LineSegments
  private readonly playheadGlow: THREE.LineSegments
  private readonly dataTexture: THREE.DataTexture
  private readonly data: Uint8Array
  private readonly synth = new SpectrumSynth()
  private readonly reducedMotion: boolean
  private readonly params: SpectrogramParams
  private readonly targetFrameMs = 1000 / TARGET_FPS

  private width = 1
  private height = 1
  private maxDpr = 2
  private songTime = 0
  private rowAccumulator = 0
  private elapsed = 0
  private lastFrame = 0
  private rafId = 0
  private running = false
  private destroyed = false
  /** Rotation actually drawn (degrees); eases toward params.rotation*. */
  private readonly displayedRotation = new THREE.Vector3()
  private readonly onViewChange: SpectrogramSceneOptions['onViewChange']
  private drag: {
    mode: 'rotate' | 'pan'
    pointerId: number
    lastX: number
    lastY: number
    moved: boolean
  } | null = null
  private wheelReportTimer = 0
  private interactive = false
  private readonly panRight = new THREE.Vector3()
  private readonly panUp = new THREE.Vector3()

  private constructor(
    renderer: THREE.WebGLRenderer,
    container: HTMLElement,
    options: SpectrogramSceneOptions,
  ) {
    this.reducedMotion = options.reducedMotion ?? false
    this.maxDpr = options.maxDpr ?? 2
    this.params = { ...DEFAULT_SPECTROGRAM_PARAMS, ...options.params }
    this.onViewChange = options.onViewChange
    this.snapDisplayedRotation()

    this.renderer = renderer
    this.renderer.setClearColor(SCENE_BACKGROUND, 1)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxDpr))
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)

    this.data = new Uint8Array(BINS * ROWS)
    this.dataTexture = new THREE.DataTexture(
      this.data,
      BINS,
      ROWS,
      THREE.RedFormat,
      THREE.UnsignedByteType,
    )
    this.dataTexture.minFilter = THREE.LinearFilter
    this.dataTexture.magFilter = THREE.LinearFilter
    this.dataTexture.wrapS = THREE.ClampToEdgeWrapping
    this.dataTexture.wrapT = THREE.ClampToEdgeWrapping
    this.dataTexture.needsUpdate = true

    // Raw sRGB, matching the clear color on screen: a THREE.Color uniform would be
    // converted to linear and render darker, leaving a visible seam at the far edge.
    const background = new THREE.Vector3(
      ((SCENE_BACKGROUND >> 16) & 0xff) / 255,
      ((SCENE_BACKGROUND >> 8) & 0xff) / 255,
      (SCENE_BACKGROUND & 0xff) / 255,
    )

    this.surface = new THREE.Mesh(
      this.buildSurfaceGeometry(),
      new THREE.ShaderMaterial({
        uniforms: {
          uData: { value: this.dataTexture },
          uHeight: { value: FIELD_HEIGHT },
          uLift: { value: 0 },
          uBackground: { value: background },
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: SURFACE_FRAGMENT_SHADER,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      }),
    )

    this.lines = new THREE.LineSegments(
      this.buildLineGeometry(),
      new THREE.ShaderMaterial({
        uniforms: {
          uData: { value: this.dataTexture },
          uHeight: { value: FIELD_HEIGHT },
          uLift: { value: 0.01 },
          uBackground: { value: background },
          uOpacity: { value: 0.85 },
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: LINE_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )

    const playheadGeometry = this.buildRowGeometry(0)
    const playheadUniforms = {
      uData: { value: this.dataTexture },
      uHeight: { value: FIELD_HEIGHT },
      uLift: { value: 0.03 },
    }
    const playheadFragment = (opacity: number) => /* glsl */ `
      uniform vec3 uColor;
      varying float vFreq;
      void main() {
        float sideFade = smoothstep(0.0, 0.06, vFreq) * smoothstep(1.0, 0.94, vFreq);
        gl_FragColor = vec4(uColor, ${opacity.toFixed(2)} * sideFade);
      }
    `
    const playheadColor = new THREE.Color(PLAYHEAD_COLOR).convertLinearToSRGB()
    this.playhead = new THREE.LineSegments(
      playheadGeometry,
      new THREE.ShaderMaterial({
        uniforms: { ...playheadUniforms, uColor: { value: playheadColor } },
        vertexShader: VERTEX_SHADER,
        fragmentShader: playheadFragment(1),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    this.playheadGlow = new THREE.LineSegments(
      this.buildRowGeometry(1 / (ROWS - 1)),
      new THREE.ShaderMaterial({
        uniforms: { ...playheadUniforms, uColor: { value: playheadColor } },
        vertexShader: VERTEX_SHADER,
        fragmentShader: playheadFragment(0.45),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )

    this.field = new THREE.Group()
    this.field.add(this.surface)
    this.field.add(this.lines)
    this.field.add(this.playheadGlow)
    this.field.add(this.playhead)
    this.scene.add(this.field)
    this.updateFieldTransform()

    // Fill the whole history up front so the first frame already looks like music.
    this.songTime = 0
    for (let i = 0; i < ROWS; i++) this.pushRow()

    this.setInteractive(options.interactive ?? false)
    this.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight)
    this.renderFrame()
  }

  static async create(
    container: HTMLElement,
    options: SpectrogramSceneOptions = {},
    signal?: AbortSignal,
  ): Promise<SpectrogramScene> {
    if (signal?.aborted) {
      throw new DOMException('SpectrogramScene create aborted', 'AbortError')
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
      throw new DOMException('SpectrogramScene create aborted', 'AbortError')
    }

    const scene = new SpectrogramScene(renderer, container, options)

    if (signal?.aborted) {
      scene.destroy()
      throw new DOMException('SpectrogramScene create aborted', 'AbortError')
    }

    return scene
  }

  /** x = frequency (uv.x), z = time (uv.y; 0 = newest, at the front). */
  private gridPosition(u: number, v: number, out: number[]) {
    out.push((u - 0.5) * FIELD_WIDTH, 0, (0.5 - v) * FIELD_DEPTH)
  }

  private buildSurfaceGeometry() {
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []

    for (let r = 0; r < ROWS; r++) {
      const v = r / (ROWS - 1)
      for (let b = 0; b < BINS; b++) {
        const u = b / (BINS - 1)
        this.gridPosition(u, v, positions)
        uvs.push(u, v)
      }
    }

    for (let r = 0; r < ROWS - 1; r++) {
      for (let b = 0; b < BINS - 1; b++) {
        const a = r * BINS + b
        const c = a + BINS
        indices.push(a, c, a + 1, a + 1, c, c + 1)
      }
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setIndex(indices)
    return geometry
  }

  private appendRowSegments(v: number, positions: number[], uvs: number[]) {
    for (let b = 0; b < BINS - 1; b++) {
      const u0 = b / (BINS - 1)
      const u1 = (b + 1) / (BINS - 1)
      this.gridPosition(u0, v, positions)
      this.gridPosition(u1, v, positions)
      uvs.push(u0, v, u1, v)
    }
  }

  private buildLineGeometry() {
    const positions: number[] = []
    const uvs: number[] = []
    for (let r = LINE_ROW_STEP; r < ROWS; r += LINE_ROW_STEP) {
      this.appendRowSegments(r / (ROWS - 1), positions, uvs)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    return geometry
  }

  private buildRowGeometry(v: number) {
    const positions: number[] = []
    const uvs: number[] = []
    this.appendRowSegments(v, positions, uvs)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    return geometry
  }

  /** Shift history back one row and write the newest spectrum into row 0. */
  private pushRow() {
    const spectrum = this.synth.sample(this.songTime)
    this.songTime += ROW_DT
    this.data.copyWithin(BINS, 0, BINS * (ROWS - 1))
    for (let b = 0; b < BINS; b++) {
      this.data[b] = Math.round(spectrum[b]! * 255)
    }
    this.dataTexture.needsUpdate = true
  }

  private updateCamera() {
    // Pull back on narrow viewports so the field still reads.
    const aspect = this.width / this.height
    const scale = (aspect < 1 ? 1.38 : aspect < 1.4 ? 1.14 : 1) * this.params.zoom
    this.camera.position.copy(CAMERA_OFFSET).multiplyScalar(scale).add(CAMERA_TARGET)
    this.camera.lookAt(CAMERA_TARGET)
  }

  /**
   * Drag turns the field around its own center (it is built centered on the group origin):
   * horizontal drag spins it, vertical drag tilts it. The result lands in params.rotationX/Y,
   * the same values the Rotation sliders drive. Middle-button drag pans the field (Position),
   * and the wheel zooms the camera (Zoom). Each is reported through onViewChange.
   */
  /** Turn the drag/pan/zoom controls on (admin tuning) or off (everyone else). */
  setInteractive(on: boolean) {
    if (this.destroyed || on === this.interactive) return
    this.interactive = on
    if (on) this.bindDrag()
    else this.unbindDrag()
  }

  private bindDrag() {
    const canvas = this.renderer.domElement
    canvas.style.pointerEvents = 'auto'
    canvas.style.cursor = 'grab'
    // Vertical touch swipes keep scrolling the page.
    canvas.style.touchAction = 'pan-y'
    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerUp)
    canvas.addEventListener('mousedown', this.onMouseDown)
    canvas.addEventListener('wheel', this.onWheel, { passive: false })
  }

  private unbindDrag() {
    const canvas = this.renderer.domElement
    canvas.removeEventListener('pointerdown', this.onPointerDown)
    canvas.removeEventListener('pointermove', this.onPointerMove)
    canvas.removeEventListener('pointerup', this.onPointerUp)
    canvas.removeEventListener('pointercancel', this.onPointerUp)
    canvas.removeEventListener('mousedown', this.onMouseDown)
    canvas.removeEventListener('wheel', this.onWheel)
    window.clearTimeout(this.wheelReportTimer)
    this.drag = null
    canvas.style.pointerEvents = ''
    canvas.style.cursor = ''
    canvas.style.touchAction = ''
  }

  /** Stop the browser's middle-click autoscroll, so the middle button can pan. */
  private onMouseDown = (event: MouseEvent) => {
    if (event.button === 1) event.preventDefault()
  }

  private onWheel = (event: WheelEvent) => {
    const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
    const zoom = clamp(this.params.zoom * Math.exp(delta * WHEEL_ZOOM_SPEED), MIN_ZOOM, MAX_ZOOM)
    // At a limit the wheel goes back to scrolling the page (zoomed fully out = default view).
    if (zoom === this.params.zoom) return
    event.preventDefault()

    this.params.zoom = zoom
    this.updateCamera()
    if (!this.running || this.reducedMotion) this.renderFrame()

    window.clearTimeout(this.wheelReportTimer)
    this.wheelReportTimer = window.setTimeout(() => {
      this.params.zoom = Math.round(this.params.zoom * 100) / 100
      this.updateCamera()
      this.onViewChange?.({ zoom: this.params.zoom })
    }, WHEEL_REPORT_DELAY_MS)
  }

  /** Move the field in the screen plane so it tracks the cursor at the field's depth. */
  private panBy(dx: number, dy: number) {
    const distance = this.camera.position.distanceTo(this.field.position)
    const fov = THREE.MathUtils.degToRad(this.camera.fov)
    const worldPerPx = (2 * distance * Math.tan(fov / 2)) / this.height
    this.panRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion)
    this.panUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion)
    const p = this.params
    p.positionX += (this.panRight.x * dx - this.panUp.x * dy) * worldPerPx
    p.positionY += (this.panRight.y * dx - this.panUp.y * dy) * worldPerPx
    p.positionZ += (this.panRight.z * dx - this.panUp.z * dy) * worldPerPx
  }

  private onPointerDown = (event: PointerEvent) => {
    if ((event.button !== 0 && event.button !== 1) || this.drag) return
    if (event.button === 1) event.preventDefault()
    this.drag = {
      mode: event.button === 1 ? 'pan' : 'rotate',
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false,
    }
    this.renderer.domElement.setPointerCapture(event.pointerId)
    this.renderer.domElement.style.cursor = event.button === 1 ? 'move' : 'grabbing'
  }

  private onPointerMove = (event: PointerEvent) => {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.pointerId) return
    const dx = event.clientX - drag.lastX
    const dy = event.clientY - drag.lastY
    drag.lastX = event.clientX
    drag.lastY = event.clientY
    if (dx === 0 && dy === 0) return
    drag.moved = true

    if (drag.mode === 'pan') {
      this.panBy(dx, dy)
      this.updateFieldTransform()
      if (!this.running || this.reducedMotion) this.renderFrame()
      return
    }

    const rotationY = wrapDegrees(this.params.rotationY + dx * DRAG_DEG_PER_PX_Y)
    const rotationX = clamp(
      this.params.rotationX + dy * DRAG_DEG_PER_PX_X,
      DRAG_MIN_ROTATION_X,
      DRAG_MAX_ROTATION_X,
    )
    this.params.rotationX = rotationX
    this.params.rotationY = rotationY
    if (!this.running || this.reducedMotion) {
      this.snapDisplayedRotation()
      this.updateFieldTransform()
      this.renderFrame()
    }
  }

  private onPointerUp = (event: PointerEvent) => {
    const drag = this.drag
    if (!drag || event.pointerId !== drag.pointerId) return
    this.drag = null
    const canvas = this.renderer.domElement
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId)
    canvas.style.cursor = 'grab'

    if (!drag.moved) return
    const p = this.params
    if (drag.mode === 'pan') {
      // Snap to the Position sliders' 0.1 step.
      p.positionX = Math.round(p.positionX * 10) / 10
      p.positionY = Math.round(p.positionY * 10) / 10
      p.positionZ = Math.round(p.positionZ * 10) / 10
      this.updateFieldTransform()
      if (!this.running || this.reducedMotion) this.renderFrame()
      this.onViewChange?.({ positionX: p.positionX, positionY: p.positionY, positionZ: p.positionZ })
    } else {
      // Whole degrees, matching the Rotation sliders' step.
      p.rotationX = Math.round(p.rotationX)
      p.rotationY = Math.round(p.rotationY)
      this.onViewChange?.({ rotationX: p.rotationX, rotationY: p.rotationY })
    }
  }

  private snapDisplayedRotation() {
    this.displayedRotation.set(this.params.rotationX, this.params.rotationY, this.params.rotationZ)
  }

  /** Ease the drawn rotation toward the target, taking the short way round on Y. */
  private easeDisplayedRotation(dt: number) {
    const k = 1 - Math.exp(-dt * ROTATION_EASE)
    const d = this.displayedRotation
    d.x += (this.params.rotationX - d.x) * k
    d.y += wrapDegrees(this.params.rotationY - d.y) * k
    d.z += (this.params.rotationZ - d.z) * k
  }

  private updateFieldTransform() {
    const { positionX, positionY, positionZ } = this.params
    const r = this.displayedRotation
    this.field.position.set(positionX, positionY, positionZ)
    // YXZ: spin around the vertical axis last, so a drag feels like a turntable.
    this.field.rotation.set(
      THREE.MathUtils.degToRad(r.x),
      THREE.MathUtils.degToRad(r.y),
      THREE.MathUtils.degToRad(r.z),
      'YXZ',
    )
  }

  setParams(next: Partial<SpectrogramParams>) {
    if (this.destroyed) return
    Object.assign(this.params, next)
    // The running loop eases toward the new rotation; otherwise jump straight there.
    if (!this.running || this.reducedMotion) this.snapDisplayedRotation()
    this.updateFieldTransform()
    if (next.zoom !== undefined) this.updateCamera()
    this.renderFrame()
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

    const dt = Math.min(0.1, frameDeltaMs / 1000)
    this.lastFrame = now
    if (this.reducedMotion) return

    this.elapsed += dt
    this.rowAccumulator += dt
    while (this.rowAccumulator >= ROW_DT) {
      this.rowAccumulator -= ROW_DT
      this.pushRow()
    }
    this.easeDisplayedRotation(dt)
    this.updateFieldTransform()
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
    this.updateCamera()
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
    this.setInteractive(false)
    for (const obj of [this.surface, this.lines, this.playhead, this.playheadGlow]) {
      obj.geometry.dispose()
      ;(obj.material as THREE.Material).dispose()
    }
    this.dataTexture.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
