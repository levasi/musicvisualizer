import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  DEFAULT_HERO_BACKGROUND_MODE,
  WAVETABLE_PARAM_KEYS,
  type HeroBackgroundMode,
  type WavetableParams,
} from '@/components/home/wavetableBackgroundTypes'

const WAVETABLE_TYPES_FILE = join(process.cwd(), 'components/home/wavetableBackgroundTypes.ts')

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
    /export const DEFAULT_HERO_BACKGROUND_MODE: HeroBackgroundMode = '(?:wavetable|musical-notes)'/

  if (!backgroundPattern.test(content)) {
    throw new Error('Could not find DEFAULT_HERO_BACKGROUND_MODE in wavetableBackgroundTypes.ts')
  }

  content = content.replace(
    backgroundPattern,
    `export const DEFAULT_HERO_BACKGROUND_MODE: HeroBackgroundMode = '${backgroundMode}'`,
  )

  writeFileSync(WAVETABLE_TYPES_FILE, content, 'utf8')
}
