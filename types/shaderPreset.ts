export type ShaderUniformType = 'color' | 'float'

/** Describes one shader uniform exposed as an editable layer property. */
export interface ShaderUniformDef {
  /** GLSL uniform name, e.g. "uColor", "uSpeed". */
  name: string
  uniformType: ShaderUniformType
  label: string
  /** Hex string (`#rrggbb`) for `color`, plain number for `float`. */
  defaultValue: number | string
  min?: number
  max?: number
  step?: number
}

export interface ShaderPresetData {
  /** GLSL ES 3.0 fragment shader source. */
  fragmentShader: string
  uniformDefs: ShaderUniformDef[]
}

export interface ShaderPreset {
  id: string
  name: string
  data: ShaderPresetData
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export function defaultShaderUniformValues(uniformDefs: ShaderUniformDef[]): Record<string, number | string> {
  const values: Record<string, number | string> = {}
  for (const def of uniformDefs) {
    values[def.name] = def.defaultValue
  }
  return values
}
