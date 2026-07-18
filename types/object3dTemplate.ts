/** Kind of geometry/content a 3D template produces. */
export type Object3DSourceKind = 'text' | 'model' | 'code'

export type Object3DOptionType = 'float' | 'color' | 'boolean' | 'string'

/** One editable layer option exposed by a 3D template (shader-uniform style). */
export interface Object3DOptionDef {
  name: string
  optionType: Object3DOptionType
  label: string
  defaultValue: number | string | boolean
  min?: number
  max?: number
  step?: number
}

export interface Object3DTemplateTransformDefaults {
  offsetX: number
  offsetY: number
  scale: number
  rotationX: number
  rotationY: number
  rotationZ: number
  opacity: number
}

export interface Object3DTemplateData {
  source: Object3DSourceKind

  /** Sample / default text for `source: 'text'`. */
  previewText?: string
  fontId?: string
  fontWeight?: 'regular' | 'bold'
  extrudeDepth?: number
  bevelEnabled?: boolean
  bevelSize?: number
  bevelSegments?: number
  curveSegments?: number
  shadingStyle?: 'flat' | 'soft' | 'glossy'
  perspectiveStrength?: number

  /** Public URL of a glTF/GLB for `source: 'model'`. */
  modelUrl?: string
  modelFileName?: string

  /** Three.js snippet for `source: 'code'`. */
  sceneCode?: string

  /** When true, the layer fills the preview/editor viewport (full-bleed). */
  fillFrame?: boolean
  optionDefs: Object3DOptionDef[]
  defaultOptionValues: Record<string, number | string | boolean>
  defaultTransform?: Partial<Object3DTemplateTransformDefaults>
}

export interface Object3DTemplate {
  id: string
  name: string
  data: Object3DTemplateData
  createdBy: string | null
  createdAt: string
  updatedAt: string
  /** Built-in templates are not stored in SQLite and cannot be deleted. */
  builtin?: boolean
}

export const BUILTIN_DEFAULT_TEXT_TEMPLATE_ID = 'builtin:default-text'
export const BUILTIN_RIPPLE_SURFACE_TEMPLATE_ID = 'builtin:ripple-surface'

export const DEFAULT_OBJECT3D_OPTION_DEFS: Object3DOptionDef[] = [
  { name: 'color', optionType: 'color', label: 'Color', defaultValue: '#ffffff' },
  { name: 'emissiveColor', optionType: 'color', label: 'Emissive', defaultValue: '#000000' },
  {
    name: 'emissiveIntensity',
    optionType: 'float',
    label: 'Emissive intensity',
    defaultValue: 0,
    min: 0,
    max: 5,
    step: 0.05,
  },
]

export function defaultObject3DOptionValues(
  optionDefs: Object3DOptionDef[],
): Record<string, number | string | boolean> {
  const values: Record<string, number | string | boolean> = {}
  for (const def of optionDefs) {
    values[def.name] = def.defaultValue
  }
  return values
}

export const DEFAULT_OBJECT3D_SCENE_CODE = `// Build into \`root\` (required). Available: THREE, scene, camera, root, options, time, audio
// Do not create a renderer or call scene.add — use root.add(mesh).
const geo = new THREE.BoxGeometry(80, 80, 80)
const mat = new THREE.MeshStandardMaterial({
  color: new THREE.Color(String(options.color || '#66ccff')),
  metalness: 0.35,
  roughness: 0.4,
})
const mesh = new THREE.Mesh(geo, mat)
root.add(mesh)

// Optional per-frame update
root.userData.update = (t, a) => {
  mesh.rotation.x = t * 0.6
  mesh.rotation.y = t * 0.9
  const pulse = 1 + (a?.bass ?? 0) * 0.35
  mesh.scale.setScalar(pulse)
}
`

export function createBuiltinDefaultTextTemplate(): Object3DTemplate {
  const optionDefs = [...DEFAULT_OBJECT3D_OPTION_DEFS]
  const now = '1970-01-01T00:00:00.000Z'
  return {
    id: BUILTIN_DEFAULT_TEXT_TEMPLATE_ID,
    name: 'Default text',
    builtin: true,
    createdBy: null,
    createdAt: now,
    updatedAt: now,
    data: {
      source: 'text',
      previewText: 'Your text',
      fontId: 'helvetiker',
      fontWeight: 'regular',
      extrudeDepth: 25,
      bevelEnabled: true,
      bevelSize: 2.5,
      bevelSegments: 3,
      curveSegments: 8,
      shadingStyle: 'soft',
      perspectiveStrength: 0.35,
      optionDefs,
      defaultOptionValues: defaultObject3DOptionValues(optionDefs),
      defaultTransform: {
        offsetX: 0,
        offsetY: 0,
        scale: 1,
        rotationX: 0,
        rotationY: 25,
        rotationZ: 0,
        opacity: 1,
      },
    },
  }
}

export const RIPPLE_SURFACE_OPTION_DEFS: Object3DOptionDef[] = [
  {
    name: 'amplitude',
    optionType: 'float',
    label: 'Relief',
    defaultValue: 0.18,
    min: 0,
    max: 0.6,
    step: 0.01,
  },
  {
    name: 'frequency',
    optionType: 'float',
    label: 'Density',
    defaultValue: 24,
    min: 4,
    max: 48,
    step: 0.5,
  },
  { name: 'surface', optionType: 'color', label: 'Surface', defaultValue: '#d8dde0' },
  { name: 'edge', optionType: 'color', label: 'Edge', defaultValue: '#778087' },
  { name: 'ink', optionType: 'color', label: 'Ink', defaultValue: '#17191b' },
]

/** Built-in code template: ink-ripple displacement surface. */
export function createBuiltinRippleSurfaceTemplate(sceneCode: string): Object3DTemplate {
  const optionDefs = [...RIPPLE_SURFACE_OPTION_DEFS]
  const now = '1970-01-01T00:00:00.000Z'
  return {
    id: BUILTIN_RIPPLE_SURFACE_TEMPLATE_ID,
    name: 'Ink ripple',
    builtin: true,
    createdBy: null,
    createdAt: now,
    updatedAt: now,
    data: {
      source: 'code',
      sceneCode,
      perspectiveStrength: 0.12,
      fillFrame: true,
      optionDefs,
      defaultOptionValues: defaultObject3DOptionValues(optionDefs),
      defaultTransform: {
        offsetX: 0,
        offsetY: 0,
        scale: 1,
        rotationX: 0,
        rotationY: 0,
        rotationZ: 0,
        opacity: 1,
      },
    },
  }
}
