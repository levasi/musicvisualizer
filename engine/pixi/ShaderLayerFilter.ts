import { Filter, GlProgram } from 'pixi.js'
import { vertex } from 'pixi-filters/defaults'
import type { ShaderUniformDef } from '~/types/shaderPreset'
import { hexToRgb } from '~/utils/frequencyBands'

/**
 * Dynamically builds a PixiJS `Filter` from an admin-authored GLSL fragment shader.
 *
 * The shader must follow the same contract as the built-in filters (see
 * `ImageGlitchFilter`): `in vec2 vTextureCoord; out vec4 finalColor;` plus a `uniform float uTime;`
 * and one `uniform` declaration per entry in `uniformDefs` (matched by name).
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
    }
    for (const def of uniformDefs) {
      resourceUniforms[def.name] =
        def.uniformType === 'color'
          ? { value: hexToRgbFloat(typeof def.defaultValue === 'string' ? def.defaultValue : '#ffffff'), type: 'vec3<f32>' }
          : { value: typeof def.defaultValue === 'number' ? def.defaultValue : 0, type: 'f32' }
    }

    const glProgram = GlProgram.from({
      vertex,
      fragment: fragmentShader,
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

function hexToRgbFloat(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex)
  return [r / 255, g / 255, b / 255]
}

/** Starter template shown in a blank admin shader editor. */
export const SHADER_LAYER_STARTER_TEMPLATE = /* glsl */ `in vec2 vTextureCoord;
out vec4 finalColor;

uniform float uTime;
uniform vec3 uColor;
uniform float uSpeed;

void main() {
  vec2 uv = vTextureCoord - 0.5;
  float wave = sin(uv.x * 10.0 + uTime * uSpeed) * 0.5 + 0.5;
  finalColor = vec4(uColor * wave, 1.0);
}
`
