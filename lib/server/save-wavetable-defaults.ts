import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  DEFAULT_HERO_BACKGROUND_MODE,
  WAVETABLE_PARAM_KEYS,
  type HeroBackgroundMode,
  type WavetableParams,
} from '@/components/home/wavetable/wavetableBackgroundTypes'
import {
  SPECTROGRAM_PARAM_KEYS,
  type SpectrogramParams,
} from '@/components/home/spectrogram/spectrogramBackgroundTypes'

const WAVETABLE_TYPES_FILE = join(process.cwd(), 'components/home/wavetable/wavetableBackgroundTypes.ts')
const SPECTROGRAM_TYPES_FILE = join(
  process.cwd(),
  'components/home/spectrogram/spectrogramBackgroundTypes.ts',
)

const INTEGER_PARAM_KEYS = new Set<keyof WavetableParams>([
  'lineCount',
  'samplesPerLine',
  'fieldRotationX',
  'fieldRotationY',
  'fieldRotationZ',
])

function formatParamValue(key: keyof WavetableParams, value: WavetableParams[keyof WavetableParams]) {
  if (key === 'color') {
    return `'${String(value)}'`
  }

  const numeric = Number(value)
  if (!Number.isFinite(numeric)) {
    throw new Error(`Invalid value for ${key}`)
  }

  if (INTEGER_PARAM_KEYS.has(key)) {
    return String(Math.round(numeric))
  }

  const rounded = Math.round(numeric * 1000) / 1000
  return rounded.toString()
}

function buildDefaultWavetableParamsBlock(params: WavetableParams) {
  const lines = WAVETABLE_PARAM_KEYS.map((key: keyof WavetableParams) => {
    return `  ${key}: ${formatParamValue(key, params[key])},`
  })

  return `export const DEFAULT_WAVETABLE_PARAMS: WavetableParams = {\n${lines.join('\n')}\n}`
}

export function saveWavetableDefaultsToSource(
  params: WavetableParams,
  backgroundMode: HeroBackgroundMode = DEFAULT_HERO_BACKGROUND_MODE,
) {
  let content = readFileSync(WAVETABLE_TYPES_FILE, 'utf8')

  const paramsBlock = buildDefaultWavetableParamsBlock(params)
  const paramsPattern = /export const DEFAULT_WAVETABLE_PARAMS: WavetableParams = \{[\s\S]*?\n\}/

  if (!paramsPattern.test(content)) {
    throw new Error('Could not find DEFAULT_WAVETABLE_PARAMS in wavetableBackgroundTypes.ts')
  }

  content = content.replace(paramsPattern, paramsBlock)

  const backgroundPattern =
    /export const DEFAULT_HERO_BACKGROUND_MODE: HeroBackgroundMode = '(?:spectrogram|wavetable|musical-notes)'/

  if (!backgroundPattern.test(content)) {
    throw new Error('Could not find DEFAULT_HERO_BACKGROUND_MODE in wavetableBackgroundTypes.ts')
  }

  content = content.replace(
    backgroundPattern,
    `export const DEFAULT_HERO_BACKGROUND_MODE: HeroBackgroundMode = '${backgroundMode}'`,
  )

  writeFileSync(WAVETABLE_TYPES_FILE, content, 'utf8')
}

export function saveSpectrogramDefaultsToSource(params: SpectrogramParams) {
  const content = readFileSync(SPECTROGRAM_TYPES_FILE, 'utf8')
  const pattern = /export const DEFAULT_SPECTROGRAM_PARAMS: SpectrogramParams = \{[\s\S]*?\n\}/

  if (!pattern.test(content)) {
    throw new Error('Could not find DEFAULT_SPECTROGRAM_PARAMS in spectrogramBackgroundTypes.ts')
  }

  const lines = SPECTROGRAM_PARAM_KEYS.map((key) => {
    const value = Number(params[key])
    if (!Number.isFinite(value)) throw new Error(`Invalid value for ${key}`)
    const rounded = key.startsWith('rotation') ? Math.round(value) : Math.round(value * 1000) / 1000
    return `  ${key}: ${rounded},`
  })
  const block = `export const DEFAULT_SPECTROGRAM_PARAMS: SpectrogramParams = {\n${lines.join('\n')}\n}`

  writeFileSync(SPECTROGRAM_TYPES_FILE, content.replace(pattern, block), 'utf8')
}
