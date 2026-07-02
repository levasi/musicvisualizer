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
const NOTE_COLOR = 0xf4f2f8
const WAVE_COLORS = [0xa78bfa, 0xe879f9, 0x60a5fa, 0xc084fc] as const

const STAR_COUNT = 70
const NOTE_COUNT = 28
const MAX_NOTE_COUNT = 52
const TRAIL_LENGTH = 5
const NOTE_EDGE_PAD = 16
const POINTER_PROXIMITY_RADIUS = 220
const POINTER_SCALE_BOOST = 0.07
const POINTER_ATTRACTION_RADIUS = 360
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
/** Soft push apart when notes overlap (px). */
const NOTE_SEPARATION_RADIUS = 52
const NOTE_SEPARATION_STRENGTH = 0.035

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const clamp01 = (value: number) => clamp(value, 0, 1)

function radialForce(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  radius: number,
  strength: number,
  minDistSq = 4,
): { fx: number; fy: number } {
  const dx = bx - ax
  const dy = by - ay
  const distSq = dx * dx + dy * dy
  const radiusSq = radius * radius
  if (distSq >= radiusSq || distSq <= minDistSq) return { fx: 0, fy: 0 }
  const dist = Math.sqrt(distSq)
  const mag = (1 - dist / radius) * strength
  return { fx: (dx / dist) * mag, fy: (dy / dist) * mag }
}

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
  color: number
  waveIndex: number
  yOffset: number
  clickSpawned: boolean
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
    this.safeRun(() => this.app.ticker.stop())
    this.safeRun(() => {
      this.noteContainer.filters = null
      this.noteGlow?.destroy()
    })
    this.noteGlow = null
    this.safeRun(() => {
      for (const child of [...this.app.stage.children]) {
        this.app.stage.removeChild(child)
        child.destroy({ children: true })
      }
    })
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

  private safeRun(fn: () => void) {
    try {
      fn()
    } catch {
      /* teardown race */
    }
  }

  private waveMotion() {
    return {
      bassBoost: 1 + this.bassLevel * 0.2,
      pitchMult: 1 + this.burstVisual * (WAVE_PITCH_MULT_MAX - 1),
    }
  }

  private noteRadius(text: Text): number {
    const bounds = text.getLocalBounds()
    return Math.max(bounds.width, bounds.height) * 0.55 + NOTE_EDGE_PAD
  }

  private spawnX(wrapRadius: number, slot?: number, total?: number): number {
    const minX = wrapRadius
    const maxX = this.width - wrapRadius
    const span = Math.max(0, maxX - minX)
    if (slot !== undefined && total !== undefined && total > 0) {
      if (total <= 1) return minX + span * 0.5
      const jitter = (span / total) * 0.12 * (Math.random() - 0.5)
      return clamp(minX + ((slot + 0.5) / total) * span + jitter, minX, maxX)
    }
    return minX + Math.random() * span
  }

  private resolveNotePosition(
    wrapRadius: number,
    at?: { x: number; y: number },
    preferredWaveIndex?: number,
    spawnSlot?: number,
    spawnSlotTotal?: number,
  ): { x: number; y: number; waveIndex: number } {
    if (at) {
      const x = clamp(at.x, wrapRadius, this.width - wrapRadius)
      const y = clamp(at.y, wrapRadius, this.height - wrapRadius)
      return { x, y, waveIndex: this.nearestWaveIndex(x, y) }
    }

    const waveIndex =
      preferredWaveIndex ??
      (this.waves.length > 0 ? Math.floor(Math.random() * this.waves.length) : 0)
    const wave = this.waves[waveIndex]
    const x = this.spawnX(wrapRadius, spawnSlot, spawnSlotTotal)
    const y = wave
      ? this.waveYAt(x, wave) + (Math.random() - 0.5) * WAVE_STICK_OFFSET
      : wrapRadius + Math.random() * Math.max(0, this.height - 2 * wrapRadius)
    return { x, y, waveIndex }
  }

  private waveYAt(x: number, wave: WaveLine): number {
    const { bassBoost, pitchMult } = this.waveMotion()
    const baseY = this.height * wave.yRatio
    const amp = wave.amplitude * bassBoost
    return baseY + Math.sin(x * wave.baseFrequency * pitchMult + wave.phase) * amp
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
    const waveCount = this.waves.length
    if (waveCount === 0) {
      for (let i = 0; i < count; i++) {
        this.addNote(undefined, undefined, i, count)
      }
      return
    }

    const basePerWave = Math.floor(count / waveCount)
    const remainder = count % waveCount
    for (let waveIndex = 0; waveIndex < waveCount; waveIndex++) {
      const notesOnWave = basePerWave + (waveIndex < remainder ? 1 : 0)
      for (let slot = 0; slot < notesOnWave; slot++) {
        this.addNote(undefined, waveIndex, slot, notesOnWave)
      }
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
      const dist = Math.abs(this.waveYAt(x, this.waves[i]!) - y)
      if (dist < nearestDist) {
        nearestDist = dist
        nearestWave = i
      }
    }
    return nearestWave
  }

  private addNote(
    at?: { x: number; y: number },
    preferredWaveIndex?: number,
    spawnSlot?: number,
    spawnSlotTotal?: number,
    clickSpawned = false,
  ) {
    if (this.notes.length >= MAX_NOTE_COUNT) {
      this.removeOldestNote()
    }

    const depth = 0.3 + Math.random() * 0.7
    const color = NOTE_COLOR
    const glyph = NOTE_GLYPHS[Math.floor(Math.random() * NOTE_GLYPHS.length)]!
    const baseScale = 1 + depth * 0.7

    const fontSize = 16 + depth * 8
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
    const { x, y, waveIndex: resolvedWaveIndex } = this.resolveNotePosition(
      wrapRadius,
      at,
      preferredWaveIndex,
      spawnSlot,
      spawnSlotTotal,
    )

    text.x = x
    text.y = y

    this.noteContainer.addChild(text)

    const historyX = new Array<number>(TRAIL_LENGTH)
    const historyY = new Array<number>(TRAIL_LENGTH)
    historyX[0] = x
    historyY[0] = y

    let vx = -(0.04 + Math.random() * (0.1 + depth * 0.12))
    let vy = clickSpawned ? 0 : (Math.random() - 0.5) * (0.05 + depth * 0.08)

    const yOffset = clickSpawned
      ? 0
      : spawnSlot !== undefined && spawnSlotTotal !== undefined && spawnSlotTotal > 1
        ? ((spawnSlot / (spawnSlotTotal - 1)) * 2 - 1) * WAVE_STICK_OFFSET
        : (Math.random() - 0.5) * WAVE_STICK_OFFSET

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
      yOffset,
      clickSpawned,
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
    const smoothRate =
      this.burstLevel > this.burstVisual ? BURST_ATTACK_SMOOTH : BURST_RELEASE_SMOOTH
    this.burstVisual += (this.burstLevel - this.burstVisual) * Math.min(1, smoothRate * frameScale)
    if (this.burstVisual < 0.001 && this.burstLevel === 0) this.burstVisual = 0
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
    const { bassBoost, pitchMult } = this.waveMotion()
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
          g.lineTo(x, baseY + Math.sin(x * frequency + wave.phase) * amp)
        }
        g.lineTo(this.width, baseY + Math.sin(this.width * frequency + wave.phase) * amp)
        g.stroke({
          width: 1.5,
          color: wave.color,
          alpha: 0.22 + this.bassLevel * 0.12 + this.burstVisual * 0.08,
          cap: 'round',
          join: 'round',
        })

        for (let i = 0; i < WAVE_SPARKLE_COUNT; i++) {
          const x = (this.elapsed * 40 + i * (this.width / WAVE_SPARKLE_COUNT)) % this.width
          g.circle(x, baseY + Math.sin(x * frequency + wave.phase) * amp, 1.2).fill({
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

    const beatScale = 1 + BEAT_SCALE_AMOUNT * this.bassLevel
    const frameScale = dt * 60

    if (this.noteGlow && !this.destroyed) {
      const strength = 0.7 + this.bassLevel * 0.5
      if (Math.abs(strength - this.glowStrength) > 0.02) {
        this.noteGlow.outerStrength = strength
        this.glowStrength = strength
      }
    }

    const { pointerActive, pointerPx, pointerPy, burstVisual: burstLevel, burstPx, burstPy } = this
    if (!safeGraphicsClear(this.trailLayer)) return

    try {
      for (const note of this.notes) {
        if (this.destroyed || note.text.destroyed) continue
        const wobbleX = Math.sin(this.elapsed * note.wobbleSpeed + note.wobblePhase) * 0.06
        const wobbleY = Math.cos(this.elapsed * note.wobbleSpeed * 0.8 + note.wobblePhase) * 0.06

        if (note.clickSpawned) {
          note.waveIndex = this.nearestWaveIndex(note.x, note.y)
        }

        const wave = this.waves[note.waveIndex % this.waves.length]
        if (wave) {
          const targetY = this.waveYAt(note.x, wave) + note.yOffset
          const waveSpring = note.clickSpawned ? WAVE_STICK_SPRING * 1.4 : WAVE_STICK_SPRING
          note.vy += (targetY - note.y) * waveSpring * frameScale
          note.vx -= WAVE_DRIFT_SPEED * note.depth * frameScale
          if (note.clickSpawned && Math.abs(targetY - note.y) < 4) {
            note.clickSpawned = false
          }
        }

        const attract =
          pointerActive && burstLevel < 0.2
            ? radialForce(
                note.x,
                note.y,
                pointerPx,
                pointerPy,
                POINTER_ATTRACTION_RADIUS,
                POINTER_ATTRACTION_STRENGTH * note.depth * frameScale,
              )
            : { fx: 0, fy: 0 }
        const repel =
          burstLevel > 0.001 && !note.clickSpawned
            ? radialForce(
                burstPx,
                burstPy,
                note.x,
                note.y,
                CLICK_REPULSE_RADIUS,
                CLICK_SUSTAINED_REPULSE * burstLevel * note.depth * frameScale,
              )
            : { fx: 0, fy: 0 }

        let sepX = 0
        let sepY = 0
        for (const other of this.notes) {
          if (other === note) continue
          const sep = radialForce(
            other.x,
            other.y,
            note.x,
            note.y,
            NOTE_SEPARATION_RADIUS,
            NOTE_SEPARATION_STRENGTH * note.depth * frameScale,
          )
          sepX += sep.fx
          sepY += sep.fy
        }

        note.x +=
          (note.vx + wobbleX) * note.depth * frameScale + attract.fx + repel.fx + sepX
        note.y +=
          (note.vy + wobbleY) * note.depth * frameScale + attract.fy + repel.fy + sepY

        const drag = NOTE_VELOCITY_DRAG ** frameScale
        note.vx *= drag
        note.vy *= drag
        const speed = Math.hypot(note.vx, note.vy)
        if (speed > NOTE_MAX_SPEED) {
          const scale = NOTE_MAX_SPEED / speed
          note.vx *= scale
          note.vy *= scale
        }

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
          const dist = Math.hypot(pointerPx - note.x, pointerPy - note.y)
          if (dist < POINTER_PROXIMITY_RADIUS) {
            mouseScale = 1 + (1 - dist / POINTER_PROXIMITY_RADIUS) * POINTER_SCALE_BOOST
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
    this.pointerX = clamp01(x)
    this.pointerY = clamp01(y)
    this.pointerActive = active
    this.pointerPx = this.pointerX * this.width
    this.pointerPy = this.pointerY * this.height
  }

  clearPointer() {
    this.pointerActive = false
  }

  triggerBurst(x: number, y: number) {
    if (this.destroyed || this.reducedMotion) return

    this.burstPx = clamp01(x) * this.width
    this.burstPy = clamp01(y) * this.height
    this.burstLevel = 1

    this.addNote({ x: this.burstPx, y: this.burstPy }, undefined, undefined, undefined, true)

    for (const note of this.notes) {
      if (note.clickSpawned) continue
      const impulse = radialForce(
        this.burstPx,
        this.burstPy,
        note.x,
        note.y,
        CLICK_REPULSE_RADIUS,
        CLICK_REPULSE_IMPULSE * (0.6 + note.depth * 0.5),
      )
      note.vx += impulse.fx
      note.vy += impulse.fy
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
    this.safeRun(() => {
      const canvas = this.app.canvas
      canvas?.remove()
      if (canvas?.parentElement === this.container) {
        this.container.removeChild(canvas)
      }
    })
    this.safeRun(() => this.app.destroy(true, { children: true }))
  }
}
