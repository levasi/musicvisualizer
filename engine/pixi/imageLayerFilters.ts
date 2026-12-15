import type { Filter, Sprite } from 'pixi.js'
import { OldFilmFilter } from 'pixi-filters/old-film'
import type { AudioReactiveState } from '~/types/visualizer'
import type { LayerParamModulations } from '~/types/layerParamModulation'
import { paramModulationDriver } from '~/layers/shared/layerParamModulation'
import { ImageGlitchFilter } from '~/engine/pixi/ImageGlitchFilter'
import {
  computeAudioReactiveGlitchAmount,
  mapGlitchShaderStrength,
} from '~/utils/imageLayerEffects'

export interface ImageLayerFilterBundle {
  grain: OldFilmFilter
  glitch: ImageGlitchFilter
  activeMask: number
}

type MediaFilterLayer = {
  filmGrain?: number
  glitch?: number
  paramModulations?: LayerParamModulations
}

const GRAIN_BIT = 1
const GLITCH_BIT = 2

function resolveGlitchAmount(
  layer: MediaFilterLayer,
  audio?: AudioReactiveState,
  projectIntensity = 1,
): number {
  // An explicit glitch animation already drives the value; skip the built-in audio reaction.
  const glitchMod = layer.paramModulations?.glitch
  const animated = glitchMod ? paramModulationDriver(glitchMod) !== 'off' : false
  if (audio && !animated) {
    return computeAudioReactiveGlitchAmount(layer.glitch ?? 0, audio, projectIntensity)
  }
  return Math.max(0, Math.min(0.01, layer.glitch ?? 0))
}

export function createImageLayerFilterBundle(): ImageLayerFilterBundle {
  const grain = new OldFilmFilter({
    sepia: 0,
    scratch: 0,
    vignetting: 0,
    vignettingAlpha: 0,
    vignettingBlur: 0,
    noise: 0,
    noiseSize: 1.2,
    seed: 1,
  })

  return {
    grain,
    glitch: new ImageGlitchFilter(),
    activeMask: 0,
  }
}

export function destroyImageLayerFilterBundle(bundle: ImageLayerFilterBundle | undefined) {
  if (!bundle) return
  bundle.grain.destroy()
  bundle.glitch.destroy()
}

/** Apply per-layer film grain + glitch filters to a sprite. */
export function syncImageLayerSpriteFilters(
  sprite: Sprite,
  layer: MediaFilterLayer,
  bundle: ImageLayerFilterBundle | undefined,
  time: number,
  audio?: AudioReactiveState,
  projectIntensity = 1,
) {
  if (!bundle) {
    sprite.filters = null
    return
  }

  const grainAmount = Math.max(0, Math.min(1, layer.filmGrain ?? 0))
  const glitchAmount = resolveGlitchAmount(layer, audio, projectIntensity)
  const grainOn = grainAmount > 0.001
  const glitchOn = glitchAmount > 0.001
  const nextMask = (grainOn ? GRAIN_BIT : 0) | (glitchOn ? GLITCH_BIT : 0)

  if (nextMask === 0) {
    if (bundle.activeMask !== 0) {
      sprite.filters = null
      bundle.activeMask = 0
    }
    return
  }

  if (grainOn) {
    bundle.grain.noise = grainAmount
    bundle.grain.noiseSize = 1 + grainAmount * 0.8
  }

  if (glitchOn) {
    bundle.glitch.glitch = mapGlitchShaderStrength(glitchAmount)
    bundle.glitch.time = time
  }

  if (nextMask !== bundle.activeMask) {
    const active: Filter[] = []
    if (grainOn) active.push(bundle.grain)
    if (glitchOn) active.push(bundle.glitch)
    sprite.filters = active
    bundle.activeMask = nextMask
    return
  }

  if (sprite.filters === null) {
    const active: Filter[] = []
    if (grainOn) active.push(bundle.grain)
    if (glitchOn) active.push(bundle.glitch)
    sprite.filters = active
  }
}
