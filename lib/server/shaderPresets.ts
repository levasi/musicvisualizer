import { randomUUID } from 'node:crypto'
import type { ShaderPreset, ShaderPresetData } from '@/types/shaderPreset'
import { ApiError } from './api-error'
import { getBuiltinShaderPreset, listBuiltinShaderPresets } from './builtinShaderPresets'
import { getDatabase } from './database'

export interface ShaderPresetRow {
  id: string
  name: string
  data: string
  created_by: string | null
  created_at: string
  updated_at: string
}

function rowToPreset(row: ShaderPresetRow): ShaderPreset {
  return {
    id: row.id,
    name: row.name,
    data: JSON.parse(row.data) as ShaderPresetData,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function parseShaderPresetPayload(raw: unknown): { name: string; data: ShaderPresetData } {
  if (!raw || typeof raw !== 'object') {
    throw new ApiError(400, 'Invalid shader preset payload')
  }
  const body = raw as { name?: unknown; data?: unknown }
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  if (!name) throw new ApiError(400, 'Shader preset name is required')

  const data = body.data as Partial<ShaderPresetData> | undefined
  if (!data || typeof data.fragmentShader !== 'string' || !data.fragmentShader.trim()) {
    throw new ApiError(400, 'Shader preset requires fragment shader source')
  }
  if (!Array.isArray(data.uniformDefs)) {
    throw new ApiError(400, 'Shader preset requires a uniformDefs array')
  }

  return {
    name,
    data: {
      fragmentShader: data.fragmentShader,
      uniformDefs: data.uniformDefs,
    },
  }
}

export function listShaderPresets(): ShaderPreset[] {
  const builtins = listBuiltinShaderPresets()
  const builtinIds = new Set(builtins.map((preset) => preset.id))
  const rows = getDatabase()
    .prepare('SELECT id, name, data, created_by, created_at, updated_at FROM shader_presets ORDER BY name COLLATE NOCASE')
    .all() as ShaderPresetRow[]
  const dbPresets = rows.map(rowToPreset).filter((preset) => !builtinIds.has(preset.id))
  return [...builtins, ...dbPresets].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  )
}

export function getShaderPreset(id: string): ShaderPreset | null {
  const builtin = getBuiltinShaderPreset(id)
  if (builtin) return builtin
  const row = getDatabase()
    .prepare('SELECT id, name, data, created_by, created_at, updated_at FROM shader_presets WHERE id = ?')
    .get(id) as ShaderPresetRow | undefined
  return row ? rowToPreset(row) : null
}

export function assertUniqueShaderPresetName(name: string, excludeId?: string | null): void {
  const normalized = name.trim().toLowerCase()
  const builtinCollision = listBuiltinShaderPresets().find(
    (preset) => preset.name.trim().toLowerCase() === normalized,
  )
  if (builtinCollision && builtinCollision.id !== excludeId) {
    throw new ApiError(409, `A shader preset named "${name}" already exists. Choose a different name.`)
  }

  const row = excludeId
    ? (getDatabase()
        .prepare('SELECT id FROM shader_presets WHERE name = ? COLLATE NOCASE AND id != ? LIMIT 1')
        .get(name, excludeId) as { id: string } | undefined)
    : (getDatabase()
        .prepare('SELECT id FROM shader_presets WHERE name = ? COLLATE NOCASE LIMIT 1')
        .get(name) as { id: string } | undefined)

  if (row) {
    throw new ApiError(409, `A shader preset named "${name}" already exists. Choose a different name.`)
  }
}

export function createShaderPreset(name: string, data: ShaderPresetData, createdBy: string): ShaderPreset {
  assertUniqueShaderPresetName(name)
  const id = randomUUID()
  const now = new Date().toISOString()

  getDatabase()
    .prepare(
      `INSERT INTO shader_presets (id, name, data, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(id, name, JSON.stringify(data), createdBy, now, now)

  const preset = getShaderPreset(id)
  if (!preset) throw new ApiError(500, 'Failed to save shader preset')
  return preset
}

export function updateShaderPreset(id: string, name: string, data: ShaderPresetData): ShaderPreset {
  if (getBuiltinShaderPreset(id)) {
    throw new ApiError(403, 'Built-in shader presets cannot be edited here')
  }
  assertUniqueShaderPresetName(name, id)
  const now = new Date().toISOString()

  const result = getDatabase()
    .prepare('UPDATE shader_presets SET name = ?, data = ?, updated_at = ? WHERE id = ?')
    .run(name, JSON.stringify(data), now, id)

  if (result.changes === 0) throw new ApiError(404, 'Shader preset not found')

  const preset = getShaderPreset(id)
  if (!preset) throw new ApiError(500, 'Failed to update shader preset')
  return preset
}

export function deleteShaderPreset(id: string): void {
  if (getBuiltinShaderPreset(id)) {
    throw new ApiError(403, 'Built-in shader presets cannot be deleted')
  }
  const result = getDatabase().prepare('DELETE FROM shader_presets WHERE id = ?').run(id)
  if (result.changes === 0) throw new ApiError(404, 'Shader preset not found')
}
