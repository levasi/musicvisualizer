import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ShaderPreset, ShaderPresetData } from '@/types/shaderPreset'

const DIR = join(process.cwd(), 'content', 'shader-presets')

function isShaderPresetData(value: unknown): value is ShaderPresetData {
  if (!value || typeof value !== 'object') return false
  const data = value as Partial<ShaderPresetData>
  return typeof data.fragmentShader === 'string' && Array.isArray(data.uniformDefs)
}

function parseBuiltinShaderPreset(raw: unknown): ShaderPreset | null {
  if (!raw || typeof raw !== 'object') return null
  const entry = raw as Partial<ShaderPreset>
  if (typeof entry.id !== 'string' || !entry.id.trim()) return null
  if (typeof entry.name !== 'string' || !entry.name.trim()) return null
  if (!isShaderPresetData(entry.data)) return null

  return {
    id: entry.id.trim(),
    name: entry.name.trim(),
    data: {
      fragmentShader: entry.data.fragmentShader,
      uniformDefs: entry.data.uniformDefs,
    },
    createdBy: typeof entry.createdBy === 'string' ? entry.createdBy : null,
    createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : '1970-01-01T00:00:00.000Z',
    updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : '1970-01-01T00:00:00.000Z',
  }
}

let cached: ShaderPreset[] | null = null

/** Built-in shader presets shipped in `content/shader-presets/*.json`. */
export function listBuiltinShaderPresets(): ShaderPreset[] {
  if (cached) return cached

  try {
    const files = readdirSync(DIR).filter((name) => name.endsWith('.json'))
    const presets: ShaderPreset[] = []
    for (const file of files) {
      try {
        const raw = JSON.parse(readFileSync(join(DIR, file), 'utf8'))
        const preset = parseBuiltinShaderPreset(raw)
        if (preset) presets.push(preset)
      } catch {
        // Skip invalid files; list still returns other builtins.
      }
    }
    presets.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
    cached = presets
    return presets
  } catch {
    cached = []
    return cached
  }
}

export function getBuiltinShaderPreset(id: string): ShaderPreset | null {
  return listBuiltinShaderPresets().find((preset) => preset.id === id) ?? null
}
