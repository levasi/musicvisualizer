import { randomUUID } from 'node:crypto'
import type { Object3DOptionDef, Object3DTemplate, Object3DTemplateData } from '@/types/object3dTemplate'
import {
  BUILTIN_DEFAULT_TEXT_TEMPLATE_ID,
  BUILTIN_RIPPLE_SURFACE_TEMPLATE_ID,
  createBuiltinDefaultTextTemplate,
  createBuiltinRippleSurfaceTemplate,
  defaultObject3DOptionValues,
  DEFAULT_OBJECT3D_SCENE_CODE,
} from '@/types/object3dTemplate'
import { RIPPLE_SURFACE_SCENE_CODE } from '@/utils/object3dRippleScene'
import { ApiError } from './api-error'
import { getDatabase } from './database'

function builtinTemplates(): Object3DTemplate[] {
  return [
    createBuiltinDefaultTextTemplate(),
    createBuiltinRippleSurfaceTemplate(RIPPLE_SURFACE_SCENE_CODE),
  ]
}

export interface Object3DTemplateRow {
  id: string
  name: string
  data: string
  created_by: string | null
  created_at: string
  updated_at: string
}

function rowToTemplate(row: Object3DTemplateRow): Object3DTemplate {
  return {
    id: row.id,
    name: row.name,
    data: JSON.parse(row.data) as Object3DTemplateData,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function normalizeOptionDefs(raw: unknown): Object3DOptionDef[] {
  if (!Array.isArray(raw)) return []
  const defs: Object3DOptionDef[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const item = entry as Partial<Object3DOptionDef>
    if (typeof item.name !== 'string' || !item.name.trim()) continue
    if (typeof item.label !== 'string' || !item.label.trim()) continue
    const optionType =
      item.optionType === 'float' ||
      item.optionType === 'color' ||
      item.optionType === 'boolean' ||
      item.optionType === 'string'
        ? item.optionType
        : null
    if (!optionType) continue
    if (
      typeof item.defaultValue !== 'number' &&
      typeof item.defaultValue !== 'string' &&
      typeof item.defaultValue !== 'boolean'
    ) {
      continue
    }
    defs.push({
      name: item.name.trim(),
      label: item.label.trim(),
      optionType,
      defaultValue: item.defaultValue,
      min: typeof item.min === 'number' ? item.min : undefined,
      max: typeof item.max === 'number' ? item.max : undefined,
      step: typeof item.step === 'number' ? item.step : undefined,
    })
  }
  return defs
}

export function parseObject3DTemplatePayload(raw: unknown): { name: string; data: Object3DTemplateData } {
  if (!raw || typeof raw !== 'object') {
    throw new ApiError(400, 'Invalid 3D template payload')
  }
  const body = raw as { name?: unknown; data?: unknown }
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  if (!name) throw new ApiError(400, '3D template name is required')

  const data = body.data as Partial<Object3DTemplateData> | undefined
  if (!data || (data.source !== 'text' && data.source !== 'model' && data.source !== 'code')) {
    throw new ApiError(400, '3D template requires a source of text, model, or code')
  }

  const optionDefs = normalizeOptionDefs(data.optionDefs)
  const defaultOptionValues =
    data.defaultOptionValues && typeof data.defaultOptionValues === 'object'
      ? { ...defaultObject3DOptionValues(optionDefs), ...data.defaultOptionValues }
      : defaultObject3DOptionValues(optionDefs)

  if (data.source === 'model' && typeof data.modelUrl === 'string' && !data.modelUrl.trim()) {
    throw new ApiError(400, 'Model templates require a modelUrl')
  }
  if (data.source === 'code' && typeof data.sceneCode === 'string' && !data.sceneCode.trim()) {
    throw new ApiError(400, 'Code templates require sceneCode')
  }

  const normalized: Object3DTemplateData = {
    source: data.source,
    previewText: typeof data.previewText === 'string' ? data.previewText : 'Your text',
    fontId: typeof data.fontId === 'string' ? data.fontId : 'helvetiker',
    fontWeight: data.fontWeight === 'bold' ? 'bold' : 'regular',
    extrudeDepth: typeof data.extrudeDepth === 'number' ? data.extrudeDepth : 25,
    bevelEnabled: data.bevelEnabled !== false,
    bevelSize: typeof data.bevelSize === 'number' ? data.bevelSize : 2.5,
    bevelSegments: typeof data.bevelSegments === 'number' ? data.bevelSegments : 3,
    curveSegments: typeof data.curveSegments === 'number' ? data.curveSegments : 8,
    shadingStyle:
      data.shadingStyle === 'flat' || data.shadingStyle === 'glossy' ? data.shadingStyle : 'soft',
    perspectiveStrength:
      typeof data.perspectiveStrength === 'number' ? data.perspectiveStrength : 0.35,
    fillFrame: data.fillFrame === true,
    modelUrl: typeof data.modelUrl === 'string' ? data.modelUrl : undefined,
    modelFileName: typeof data.modelFileName === 'string' ? data.modelFileName : undefined,
    sceneCode:
      typeof data.sceneCode === 'string' && data.sceneCode.trim()
        ? data.sceneCode
        : data.source === 'code'
          ? DEFAULT_OBJECT3D_SCENE_CODE
          : undefined,
    optionDefs,
    defaultOptionValues,
    defaultTransform:
      data.defaultTransform && typeof data.defaultTransform === 'object'
        ? data.defaultTransform
        : undefined,
  }

  if (data.source === 'model' && !normalized.modelUrl) {
    throw new ApiError(400, 'Model templates require a modelUrl')
  }

  return { name, data: normalized }
}

export function listObject3DTemplates(): Object3DTemplate[] {
  const rows = getDatabase()
    .prepare(
      'SELECT id, name, data, created_by, created_at, updated_at FROM object3d_templates ORDER BY name COLLATE NOCASE',
    )
    .all() as Object3DTemplateRow[]
  return [...builtinTemplates(), ...rows.map(rowToTemplate)]
}

export function getObject3DTemplate(id: string): Object3DTemplate | null {
  const builtin = builtinTemplates().find((template) => template.id === id)
  if (builtin) return builtin
  const row = getDatabase()
    .prepare(
      'SELECT id, name, data, created_by, created_at, updated_at FROM object3d_templates WHERE id = ?',
    )
    .get(id) as Object3DTemplateRow | undefined
  return row ? rowToTemplate(row) : null
}

export function assertUniqueObject3DTemplateName(name: string, excludeId?: string | null): void {
  const reserved = new Set(builtinTemplates().map((template) => template.name.trim().toLowerCase()))
  if (reserved.has(name.trim().toLowerCase())) {
    throw new ApiError(409, `A 3D template named "${name}" already exists. Choose a different name.`)
  }
  const row = excludeId
    ? (getDatabase()
        .prepare('SELECT id FROM object3d_templates WHERE name = ? COLLATE NOCASE AND id != ? LIMIT 1')
        .get(name, excludeId) as { id: string } | undefined)
    : (getDatabase()
        .prepare('SELECT id FROM object3d_templates WHERE name = ? COLLATE NOCASE LIMIT 1')
        .get(name) as { id: string } | undefined)

  if (row) {
    throw new ApiError(409, `A 3D template named "${name}" already exists. Choose a different name.`)
  }
}

export function createObject3DTemplate(
  name: string,
  data: Object3DTemplateData,
  createdBy: string,
): Object3DTemplate {
  assertUniqueObject3DTemplateName(name)
  const id = randomUUID()
  const now = new Date().toISOString()

  getDatabase()
    .prepare(
      `INSERT INTO object3d_templates (id, name, data, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(id, name, JSON.stringify(data), createdBy, now, now)

  const template = getObject3DTemplate(id)
  if (!template) throw new ApiError(500, 'Failed to save 3D template')
  return template
}

export function updateObject3DTemplate(
  id: string,
  name: string,
  data: Object3DTemplateData,
): Object3DTemplate {
  if (id === BUILTIN_DEFAULT_TEXT_TEMPLATE_ID || id === BUILTIN_RIPPLE_SURFACE_TEMPLATE_ID) {
    throw new ApiError(400, 'Built-in templates cannot be updated')
  }
  assertUniqueObject3DTemplateName(name, id)
  const now = new Date().toISOString()

  const result = getDatabase()
    .prepare('UPDATE object3d_templates SET name = ?, data = ?, updated_at = ? WHERE id = ?')
    .run(name, JSON.stringify(data), now, id)

  if (result.changes === 0) throw new ApiError(404, '3D template not found')

  const template = getObject3DTemplate(id)
  if (!template) throw new ApiError(500, 'Failed to update 3D template')
  return template
}

export function deleteObject3DTemplate(id: string): void {
  if (id === BUILTIN_DEFAULT_TEXT_TEMPLATE_ID || id === BUILTIN_RIPPLE_SURFACE_TEMPLATE_ID) {
    throw new ApiError(400, 'Built-in templates cannot be deleted')
  }
  const result = getDatabase().prepare('DELETE FROM object3d_templates WHERE id = ?').run(id)
  if (result.changes === 0) throw new ApiError(404, '3D template not found')
}
