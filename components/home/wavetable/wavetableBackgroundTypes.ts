export interface WavetableParams {
  amplitude: number
  frequency: number
  lineCount: number
  samplesPerLine: number
  scrollSpeed: number
  morphSpeed: number
  color: string
  noiseStrength: number
  cameraTilt: number
  cameraYaw: number
  cameraDistance: number
  opacity: number
  fieldWidth: number
  fieldDepth: number
  fieldPositionX: number
  fieldPositionY: number
  fieldPositionZ: number
  fieldRotationX: number
  fieldRotationY: number
  fieldRotationZ: number
  rippleIntensity: number
}

export const DEFAULT_WAVETABLE_PARAMS: WavetableParams = {
  amplitude: 0.8,
  frequency: 3.5,
  lineCount: 81,
  samplesPerLine: 240,
  scrollSpeed: 0.1,
  morphSpeed: 0.68,
  color: '#506c83',
  noiseStrength: 0,
  cameraTilt: 0.62,
  cameraYaw: 0.56,
  cameraDistance: 23.3,
  opacity: 1,
  fieldWidth: 15,
  fieldDepth: 16,
  fieldPositionX: 5.1,
  fieldPositionY: -0.8,
  fieldPositionZ: -5.7,
  fieldRotationX: 9,
  fieldRotationY: -18,
  fieldRotationZ: 10,
  rippleIntensity: 0.05,
}

export interface WavetableBackgroundHandle {
  setParams: (params: Partial<WavetableParams>) => void
  triggerRippleAtClient: (clientX: number, clientY: number) => boolean
}

export const WAVETABLE_PARAMS_STORAGE_KEY = 'musicvisualizer:wavetable-params'
export const HERO_BACKGROUND_STORAGE_KEY = 'musicvisualizer:hero-background-mode'

export type HeroBackgroundMode = 'spectrogram' | 'wavetable' | 'musical-notes'

export const DEFAULT_HERO_BACKGROUND_MODE: HeroBackgroundMode = 'spectrogram'

export const WAVETABLE_PARAM_KEYS = Object.keys(DEFAULT_WAVETABLE_PARAMS) as (keyof WavetableParams)[]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readNumber(
  source: Record<string, unknown>,
  key: keyof WavetableParams,
  fallback: number,
) {
  const value = source[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function readString(
  source: Record<string, unknown>,
  key: keyof WavetableParams,
  fallback: string,
) {
  const value = source[key]
  return typeof value === 'string' ? value : fallback
}

export function normalizeWavetableParams(source?: Partial<WavetableParams> | null): WavetableParams {
  const input = source ?? {}
  return {
    amplitude: readNumber(input, 'amplitude', DEFAULT_WAVETABLE_PARAMS.amplitude),
    frequency: readNumber(input, 'frequency', DEFAULT_WAVETABLE_PARAMS.frequency),
    lineCount: Math.round(readNumber(input, 'lineCount', DEFAULT_WAVETABLE_PARAMS.lineCount)),
    samplesPerLine: Math.round(
      readNumber(input, 'samplesPerLine', DEFAULT_WAVETABLE_PARAMS.samplesPerLine),
    ),
    scrollSpeed: readNumber(input, 'scrollSpeed', DEFAULT_WAVETABLE_PARAMS.scrollSpeed),
    morphSpeed: readNumber(input, 'morphSpeed', DEFAULT_WAVETABLE_PARAMS.morphSpeed),
    color: readString(input, 'color', DEFAULT_WAVETABLE_PARAMS.color),
    noiseStrength: readNumber(input, 'noiseStrength', DEFAULT_WAVETABLE_PARAMS.noiseStrength),
    cameraTilt: readNumber(input, 'cameraTilt', DEFAULT_WAVETABLE_PARAMS.cameraTilt),
    cameraYaw: readNumber(input, 'cameraYaw', DEFAULT_WAVETABLE_PARAMS.cameraYaw),
    cameraDistance: readNumber(input, 'cameraDistance', DEFAULT_WAVETABLE_PARAMS.cameraDistance),
    opacity: readNumber(input, 'opacity', DEFAULT_WAVETABLE_PARAMS.opacity),
    fieldWidth: readNumber(input, 'fieldWidth', DEFAULT_WAVETABLE_PARAMS.fieldWidth),
    fieldDepth: readNumber(input, 'fieldDepth', DEFAULT_WAVETABLE_PARAMS.fieldDepth),
    fieldPositionX: readNumber(input, 'fieldPositionX', DEFAULT_WAVETABLE_PARAMS.fieldPositionX),
    fieldPositionY: readNumber(input, 'fieldPositionY', DEFAULT_WAVETABLE_PARAMS.fieldPositionY),
    fieldPositionZ: readNumber(input, 'fieldPositionZ', DEFAULT_WAVETABLE_PARAMS.fieldPositionZ),
    fieldRotationX: readNumber(input, 'fieldRotationX', DEFAULT_WAVETABLE_PARAMS.fieldRotationX),
    fieldRotationY: readNumber(input, 'fieldRotationY', DEFAULT_WAVETABLE_PARAMS.fieldRotationY),
    fieldRotationZ: readNumber(input, 'fieldRotationZ', DEFAULT_WAVETABLE_PARAMS.fieldRotationZ),
    rippleIntensity: readNumber(input, 'rippleIntensity', DEFAULT_WAVETABLE_PARAMS.rippleIntensity),
  }
}

export function loadWavetableParams(): WavetableParams {
  if (typeof window === 'undefined') return DEFAULT_WAVETABLE_PARAMS

  try {
    const raw = window.localStorage.getItem(WAVETABLE_PARAMS_STORAGE_KEY)
    if (!raw) return DEFAULT_WAVETABLE_PARAMS
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return DEFAULT_WAVETABLE_PARAMS
    return normalizeWavetableParams(parsed as Partial<WavetableParams>)
  } catch {
    return DEFAULT_WAVETABLE_PARAMS
  }
}

export function saveWavetableParams(params: WavetableParams) {
  if (typeof window === 'undefined') return

  const payload = Object.fromEntries(
    WAVETABLE_PARAM_KEYS.map((key) => [key, params[key]]),
  )
  window.localStorage.setItem(WAVETABLE_PARAMS_STORAGE_KEY, JSON.stringify(payload))
}

export function loadHeroBackgroundMode(): HeroBackgroundMode {
  if (typeof window === 'undefined') return DEFAULT_HERO_BACKGROUND_MODE

  try {
    const raw = window.localStorage.getItem(HERO_BACKGROUND_STORAGE_KEY)
    if (raw === 'spectrogram') return 'spectrogram'
    if (raw === 'musical-notes') return 'musical-notes'
    if (raw === 'wavetable') return 'wavetable'
    return DEFAULT_HERO_BACKGROUND_MODE
  } catch {
    return DEFAULT_HERO_BACKGROUND_MODE
  }
}

export function saveHeroBackgroundMode(mode: HeroBackgroundMode) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(HERO_BACKGROUND_STORAGE_KEY, mode)
}

export function clearWavetableStoredSettings() {
  if (typeof window === 'undefined') return

  window.localStorage.removeItem(WAVETABLE_PARAMS_STORAGE_KEY)
  window.localStorage.removeItem(HERO_BACKGROUND_STORAGE_KEY)
}

const WAVETABLE_LEVA_FOLDER = 'Wavetable'
const FIELD_TRANSFORM_LEVA_FOLDER = 'Field Transform'
const HERO_BANNER_LEVA_FOLDER = 'Hero Banner'

const WAVETABLE_LEVA_KEYS: (keyof WavetableParams)[] = [
  'amplitude',
  'frequency',
  'lineCount',
  'samplesPerLine',
  'scrollSpeed',
  'morphSpeed',
  'noiseStrength',
  'rippleIntensity',
  'color',
  'opacity',
  'fieldWidth',
  'fieldDepth',
  'cameraTilt',
  'cameraYaw',
  'cameraDistance',
]

const FIELD_TRANSFORM_LEVA_KEYS: (keyof WavetableParams)[] = [
  'fieldPositionX',
  'fieldPositionY',
  'fieldPositionZ',
  'fieldRotationX',
  'fieldRotationY',
  'fieldRotationZ',
]

function levaControlPath(folder: string, key: string) {
  return `${folder}.${key}`
}

export function buildLevaStoreValues(
  params: WavetableParams,
  backgroundMode: HeroBackgroundMode = DEFAULT_HERO_BACKGROUND_MODE,
): Record<string, string | number> {
  const values: Record<string, string | number> = {
    [levaControlPath(HERO_BANNER_LEVA_FOLDER, 'background')]: backgroundMode,
  }

  for (const key of WAVETABLE_LEVA_KEYS) {
    values[levaControlPath(WAVETABLE_LEVA_FOLDER, key)] = params[key] as string | number
  }

  for (const key of FIELD_TRANSFORM_LEVA_KEYS) {
    values[levaControlPath(FIELD_TRANSFORM_LEVA_FOLDER, key)] = params[key] as number
  }

  return values
}

export function getDefaultWavetableSettings() {
  return {
    params: DEFAULT_WAVETABLE_PARAMS,
    backgroundMode: DEFAULT_HERO_BACKGROUND_MODE,
  }
}
