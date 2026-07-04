import { Filter, GlProgram, GpuProgram } from 'pixi.js'
import { vertex, wgslVertex } from 'pixi-filters/defaults'
import {
  IMAGE_GLITCH_GL_FRAGMENT,
  IMAGE_GLITCH_WGSL_FRAGMENT,
} from '~/engine/shaders/imageGlitchShader'

/** Lightweight slice + RGB-split glitch — no displacement-map refresh per frame. */
export class ImageGlitchFilter extends Filter {
  uniforms: {
    uGlitch: number
    uTime: number
  }

  constructor() {
    const gpuProgram = GpuProgram.from({
      vertex: {
        source: wgslVertex,
        entryPoint: 'mainVertex',
      },
      fragment: {
        source: IMAGE_GLITCH_WGSL_FRAGMENT,
        entryPoint: 'mainFragment',
      },
    })

    const glProgram = GlProgram.from({
      vertex,
      fragment: IMAGE_GLITCH_GL_FRAGMENT,
      name: 'image-glitch-filter',
    })

    super({
      gpuProgram,
      glProgram,
      resources: {
        imageGlitchUniforms: {
          uGlitch: { value: 0, type: 'f32' },
          uTime: { value: 0, type: 'f32' },
        },
      },
    })

    this.uniforms = this.resources.imageGlitchUniforms.uniforms as {
      uGlitch: number
      uTime: number
    }
  }

  get glitch(): number {
    return this.uniforms.uGlitch
  }

  set glitch(value: number) {
    this.uniforms.uGlitch = value
  }

  get time(): number {
    return this.uniforms.uTime
  }

  set time(value: number) {
    this.uniforms.uTime = value
  }
}
