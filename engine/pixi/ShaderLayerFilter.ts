import { Filter, GlProgram } from 'pixi.js'
import { vertex } from 'pixi-filters/defaults'
import type { ShaderUniformDef } from '~/types/shaderPreset'
import type { AudioReactiveState } from '~/types/visualizer'
import { hexToRgb } from '~/utils/frequencyBands'

const MAIN_IMAGE_RE = /\bvoid\s+mainImage\s*\(/
const MAIN_RE = /\bvoid\s+main\s*\(/

/** Built-in float uniforms driven by the audio engine (0–1). Auto-declared if missing from authored GLSL. */
export const SHADER_AUDIO_UNIFORM_NAMES = [
  'uBass',
  'uMids',
  'uTreble',
  'uKick',
  'uSnare',
  'uHihat',
  'uEnergy',
  'uVolume',
  'uBeat',
  'uTransient',
  'uVocals',
  'uMood',
] as const

export type ShaderAudioUniformName = (typeof SHADER_AUDIO_UNIFORM_NAMES)[number]

/**
 * Built-in layer position uniforms (−1…1, same as shader layer Position X/Y).
 * Shaders can sample these to move the effect center inside the frame.
 */
export const SHADER_LAYER_OFFSET_UNIFORM_NAMES = ['uOffsetX', 'uOffsetY'] as const

export type ShaderLayerOffsetUniformName = (typeof SHADER_LAYER_OFFSET_UNIFORM_NAMES)[number]

/**
 * Dynamically builds a PixiJS `Filter` from an admin-authored GLSL fragment shader.
 *
 * The shader must follow the same contract as the built-in filters (see
 * `ImageGlitchFilter`): `in vec2 vTextureCoord; out vec4 finalColor;` plus a `uniform float uTime;`
 * and one `uniform` declaration per entry in `uniformDefs` (matched by name).
 *
 * Built-in audio uniforms (`uBass`, `uKick`, `uEnergy`, …) are injected automatically and updated
 * each frame from `AudioReactiveState` (real audio in the editor, silent synthetic audio in admin).
 *
 * Shadertoy-style sources that define `mainImage` (but not `main`) are auto-wrapped with
 * Pixi entry points and `iTime` / `iResolution` aliases.
 *
 * Always forced to GLSL ES 3.00 so Pixi does not apply its WebGL1 `#define in varying` shim,
 * which breaks Shadertoy's `mainImage(out vec4, in vec2)` parameter qualifiers.
 *
 * WebGL-only (no WGSL/`GpuProgram`) — the PixiJS app is forced to `preference: 'webgl'`
 * (see `PixiVisualEngine`) so this always renders correctly.
 */
export class ShaderLayerFilter extends Filter {
  private uniformDefs: ShaderUniformDef[]
  private uniformsBag: Record<string, number | number[]>

  constructor(fragmentShader: string, uniformDefs: ShaderUniformDef[]) {
    const resourceUniforms: Record<string, { value: number | number[]; type: string }> = {
      uTime: { value: 0, type: 'f32' },
      ...audioUniformResourceDefaults(),
      uOffsetX: { value: 0, type: 'f32' },
      uOffsetY: { value: 0, type: 'f32' },
    }
    for (const def of uniformDefs) {
      // Author uniforms win over built-in audio names if they collide.
      resourceUniforms[def.name] =
        def.uniformType === 'color'
          ? { value: hexToRgbFloat(typeof def.defaultValue === 'string' ? def.defaultValue : '#ffffff'), type: 'vec3<f32>' }
          : { value: typeof def.defaultValue === 'number' ? def.defaultValue : 0, type: 'f32' }
    }

    const prepared = prepareShaderLayerFragment(fragmentShader, uniformDefs)
    const compileError = validateFragmentShader(prepared)
    if (compileError) {
      throw new Error(compileError)
    }

    const glProgram = GlProgram.from({
      vertex,
      fragment: prepared,
      name: 'shader-layer-filter',
    })

    super({
      glProgram,
      resources: {
        shaderLayerUniforms: resourceUniforms,
      },
    })

    this.uniformDefs = uniformDefs
    this.uniformsBag = this.resources.shaderLayerUniforms.uniforms as Record<string, number | number[]>
  }

  set time(value: number) {
    this.uniformsBag.uTime = value
  }

  /** Push the latest audio-reactive values into built-in uniforms (0–1, scaled by `mix`). */
  setAudio(audio: AudioReactiveState, mix = 1): void {
    const m = Number.isFinite(mix) ? mix : 1
    const authorOwned = new Set(this.uniformDefs.map((def) => def.name))
    const set = (name: ShaderAudioUniformName, value: number) => {
      if (authorOwned.has(name)) return
      this.uniformsBag[name] = value
    }
    set('uBass', audio.bass * m)
    set('uMids', audio.mids * m)
    set('uTreble', audio.treble * m)
    set('uKick', audio.kick * m)
    set('uSnare', audio.snare * m)
    set('uHihat', audio.hihat * m)
    set('uEnergy', audio.energy * m)
    set('uVolume', audio.volume * m)
    set('uBeat', audio.beat * m)
    set('uTransient', audio.transient * m)
    set('uVocals', audio.vocals * m)
    set('uMood', audio.mood * m)
  }

  /** Push layer Position X/Y (−1…1) so shaders can move the effect inside the frame. */
  setLayerOffset(offsetX: number, offsetY: number): void {
    const authorOwned = new Set(this.uniformDefs.map((def) => def.name))
    if (!authorOwned.has('uOffsetX')) this.uniformsBag.uOffsetX = offsetX
    if (!authorOwned.has('uOffsetY')) this.uniformsBag.uOffsetY = offsetY
  }

  setUniformValue(name: string, value: number | string): void {
    const def = this.uniformDefs.find((d) => d.name === name)
    if (!def) return
    if (def.uniformType === 'color' && typeof value === 'string') {
      this.uniformsBag[name] = hexToRgbFloat(value)
    } else if (def.uniformType === 'float' && typeof value === 'number') {
      this.uniformsBag[name] = value
    }
  }
}

function audioUniformResourceDefaults(): Record<string, { value: number; type: string }> {
  const out: Record<string, { value: number; type: string }> = {}
  for (const name of SHADER_AUDIO_UNIFORM_NAMES) {
    out[name] = { value: 0, type: 'f32' }
  }
  return out
}

function hexToRgbFloat(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex)
  return [r / 255, g / 255, b / 255]
}

function stripVersionAndPrecision(source: string): string {
  return source
    .replace(/^\s*#version\s+[^\n]*\n?/, '')
    .replace(/^\s*precision\s+\w+\s+float\s*;\s*/m, '')
}

function uniformDeclarations(uniformDefs: ShaderUniformDef[]): string {
  return uniformDefs
    .map((def) =>
      def.uniformType === 'color' ? `uniform vec3 ${def.name};` : `uniform float ${def.name};`,
    )
    .join('\n')
}

function ensureAudioUniformDeclarations(source: string): string {
  const missing = SHADER_AUDIO_UNIFORM_NAMES.filter(
    (name) => !new RegExp(`\\buniform\\s+float\\s+${name}\\b`).test(source),
  )
  if (missing.length === 0) return source
  const decls = missing.map((name) => `uniform float ${name};`).join('\n')
  const versionMatch = source.match(/^(#version[^\n]*\n)((?:precision[^\n]*\n)?)/)
  if (versionMatch) {
    const prefix = versionMatch[1] + (versionMatch[2] ?? '')
    return `${prefix}${decls}\n${source.slice(prefix.length)}`
  }
  return `${decls}\n${source}`
}

function ensureLayerOffsetUniformDeclarations(source: string): string {
  const missing = SHADER_LAYER_OFFSET_UNIFORM_NAMES.filter(
    (name) => !new RegExp(`\\buniform\\s+float\\s+${name}\\b`).test(source),
  )
  if (missing.length === 0) return source
  const decls = missing.map((name) => `uniform float ${name};`).join('\n')
  const versionMatch = source.match(/^(#version[^\n]*\n)((?:precision[^\n]*\n)?)/)
  if (versionMatch) {
    const prefix = versionMatch[1] + (versionMatch[2] ?? '')
    return `${prefix}${decls}\n${source.slice(prefix.length)}`
  }
  return `${decls}\n${source}`
}

/**
 * Normalize authored GLSL for Pixi filter use: force ES 3.00, inject audio uniforms,
 * and wrap Shadertoy `mainImage`.
 */
export function prepareShaderLayerFragment(
  source: string,
  uniformDefs: ShaderUniformDef[] = [],
): string {
  const trimmed = source.trim()
  if (!trimmed) return trimmed

  const body = stripVersionAndPrecision(trimmed)
  const isShadertoy = MAIN_IMAGE_RE.test(body) && !MAIN_RE.test(body)

  let prepared: string
  if (isShadertoy) {
    const extras = uniformDeclarations(uniformDefs)
    prepared = `#version 300 es
precision highp float;

in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform float uTime;
uniform vec4 uInputSize;

${extras ? `${extras}\n` : ''}#define iTime uTime
#define iResolution vec3(uInputSize.xy, 1.0)
#define iChannel0 uTexture

${body}

void main() {
  // Shadertoy fragCoord origin is bottom-left; Pixi UVs are top-left.
  vec2 fragCoord = vec2(vTextureCoord.x, 1.0 - vTextureCoord.y) * iResolution.xy;
  mainImage(finalColor, fragCoord);
}
`
  } else {
    prepared = `#version 300 es
${body}
`
  }

  return ensureLayerOffsetUniformDeclarations(ensureAudioUniformDeclarations(prepared))
}

/** Compile-check a fragment shader in an offscreen WebGL2 context (browser only). */
export function validateFragmentShader(source: string): string | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { antialias: false })
  if (!gl) return 'WebGL2 is required to compile shader layers'

  let src = source.trim()
  if (!src.startsWith('#version')) {
    src = `#version 300 es\n${src}`
  }
  if (!/precision\s+\w+\s+float\s*;/.test(src)) {
    src = src.replace(/^(#version[^\n]*\n)/, '$1precision highp float;\n')
  }

  const shader = gl.createShader(gl.FRAGMENT_SHADER)
  if (!shader) return 'Failed to create WebGL fragment shader'

  gl.shaderSource(shader, src)
  gl.compileShader(shader)
  const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS)
  const log = gl.getShaderInfoLog(shader)?.trim() || null
  gl.deleteShader(shader)
  return ok ? null : log || 'Fragment shader failed to compile'
}

/** Starter template shown in a blank admin shader editor. */
export const SHADER_LAYER_STARTER_TEMPLATE = /* glsl */ `in vec2 vTextureCoord;
out vec4 finalColor;

uniform float uTime;
uniform vec3 uColor;
uniform float uSpeed;

// Built-in audio (0–1): uBass, uMids, uTreble, uKick, uSnare, uHihat,
// uEnergy, uVolume, uBeat, uTransient, uVocals, uMood
// Built-in position (−1…1): uOffsetX, uOffsetY (layer Position X/Y)

void main() {
  vec2 uv = vTextureCoord - 0.5;
  float pulse = uBass * 0.55 + uKick * 0.45;
  float wave = sin(uv.x * 10.0 + uTime * uSpeed) * 0.5 + 0.5;
  float amp = wave * (0.3 + pulse * 0.7);
  finalColor = vec4(uColor * amp, 1.0);
}
`
