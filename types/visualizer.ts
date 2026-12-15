import type { VisualizerLayer } from '~/types/layers'
import type { SpectrumFrequencyBand } from '~/types/frequencySpectrum'

/** Legacy canvas presets (fallback) */
export type LegacyVisualizerPreset =
  | 'circular'
  | 'waveform'
  | 'bars'
  | 'particles'
  | 'album-pulse'

/** Cinematic WebGL shader presets */
export type CinematicPreset =
  | 'neon-pulse'
  | 'liquid-bass'
  | 'dark-energy'
  | 'hologram'
  | 'dreamwave'
  | 'trap-nation'
  | 'cyber-glitch'
  | 'cosmic-space'

export type VisualizerPreset = CinematicPreset | LegacyVisualizerPreset

export type AspectRatio = '16:9' | '9:16' | '1:1'

export type RenderMode = 'webgl' | 'canvas'

export type EmbedDisplayMode = 'full' | 'minimal' | 'transparent'

/** Frequency band analysis snapshot */
export interface FrequencyBands {
  volume: number
  bass: number
  mids: number
  treble: number
}

/** Enhanced per-frame audio reactivity */
export interface AudioReactiveState {
  volume: number
  bass: number
  mids: number
  treble: number
  kick: number
  /** True on the frame a kick onset was detected. */
  kickHit: boolean
  snare: number
  /** True on the frame a snare onset was detected. */
  snareHit: boolean
  hihat: number
  /** Mid-range / vocal-like energy (mapped, smoothed). */
  vocals: number
  /** Unified beat pulse (alias of beatPulse, Essentia-enhanced when enabled). */
  beat: number
  /** Overall musical energy / loudness envelope. */
  energy: number
  /** 0 = calm/tonal, 1 = energetic/noisy (mapped, smoothed). */
  mood: number
  rms: number
  beatPulse: number
  intensity: number
  transient: number
  envelopes: {
    bass: number
    mids: number
    treble: number
    master: number
  }
  time: number
  bpmEstimate: number
  barPhase: number
}

export interface AnalyserFrame {
  frequencyData: Uint8Array
  waveformData: Uint8Array
  bands: FrequencyBands
  reactive: AudioReactiveState
  time: number
}

/** Post-processing controls */
export interface PostFXSettings {
  bloom: number
  bloomThreshold: number
  chromaticAberration: number
  vignette: number
  filmGrain: number
  motionBlur: number
  trail: number
  godRays: number
}

/** Camera automation */
export interface CameraSettings {
  orbitSpeed: number
  zoomPulse: number
  bassShake: number
  parallax: number
  autoOrbit: boolean
}

/** Timeline automation */
export interface TimelineSettings {
  enabled: boolean
  sceneChangeBars: number
  intensityCurve: number
  transitionDuration: number
}

export interface VisualizerSettings {
  primaryColor: string
  secondaryColor: string
  backgroundColor: string
  backgroundImage: string | null
  artworkImage: string | null
  layers: VisualizerLayer[]
  selectedLayerId: string | null
  /** Multi-select set; last entry is the primary (inspector / transform handles). */
  selectedLayerIds: string[]
  sensitivity: number
  smoothing: number
  /**
   * Optional BPM override for beat/bar timing.
   * 0 = auto-detect from the audio (kick interval tracking).
   */
  projectBpm: number
  glowIntensity: number
  particleCount: number
  aspectRatio: AspectRatio
  /**
   * Per-aspect composition snapshots (offsets, scale, size). Live `layers` are
   * the source of truth for the current aspect; this map stores the rest.
   */
  aspectLayouts: AspectLayouts
  intensity: number
  renderMode: RenderMode
  postFX: PostFXSettings
  camera: CameraSettings
  timeline: TimelineSettings
  embedDisplayMode: EmbedDisplayMode
  quality: 'auto' | 'high' | 'medium' | 'low'
  /** Advanced MIR via Essentia.js (Web Worker). Falls back to Web Audio-only when off or unavailable. */
  essentiaEnabled: boolean
  /** How often Essentia runs analysis (Hz). Lower = less CPU. */
  essentiaAnalysisHz: number
  /** Kick drum detection only (higher = more kick hits; independent of other LEDs). */
  kickSensitivity: number
  /** Center frequency for kick detection band (35–500 Hz). */
  kickFrequencyHz: number
  /** Half-width of isolated kick band in Hz (detects center ± this value). */
  kickBandHalfWidthHz: number
  /** Snare drum detection only (higher = more snare hits; independent of other LEDs). */
  snareSensitivity: number
  /** Center frequency for snare detection band (80–6000 Hz). */
  snareFrequencyHz: number
  /** Half-width of isolated snare band in Hz (detects center ± this value). */
  snareBandHalfWidthHz: number
  /** Custom frequency bands on the spectrum graph. */
  frequencyBands: SpectrumFrequencyBand[]
  /** Optional circular FFT ring (Pixi layer compositor). */
  circularSpectrum: CircularSpectrumSettings
}

export type CircularSpectrumStyle = 'neumorphic' | 'glow' | 'concentric'

export interface CircularSpectrumSettings {
  enabled: boolean
  /** Stack order among layers (fractional values slot between integer layer indices). */
  zIndex: number
  /** Inner edge of bars as fraction of half the viewport min dimension (0–1). */
  innerRadius: number
  /** Max bar length as fraction of half the viewport min dimension (0–1). */
  maxBarLength: number
  barCount: number
  /** Concentric style — number of rings drawn. */
  ringCount: number
  barWidth: number
  /** Whole ring rotation speed in degrees per second. */
  rotationSpeed: number
  opacity: number
  style: CircularSpectrumStyle
  /** High-pass cutoff (Hz) — energy below this is ignored. */
  highPassHz: number
  /** Low-pass cutoff (Hz) — energy above this is ignored. */
  lowPassHz: number
  /** Override project primary for this spectrum instance. */
  primaryColor?: string
  /** Override project secondary for this spectrum instance. */
  secondaryColor?: string
}

/** Per-layer transform/size fields stored per aspect ratio. */
export interface LayerAspectLayout {
  offsetX: number
  offsetY: number
  scale: number
  scaleX?: number
  scaleY?: number
  rotation?: number
  /** Color / shape layer size as a fraction of the viewport. */
  width?: number
  height?: number
  /** Text / timer glyph size. */
  fontSize?: number
  /** Shape corner radius (px). */
  cornerRadius?: number
  /** Shape / text / timer stroke width. */
  strokeWidth?: number
  /** Color layer border radius (px). */
  borderRadius?: number
  /** Color layer border width (px). */
  borderWidth?: number
  /** Image / video horizontal flip. */
  flipH?: boolean
  /** Image / video vertical flip. */
  flipV?: boolean
  /** 3D layer Euler angles (degrees). */
  rotationX?: number
  rotationY?: number
  rotationZ?: number
}

/** Layout snapshot for one aspect ratio (shared media/settings stay on VisualizerSettings). */
export interface AspectLayoutSnapshot {
  layers: Record<string, LayerAspectLayout>
  circularSpectrum?: Pick<CircularSpectrumSettings, 'innerRadius' | 'maxBarLength'>
}

export type AspectLayouts = Partial<Record<AspectRatio, AspectLayoutSnapshot>>

export const DEFAULT_CIRCULAR_SPECTRUM: CircularSpectrumSettings = {
  enabled: false,
  zIndex: 0.5,
  innerRadius: 0.34,
  maxBarLength: 0.12,
  barCount: 72,
  ringCount: 52,
  barWidth: 2.5,
  rotationSpeed: 0,
  opacity: 0.9,
  style: 'glow',
  highPassHz: 20,
  lowPassHz: 16_000,
}

export const DEFAULT_POST_FX: PostFXSettings = {
  bloom: 0.85,
  bloomThreshold: 0.35,
  chromaticAberration: 0.35,
  vignette: 0.45,
  filmGrain: 0.12,
  motionBlur: 0.15,
  trail: 0.35,
  godRays: 0.25,
}

export const DEFAULT_CAMERA: CameraSettings = {
  orbitSpeed: 0.15,
  zoomPulse: 0.4,
  bassShake: 0.6,
  parallax: 0.35,
  autoOrbit: true,
}

export const DEFAULT_TIMELINE: TimelineSettings = {
  enabled: false,
  sceneChangeBars: 8,
  intensityCurve: 0.5,
  transitionDuration: 1.2,
}

export const DEFAULT_SETTINGS: VisualizerSettings = {
  primaryColor: '#ff2d95',
  secondaryColor: '#4d9fff',
  backgroundColor: '#ffffff',
  backgroundImage: null,
  artworkImage: null,
  layers: [],
  selectedLayerId: null,
  selectedLayerIds: [],
  sensitivity: 1.2,
  smoothing: 0.72,
  projectBpm: 0,
  glowIntensity: 0.75,
  particleCount: 2048,
  aspectRatio: '16:9',
  aspectLayouts: {},
  intensity: 1,
  renderMode: 'webgl',
  postFX: { ...DEFAULT_POST_FX },
  camera: { ...DEFAULT_CAMERA },
  timeline: { ...DEFAULT_TIMELINE },
  embedDisplayMode: 'full',
  quality: 'auto',
  essentiaEnabled: true,
  essentiaAnalysisHz: 10,
  kickSensitivity: 1,
  kickFrequencyHz: 60,
  kickBandHalfWidthHz: 25,
  snareSensitivity: 1,
  snareFrequencyHz: 220,
  snareBandHalfWidthHz: 100,
  frequencyBands: [],
  circularSpectrum: { ...DEFAULT_CIRCULAR_SPECTRUM },
}

export interface MusicVisualizerProps {
  audioUrl?: string | null
  preset?: VisualizerPreset
  settings?: Partial<VisualizerSettings>
  showControls?: boolean
  embedMode?: boolean
}

export type EmbedMessageType =
  | 'play'
  | 'pause'
  | 'restart'
  | 'changePreset'
  | 'updateSettings'
  | 'loadAudio'
  | 'loadImage'
  | 'setIntensity'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'timeupdate'
  | 'ended'

export interface EmbedInboundMessage {
  type: Exclude<EmbedMessageType, 'ready' | 'playing' | 'paused' | 'timeupdate' | 'ended'>
  payload?: Record<string, unknown>
}

export interface EmbedOutboundMessage {
  type: Extract<EmbedMessageType, 'ready' | 'playing' | 'paused' | 'timeupdate' | 'ended'>
  payload?: Record<string, unknown>
}

export interface PresetInfo {
  id: VisualizerPreset
  label: string
  description: string
  engine: 'webgl' | 'canvas'
  category: 'cinematic' | 'classic'
}

export const CINEMATIC_PRESET_LIST: PresetInfo[] = [
  { id: 'neon-pulse', label: 'Neon Pulse', description: 'Bloom + pink/blue glow, bass pulses', engine: 'webgl', category: 'cinematic' },
  { id: 'liquid-bass', label: 'Liquid Bass', description: 'Fluid distortion synced to kick', engine: 'webgl', category: 'cinematic' },
  { id: 'dark-energy', label: 'Dark Energy', description: 'Monochrome particles, aggressive flashes', engine: 'webgl', category: 'cinematic' },
  { id: 'hologram', label: 'Hologram', description: 'Scanlines + RGB split futuristic vibe', engine: 'webgl', category: 'cinematic' },
  { id: 'dreamwave', label: 'Dreamwave', description: 'Slow gradients, atmospheric trails', engine: 'webgl', category: 'cinematic' },
  { id: 'trap-nation', label: 'Trap Nation', description: 'Circular ring, particles, logo pulse', engine: 'webgl', category: 'cinematic' },
  { id: 'cyber-glitch', label: 'Cyber Glitch', description: 'Datamosh tears and frame jumps', engine: 'webgl', category: 'cinematic' },
  { id: 'cosmic-space', label: 'Cosmic Space', description: 'Nebula particles, starfield depth', engine: 'webgl', category: 'cinematic' },
]

export const LEGACY_PRESET_LIST: PresetInfo[] = [
  { id: 'circular', label: 'Circular Spectrum', description: 'Radial frequency bars', engine: 'canvas', category: 'classic' },
  { id: 'waveform', label: 'Waveform', description: 'Frequency spectrum ribbon', engine: 'canvas', category: 'classic' },
  { id: 'bars', label: 'Bar Spectrum', description: 'Classic vertical bars', engine: 'canvas', category: 'classic' },
  { id: 'particles', label: 'Particle Field', description: 'Reactive particle swarm', engine: 'canvas', category: 'classic' },
  { id: 'album-pulse', label: 'Album Pulse', description: 'Artwork pulse on beat', engine: 'canvas', category: 'classic' },
]

export const PRESET_LIST: PresetInfo[] = [...CINEMATIC_PRESET_LIST, ...LEGACY_PRESET_LIST]

export function isCinematicPreset(p: VisualizerPreset): p is CinematicPreset {
  return CINEMATIC_PRESET_LIST.some(item => item.id === p)
}

/** Global embed API surface */
export interface VisualizerAPI {
  play: () => Promise<void>
  pause: () => void
  restart: () => void
  setPreset: (preset: VisualizerPreset) => void
  setIntensity: (value: number) => void
  loadImage: (url: string, layerId?: string) => void
  loadAudio: (url: string) => Promise<void>
  updateSettings: (partial: Partial<VisualizerSettings>) => void
  loadSettings: (next: VisualizerSettings) => void
  toggleFullscreen: () => Promise<void>
  exportFullVideo: (options: import('@/types/export').VideoExportOptions) => Promise<void>
  /** Render one frame at `options.timeSec` at export resolution and save it as an image. */
  exportImage: (options: import('@/types/export').ImageExportOptions) => Promise<void>
  stopExport: () => Promise<void>
  getState: () => { preset: VisualizerPreset; settings: VisualizerSettings }
}

declare global {
  interface Window {
    visualizerAPI?: VisualizerAPI
  }
}

/** Export pipeline hooks (future) */
export interface ExportRecorder {
  startRecording: (options?: { format?: 'webm' | 'mp4'; fps?: number; transparent?: boolean }) => void
  stopRecording: () => Promise<Blob | null>
  captureFrame: () => Promise<Blob | null>
}
