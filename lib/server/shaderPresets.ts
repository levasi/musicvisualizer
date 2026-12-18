import { randomUUID } from 'node:crypto'
import type { ShaderPreset, ShaderPresetData } from '@/types/shaderPreset'
import { ApiError } from './api-error'
import { getBuiltinShaderPreset, listBuiltinShaderPresets } from './builtinShaderPresets'
import { execute, queryOne, queryRows } from './database'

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

export async function listShaderPresets(): Promise<ShaderPreset[]> {
  const builtins = listBuiltinShaderPresets()
  const builtinIds = new Set(builtins.map((preset) => preset.id))
  const rows = await queryRows<ShaderPresetRow>(
    'SELECT id, name, data, created_by, created_at, updated_at FROM shader_presets ORDER BY lower(name)',
  )
  const dbPresets = rows.map(rowToPreset).filter((preset) => !builtinIds.has(preset.id))
  return [...builtins, ...dbPresets].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  )
}

export async function getShaderPreset(id: string): Promise<ShaderPreset | null> {
  const builtin = getBuiltinShaderPreset(id)
  if (builtin) return builtin
  const row = await queryOne<ShaderPresetRow>(
    'SELECT id, name, data, created_by, created_at, updated_at FROM shader_presets WHERE id = $1',
    [id],
  )
  return row ? rowToPreset(row) : null
}

export async function assertUniqueShaderPresetName(name: string, excludeId?: string | null): Promise<void> {
  const normalized = name.trim().toLowerCase()
  const builtinCollision = listBuiltinShaderPresets().find(
    (preset) => preset.name.trim().toLowerCase() === normalized,
  )
  if (builtinCollision && builtinCollision.id !== excludeId) {
    throw new ApiError(409, `A shader preset named "${name}" already exists. Choose a different name.`)
  }

  const row = await queryOne<{ id: string }>(
    'SELECT id FROM shader_presets WHERE lower(name) = lower($1) AND id IS DISTINCT FROM $2 LIMIT 1',
    [name, excludeId ?? null],
  )

  if (row) {
    throw new ApiError(409, `A shader preset named "${name}" already exists. Choose a different name.`)
  }
}

export async function createShaderPreset(name: string, data: ShaderPresetData, createdBy: string): Promise<ShaderPreset> {
  await assertUniqueShaderPresetName(name)
  const id = randomUUID()
  const now = new Date().toISOString()

  const row = await queryOne<ShaderPresetRow>(
    `INSERT INTO shader_presets (id, name, data, created_by, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, data, created_by, created_at, updated_at`,
    [id, name, JSON.stringify(data), createdBy, now, now],
  )
  if (!row) throw new ApiError(500, 'Failed to save shader preset')
  return rowToPreset(row)
}

export async function updateShaderPreset(id: string, name: string, data: ShaderPresetData): Promise<ShaderPreset> {
  if (getBuiltinShaderPreset(id)) {
    throw new ApiError(403, 'Built-in shader presets cannot be edited here')
  }
  await assertUniqueShaderPresetName(name, id)
  const now = new Date().toISOString()

  const row = await queryOne<ShaderPresetRow>(
    `UPDATE shader_presets SET name = $1, data = $2, updated_at = $3 WHERE id = $4
     RETURNING id, name, data, created_by, created_at, updated_at`,
    [name, JSON.stringify(data), now, id],
  )
  if (!row) throw new ApiError(404, 'Shader preset not found')
  return rowToPreset(row)
}

export async function deleteShaderPreset(id: string): Promise<void> {
  if (getBuiltinShaderPreset(id)) {
    throw new ApiError(403, 'Built-in shader presets cannot be deleted')
  }
  const changed = await execute('DELETE FROM shader_presets WHERE id = $1', [id])
  if (changed === 0) throw new ApiError(404, 'Shader preset not found')
}
