import {
  Application,
  Container,
  Graphics,
  Text,
  type TextStyleFontWeight,
} from 'pixi.js'
import { GlowFilter } from 'pixi-filters/glow'
import { safeGraphicsClear } from '@/utils/pixiGraphics'

const BACKGROUND = 0x07040f
/** Legacy (U+2669–266F) + SMP notes, clefs, accidentals, rests */
const NOTE_GLYPHS = [
  // Note values — legacy
  '♩',
  '♪',
  '♫',
  '♬',
  // Accidentals — legacy
  '♭',
  '♮',
  '♯',
  // Clefs
  '𝄞',
  '𝄟',
  '𝄠',
  '𝄡',
  '𝄢',
  '𝄣',
  '𝄤',
  // Note values — formal (whole → 128th)
  '𝅝',
  '𝅗𝅥',
  '𝅘𝅥',
  '𝅘𝅥𝅮',
  '𝅘𝅥𝅯',
  '𝅘𝅥𝅰',
  '𝅘𝅥𝅱',
  '𝅘𝅥𝅲',
  '𝅥',
  '𝅦',
  '𝅧',
  '𝅨',
  // Double accidentals
  '𝄪',
  '𝄫',
  // Rests (whole → multiple measure)
  '𝄽',
  '𝄾',
  '𝄿',
  '𝅀',
  '𝅁',
  '𝅂',
  '𝅃',
  '𝅄',
  '𝅅',
] as const
const NOTE_COLORS = [0xe879f9, 0xa78bfa, 0x60a5fa] as const
const WAVE_COLORS = [0xa78bfa, 0xe879f9, 0x60a5fa, 0xc084fc] as const

const STAR_COUNT = 70
const NOTE_COUNT = 28
const MAX_NOTE_COUNT = 52
const TRAIL_LENGTH = 5
const NOTE_EDGE_PAD = 16
const POINTER_PROXIMITY_RADIUS = 220
const POINTER_PROXIMITY_RADIUS_SQ = POINTER_PROXIMITY_RADIUS * POINTER_PROXIMITY_RADIUS
const POINTER_SCALE_BOOST = 0.07
const POINTER_ATTRACTION_RADIUS = 360
const POINTER_ATTRACTION_RADIUS_SQ = POINTER_ATTRACTION_RADIUS * POINTER_ATTRACTION_RADIUS
const POINTER_ATTRACTION_STRENGTH = 0.95
const BPM = 60
const BEAT_SCALE_AMOUNT = 0.04
const BEAT_RADIANS_PER_SEC = (BPM / 60) * Math.PI * 2
const WAVE_SPARKLE_COUNT = 3
/** Horizontal sample spacing for sine waves — smaller = smoother curves. */
function waveSampleStep(width: number): number {
  return Math.max(2, width / 450)
}
const CLICK_REPULSE_RADIUS = 340
const CLICK_REPULSE_RADIUS_SQ = CLICK_REPULSE_RADIUS * CLICK_REPULSE_RADIUS
const CLICK_REPULSE_IMPULSE = 3.2
const CLICK_SUSTAINED_REPULSE = 0.85
const BURST_DECAY_PER_SEC = 2.1
const WAVE_PITCH_MULT_MAX = 1.45
/** Ease bursts into wave motion (per frame at 60fps). */
const BURST_ATTACK_SMOOTH = 0.1
const BURST_RELEASE_SMOOTH = 0.045
const NOTE_VELOCITY_DRAG = 0.99
const NOTE_MAX_SPEED = 1
/** Pull notes toward their assigned wave line (per frame at 60fps). */
const WAVE_STICK_SPRING = 0.14
/** Max random offset from the wave centerline (px). */
const WAVE_STICK_OFFSET = 1
/** Horizontal drift along waves (negative = right → left). */
const WAVE_DRIFT_SPEED = 0.02

interface Star {
  g: Graphics
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  alpha: number
}

interface Note {
  text: Text
  historyX: number[]
  historyY: number[]
  historyHead: number
  historySize: number
  x: number
  y: number
  vx: number
  vy: number
  depth: number
  baseScale: number
  wrapRadius: number
  wobblePhase: number
  wobbleSpeed: number
  color: (typeof NOTE_COLORS)[number]
  waveIndex: number
  yOffset: number
}

interface WaveLine {
  g: Graphics
  yRatio: number
  amplitude: number
  baseFrequency: number
  phase: number
  speed: number
  color: number
}

export interface MusicalNotesSceneOptions {
  reducedMotion?: boolean
  maxDpr?: number
}

export class MusicalNotesScene {
  private app: Application
  private container: HTMLElement
  private stars: Star[] = []
  private notes: Note[] = []
  private waves: WaveLine[] = []
  private starContainer: Container
  private waveContainer: Container
  private noteContainer: Container
  private trailLayer: Graphics
  private noteGlow: GlowFilter | null = null
  private bassLevel = 0
  private glowStrength = 0.9
  private elapsed = 0
  private reducedMotion: boolean
  private width = 0
  private height = 0
  private running = false
  private rafId = 0
  private lastFrameMs = 0
  private destroyed = false
  private pointerX = 0.5
  private pointerY = 0.5
  private pointerActive = false
  private pointerPx = 0
  private pointerPy = 0
  private burstLevel = 0
  private burstVisual = 0
  private burstPx = 0
  private burstPy = 0

  private constructor(
    app: Application,
    container: HTMLElement,
    options: MusicalNotesSceneOptions,
  ) {
    this.app = app
    this.container = container
    this.reducedMotion = options.reducedMotion ?? false

    this.starContainer = new Container({ blendMode: 'add' })
    this.waveContainer = new Container({ blendMode: 'add' })
    this.noteContainer = new Container()
    this.trailLayer = new Graphics()

    this.app.stage.addChild(this.starContainer, this.waveContainer, this.trailLayer, this.noteContainer)

    if (!this.reducedMotion) {
      this.noteGlow = new GlowFilter({
        color: 0xc084fc,
        distance: 8,
        outerStrength: 0.9,
        innerStrength: 0,
        quality: 0.12,
      })
      this.noteGlow.padding = 12
      this.noteContainer.filters = [this.noteGlow]
    }
  }

  private loop = () => {
    if (!this.running || this.destroyed) return

    const now = performance.now()
    const dt = this.lastFrameMs > 0 ? Math.min((now - this.lastFrameMs) / 1000, 0.05) : 1 / 60
    this.lastFrameMs = now

    try {
      this.onTick(dt)
      if (this.destroyed || !this.running) return
      this.app.render()
    } catch {
      this.stopLoop()
      return
    }

    if (this.running && !this.destroyed) {
      this.rafId = requestAnimationFrame(this.loop)
    }
  }

  private startLoop() {
    if (this.destroyed) return
    if (this.reducedMotion) {
      try {
        this.renderStaticFrame()
        this.app.render()
      } catch {
        /* teardown race */
      }
      return
    }
    if (this.running) return
    this.running = true
    this.lastFrameMs = 0
    this.rafId = requestAnimationFrame(this.loop)
  }

  private stopLoop() {
    this.running = false
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = 0
    }
  }

  private haltRendering() {
    this.destroyed = true
    this.stopLoop()

    try {
      this.app.ticker.stop()
    } catch {
      /* teardown race */
    }

    try {
      this.noteContainer.filters = null
      this.noteGlow?.destroy()
    } catch {
      /* teardown race */
    }
    this.noteGlow = null

    // Drop display objects before Application.destroy so render cannot batch
    // graphics whose internal context was already torn down.
    try {
      const children = [...this.app.stage.children]
      for (const child of children) {
        this.app.stage.removeChild(child)
        child.destroy({ children: true })
      }
    } catch {
      /* teardown race */
    }

    this.stars = []
    this.notes = []
    this.waves = []
  }

  static async create(
    container: HTMLElement,
    options: MusicalNotesSceneOptions = {},
    signal?: AbortSignal,
  ): Promise<MusicalNotesScene> {
    const maxDpr = options.maxDpr ?? 2
    const rect = container.getBoundingClientRect()
    const width = Math.max(1, Math.round(rect.width))
    const height = Math.max(1, Math.round(rect.height))

    const app = new Application()
    await app.init({
      width,
      height,
      background: BACKGROUND,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, maxDpr),
      autoDensity: true,
      autoStart: false,
    })

    if (signal?.aborted) {
      try {
        app.destroy(true, { children: true })
      } catch {
        /* strict-mode abort */
      }
      throw new DOMException('MusicalNotesScene create aborted', 'AbortError')
    }

    app.canvas.style.display = 'block'
    app.canvas.style.width = '100%'
    app.canvas.style.height = '100%'
    container.appendChild(app.canvas)

    const scene = new MusicalNotesScene(app, container, options)
    scene.width = width
    scene.height = height
    scene.buildScene()

    if (signal?.aborted) {
      scene.destroy()
      throw new DOMException('MusicalNotesScene create aborted', 'AbortError')
    }

    scene.startLoop()
    return scene
  }

  private buildScene() {
    this.createStars()
    this.createWaves()
    this.createNotes()
    if (this.reducedMotion) {
      this.renderStaticFrame()
    }
  }

  private createStars() {
    const count = this.reducedMotion ? 40 : STAR_COUNT
    for (let i = 0; i < count; i++) {
      const radius = 0.4 + Math.random() * 1.4
      const g = new Graphics()
      g.circle(0, 0, radius).fill({ color: 0xffffff, alpha: 0.15 + Math.random() * 0.55 })
      g.x = Math.random() * this.width
      g.y = Math.random() * this.height
      this.starContainer.addChild(g)
      this.stars.push({
        g,
        x: g.x,
        y: g.y,
        vx: (Math.random() - 0.5) * 0.15,
        vy: (Math.random() - 0.5) * 0.12,
        radius,
        alpha: g.alpha,
      })
    }
  }

  private createWaves() {
    const count = this.reducedMotion ? 3 : 5
    for (let i = 0; i < count; i++) {
      const g = new Graphics()
      this.waveContainer.addChild(g)
      this.waves.push({
        g,
        yRatio: 0.28 + i * 0.11,
        amplitude: 4 + i * 1,
        baseFrequency: 0.0025 + i * 0.0006,
        phase: i * 1.7,
        speed: 0.35 + i * 0.1,
        color: WAVE_COLORS[i % WAVE_COLORS.length]!,
      })
    }
  }

  private noteRadius(text: Text): number {
    const bounds = text.getLocalBounds()
    return Math.max(bounds.width, bounds.height) * 0.55 + NOTE_EDGE_PAD
  }

  private randomNotePosition(text: Text): { x: number; y: number; waveIndex: number } {
    const r = this.noteRadius(text)
    const waveIndex =
      this.waves.length > 0 ? Math.floor(Math.random() * this.waves.length) : 0
    const wave = this.waves[waveIndex]
    const minX = r + this.width * 0.35
    const maxX = this.width - r
    const x = minX + Math.random() * Math.max(0, maxX - minX)
    const y = wave
      ? this.waveYAt(x, wave) + (Math.random() - 0.5) * WAVE_STICK_OFFSET
      : r + Math.random() * Math.max(0, this.height - 2 * r)
    return { x, y, waveIndex }
  }

  private waveYAt(x: number, wave: WaveLine): number {
    const bassBoost = 1 + this.bassLevel * 0.2
    const pitchMult = 1 + this.burstVisual * (WAVE_PITCH_MULT_MAX - 1)
    const frequency = wave.baseFrequency * pitchMult
    const baseY = this.height * wave.yRatio
    const amp = wave.amplitude * bassBoost
    return baseY + Math.sin(x * frequency + wave.phase) * amp
  }

  private wrapNote(note: Note) {
    const r = note.wrapRadius
    if (note.x < -r) note.x = this.width + r
    if (note.x > this.width + r) note.x = this.width + r
    if (note.y < -r) note.y = this.height + r
    if (note.y > this.height + r) note.y = -r
  }

  private createNotes() {
    const count = this.reducedMotion ? 12 : NOTE_COUNT
    for (let i = 0; i < count; i++) {
      const waveIndex = this.waves.length > 0 ? i % this.waves.length : 0
      this.addNote(undefined, waveIndex)
    }
  }

  private clampNotePosition(x: number, y: number, wrapRadius: number) {
    const r = wrapRadius
    return {
      x: Math.max(r, Math.min(this.width - r, x)),
      y: Math.max(r, Math.min(this.height - r, y)),
    }
  }

  private removeOldestNote() {
    const oldest = this.notes.shift()
    if (!oldest) return
    this.noteContainer.removeChild(oldest.text)
    oldest.text.destroy()
  }

  private nearestWaveIndex(x: number, y: number): number {
    if (this.waves.length === 0) return 0
    let nearestWave = 0
    let nearestDist = Infinity
    for (let i = 0; i < this.waves.length; i++) {
      const waveY = this.waveYAt(x, this.waves[i]!)
      const dist = Math.abs(waveY - y)
      if (dist < nearestDist) {
        nearestDist = dist
        nearestWave = i
      }
    }
    return nearestWave
  }

  private addNote(at?: { x: number; y: number }, preferredWaveIndex?: number) {
    if (this.notes.length >= MAX_NOTE_COUNT) {
      this.removeOldestNote()
    }

    const depth = 0.3 + Math.random() * 0.7
    const color = NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)]!
    const glyph = NOTE_GLYPHS[Math.floor(Math.random() * NOTE_GLYPHS.length)]!
    const baseScale = 1.2 + depth * 0.7

    const fontSize = 20 + depth * 10
    const text = new Text({
      text: glyph,
      style: {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize,
        fill: color,
        fontWeight: '400' as TextStyleFontWeight,
        lineHeight: fontSize * 1.35,
      },
    })
    text.anchor.set(0.5)
    text.alpha = 0.25 + depth * 0.55
    text.scale.set(baseScale)

    const wrapRadius = this.noteRadius(text)
    let x: number
    let y: number
    let resolvedWaveIndex: number

    if (at) {
      const clamped = this.clampNotePosition(at.x, at.y, wrapRadius)
      x = clamped.x
      y = clamped.y
      resolvedWaveIndex = preferredWaveIndex ?? this.nearestWaveIndex(x, y)
    } else if (preferredWaveIndex !== undefined && this.waves[preferredWaveIndex]) {
      const wave = this.waves[preferredWaveIndex]!
      const minX = wrapRadius + this.width * 0.35
      const maxX = this.width - wrapRadius
      x = minX + Math.random() * Math.max(0, maxX - minX)
      y = this.waveYAt(x, wave) + (Math.random() - 0.5) * WAVE_STICK_OFFSET
      resolvedWaveIndex = preferredWaveIndex
    } else {
      const position = this.randomNotePosition(text)
      x = position.x
      y = position.y
      resolvedWaveIndex = position.waveIndex
    }

    text.x = x
    text.y = y

    this.noteContainer.addChild(text)

    const historyX = new Array<number>(TRAIL_LENGTH)
    const historyY = new Array<number>(TRAIL_LENGTH)
    historyX[0] = x
    historyY[0] = y

    let vx = -(0.04 + Math.random() * (0.1 + depth * 0.12))
    let vy = (Math.random() - 0.5) * (0.05 + depth * 0.08)
    if (at) {
      const dx = x - at.x
      const dy = y - at.y
      const dist = Math.hypot(dx, dy) || 1
      vx += (dx / dist) * 0.8
      vy += (dy / dist) * 0.8
    }

    this.notes.push({
      text,
      historyX,
      historyY,
      historyHead: 0,
      historySize: 1,
      x,
      y,
      vx,
      vy,
      depth,
      baseScale,
      wrapRadius,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.3 + Math.random() * 0.4,
      color,
      waveIndex: resolvedWaveIndex,
      yOffset: (Math.random() - 0.5) * WAVE_STICK_OFFSET,
    })
  }

  private updateBass(dt: number) {
    this.elapsed += dt
    const target = 0.5 + 0.5 * Math.sin(this.elapsed * BEAT_RADIANS_PER_SEC)
    this.bassLevel += (target - this.bassLevel) * Math.min(1, 0.08 * (dt * 60))
  }

  private updateBurst(dt: number) {
    const frameScale = dt * 60
    if (this.burstLevel > 0) {
      this.burstLevel = Math.max(0, this.burstLevel - BURST_DECAY_PER_SEC * dt)
    }

    const target = this.burstLevel
    const smoothRate = target > this.burstVisual ? BURST_ATTACK_SMOOTH : BURST_RELEASE_SMOOTH
    this.burstVisual += (target - this.burstVisual) * Math.min(1, smoothRate * frameScale)
    if (this.burstVisual < 0.001 && target === 0) {
      this.burstVisual = 0
    }
  }

  private beatScale(): number {
    return 1 + BEAT_SCALE_AMOUNT * this.bassLevel
  }

  private onTick(dt: number) {
    if (this.destroyed || this.reducedMotion) return
    try {
      this.updateBass(dt)
      this.updateBurst(dt)
      this.updateStars(dt)
      this.updateWaves()
      this.updateNotes(dt)
    } catch {
      /* Pixi graphics torn down mid-frame (refresh / strict mode) */
    }
  }

  private updateStars(dt: number) {
    if (this.destroyed) return
    for (const star of this.stars) {
      if (star.g.destroyed) continue
      star.x += star.vx * dt * 60
      star.y += star.vy * dt * 60
      if (star.x < -4) star.x = this.width + 4
      if (star.x > this.width + 4) star.x = -4
      if (star.y < -4) star.y = this.height + 4
      if (star.y > this.height + 4) star.y = -4
      star.g.x = star.x
      star.g.y = star.y
      star.g.alpha = star.alpha * (0.85 + this.bassLevel * 0.25)
    }
  }

  private updateWaves() {
    if (this.destroyed) return
    const bassBoost = 1 + this.bassLevel * 0.2
    const pitchMult = 1 + this.burstVisual * (WAVE_PITCH_MULT_MAX - 1)
    for (const wave of this.waves) {
      const g = wave.g
      if (g.destroyed) continue
      const frequency = wave.baseFrequency * pitchMult
      try {
        if (!safeGraphicsClear(g)) continue
        const baseY = this.height * wave.yRatio
        const amp = wave.amplitude * bassBoost
        const step = waveSampleStep(this.width)

        g.moveTo(0, baseY + Math.sin(wave.phase) * amp)
        for (let x = step; x <= this.width; x += step) {
          const y = baseY + Math.sin(x * frequency + wave.phase) * amp
          g.lineTo(x, y)
        }
        const endX = this.width
        const endY = baseY + Math.sin(endX * frequency + wave.phase) * amp
        g.lineTo(endX, endY)
        g.stroke({
          width: 1.5,
          color: wave.color,
          alpha: 0.22 + this.bassLevel * 0.12 + this.burstVisual * 0.08,
          cap: 'round',
          join: 'round',
        })

        for (let i = 0; i < WAVE_SPARKLE_COUNT; i++) {
          const x = (this.elapsed * 40 + i * (this.width / WAVE_SPARKLE_COUNT)) % this.width
          const y = baseY + Math.sin(x * frequency + wave.phase) * amp
          g.circle(x, y, 1.2).fill({
            color: wave.color,
            alpha: 0.35 + this.bassLevel * 0.2 + this.burstVisual * 0.12,
          })
        }

        wave.phase += wave.speed * (0.016 + this.burstVisual * 0.006)
      } catch {
        continue
      }
    }
  }

  private updateNotes(dt: number) {
    if (this.destroyed) return

    const beatScale = this.beatScale()
    const frameScale = dt * 60

    if (this.noteGlow && !this.destroyed) {
      const strength = 0.7 + this.bassLevel * 0.5
      if (Math.abs(strength - this.glowStrength) > 0.02) {
        this.noteGlow.outerStrength = strength
        this.glowStrength = strength
      }
    }

    const pointerActive = this.pointerActive
    const pointerPx = this.pointerPx
    const pointerPy = this.pointerPy
    const burstLevel = this.burstVisual
    const burstPx = this.burstPx
    const burstPy = this.burstPy

    if (!safeGraphicsClear(this.trailLayer)) return

    try {
      for (const note of this.notes) {
        if (this.destroyed || note.text.destroyed) continue
        const wobbleX = Math.sin(this.elapsed * note.wobbleSpeed + note.wobblePhase) * 0.06
        const wobbleY = Math.cos(this.elapsed * note.wobbleSpeed * 0.8 + note.wobblePhase) * 0.06

        const wave = this.waves[note.waveIndex % this.waves.length]
        if (wave) {
          const targetY = this.waveYAt(note.x, wave) + note.yOffset
          note.vy += (targetY - note.y) * WAVE_STICK_SPRING * frameScale
          note.vx -= WAVE_DRIFT_SPEED * note.depth * frameScale
        }

        let attractX = 0
        let attractY = 0
        if (pointerActive && burstLevel < 0.2) {
          const dx = pointerPx - note.x
          const dy = pointerPy - note.y
          const distSq = dx * dx + dy * dy
          if (distSq < POINTER_ATTRACTION_RADIUS_SQ && distSq > 4) {
            const dist = Math.sqrt(distSq)
            const falloff = 1 - dist / POINTER_ATTRACTION_RADIUS
            const pull = falloff * POINTER_ATTRACTION_STRENGTH * note.depth * frameScale
            attractX = (dx / dist) * pull
            attractY = (dy / dist) * pull
          }
        }

        let repelX = 0
        let repelY = 0
        if (burstLevel > 0.001) {
          const dx = note.x - burstPx
          const dy = note.y - burstPy
          const distSq = dx * dx + dy * dy
          if (distSq < CLICK_REPULSE_RADIUS_SQ && distSq > 4) {
            const dist = Math.sqrt(distSq)
            const falloff = (1 - dist / CLICK_REPULSE_RADIUS) * burstLevel
            const push = falloff * CLICK_SUSTAINED_REPULSE * note.depth * frameScale
            repelX = (dx / dist) * push
            repelY = (dy / dist) * push
          }
        }

        note.x += (note.vx + wobbleX) * note.depth * frameScale + attractX + repelX
        note.y += (note.vy + wobbleY) * note.depth * frameScale + attractY + repelY

        const drag = NOTE_VELOCITY_DRAG ** frameScale
        note.vx *= drag
        note.vy *= drag
        const speed = Math.hypot(note.vx, note.vy)
        if (speed > NOTE_MAX_SPEED) {
          const scale = NOTE_MAX_SPEED / speed
          note.vx *= scale
          note.vy *= scale
        }

        // Settle back to right → left flow after bursts / pointer nudges.
        if (burstLevel < 0.15 && note.vx > -0.03 * note.depth) {
          note.vx = -0.03 * note.depth
        }

        this.wrapNote(note)

        if (note.historySize < TRAIL_LENGTH) {
          note.historyX[note.historySize] = note.x
          note.historyY[note.historySize] = note.y
          note.historySize += 1
        } else {
          note.historyHead = (note.historyHead + 1) % TRAIL_LENGTH
          const tail = (note.historyHead + TRAIL_LENGTH - 1) % TRAIL_LENGTH
          note.historyX[tail] = note.x
          note.historyY[tail] = note.y
        }

        note.text.x = note.x
        note.text.y = note.y

        let mouseScale = 1
        if (pointerActive) {
          const dx = pointerPx - note.x
          const dy = pointerPy - note.y
          const distSq = dx * dx + dy * dy
          if (distSq < POINTER_PROXIMITY_RADIUS_SQ) {
            const proximity = 1 - Math.sqrt(distSq) / POINTER_PROXIMITY_RADIUS
            mouseScale = 1 + proximity * POINTER_SCALE_BOOST
          }
        }
        note.text.scale.set(note.baseScale * beatScale * mouseScale)

        if (note.historySize > 1 && !this.trailLayer.destroyed) {
          try {
            const start = note.historyHead
            this.trailLayer.moveTo(note.historyX[start]!, note.historyY[start]!)
            for (let i = 1; i < note.historySize; i++) {
              const idx = (start + i) % TRAIL_LENGTH
              this.trailLayer.lineTo(note.historyX[idx]!, note.historyY[idx]!)
            }
            this.trailLayer.stroke({
              width: 1.5 * note.depth,
              color: note.color,
              alpha: 0.08 + note.depth * 0.12,
              cap: 'round',
              join: 'round',
            })
          } catch {
            return
          }
        }
      }
    } catch {
      /* graphics torn down mid-frame */
    }
  }

  private renderStaticFrame() {
    this.updateBass(0)
    this.updateWaves()
    for (const note of this.notes) {
      note.text.x = note.x
      note.text.y = note.y
    }
  }

  resize(width: number, height: number, maxDpr = 2) {
    if (this.destroyed) return
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.pointerPx = this.pointerX * this.width
    this.pointerPy = this.pointerY * this.height
    this.app.renderer.resolution = Math.min(window.devicePixelRatio || 1, maxDpr)
    this.app.renderer.resize(this.width, this.height)
  }

  setPointer(x: number, y: number, active = true) {
    if (this.destroyed) return
    this.pointerX = Math.max(0, Math.min(1, x))
    this.pointerY = Math.max(0, Math.min(1, y))
    this.pointerActive = active
    this.pointerPx = this.pointerX * this.width
    this.pointerPy = this.pointerY * this.height
  }

  clearPointer() {
    this.pointerActive = false
  }

  triggerBurst(x: number, y: number) {
    if (this.destroyed || this.reducedMotion) return

    const nx = Math.max(0, Math.min(1, x))
    const ny = Math.max(0, Math.min(1, y))
    this.burstPx = nx * this.width
    this.burstPy = ny * this.height
    this.burstLevel = 1

    this.addNote({ x: this.burstPx, y: this.burstPy }, this.nearestWaveIndex(this.burstPx, this.burstPy))

    for (const note of this.notes) {
      const dx = note.x - this.burstPx
      const dy = note.y - this.burstPy
      const distSq = dx * dx + dy * dy
      if (distSq >= CLICK_REPULSE_RADIUS_SQ || distSq <= 4) continue

      const dist = Math.sqrt(distSq)
      const falloff = 1 - dist / CLICK_REPULSE_RADIUS
      const impulse = falloff * CLICK_REPULSE_IMPULSE * (0.6 + note.depth * 0.5)
      note.vx += (dx / dist) * impulse
      note.vy += (dy / dist) * impulse
    }
  }

  pause() {
    if (this.destroyed) return
    this.stopLoop()
  }

  resume() {
    if (this.destroyed || this.reducedMotion) return
    this.startLoop()
  }

  destroy() {
    if (this.destroyed) return
    this.haltRendering()

    try {
      const canvas = this.app.canvas
      canvas?.remove()
      if (canvas?.parentElement === this.container) {
        this.container.removeChild(canvas)
      }
    } catch {
      /* teardown race */
    }

    try {
      this.app.destroy(true, { children: true })
    } catch {
      /* React strict-mode / HMR teardown race */
    }
  }
}
