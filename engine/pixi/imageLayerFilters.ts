import { ColorMatrixFilter, type Filter, type Sprite } from 'pixi.js'
import { OldFilmFilter } from 'pixi-filters/old-film'
import type { AudioReactiveState } from '~/types/visualizer'
import type { LayerParamModulations } from '~/types/layerParamModulation'
import { paramModulationDriver } from '~/layers/shared/layerParamModulation'
import { ImageGlitchFilter } from '~/engine/pixi/ImageGlitchFilter'
import {
  computeAudioReactiveGlitchAmount,
  mapGlitchShaderStrength,
} from '~/utils/imageLayerEffects'
import {
  buildImageColorMatrix,
  isColorAdjustNeutral,
  type ImageColorAdjust,
} from '~/layers/image/colorAdjust'
import { CenteredZoomBlurFilter } from '~/engine/pixi/imageDistortionFilters'

export interface ImageLayerFilterBundle {
  /** Brightness / contrast / saturation / hue in one pass (runs first). */
  color: ColorMatrixFilter
  zoomBlur: CenteredZoomBlurFilter
  grain: OldFilmFilter
  glitch: ImageGlitchFilter
  /** The filters currently on the sprite, to skip reassigning an unchanged list. */
  active: Filter[]
  /** The adjust values `color` was last built for, to skip rebuilding an unchanged matrix. */
  colorKey: string
}

type MediaFilterLayer = {
  filmGrain?: number
  glitch?: number
  brightness?: number
  contrast?: number
  saturation?: number
  hue?: number
  zoomBlur?: number
  paramModulations?: LayerParamModulations
}

/** Below this, an effect amount counts as off. */
const EFFECT_EPSILON = 0.001

function resolveColorAdjust(layer: MediaFilterLayer): ImageColorAdjust {
  return {
    brightness: layer.brightness ?? 0,
    contrast: layer.contrast ?? 0,
    saturation: layer.saturation ?? 0,
    hue: layer.hue ?? 0,
  }
}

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
    color: new ColorMatrixFilter(),
    zoomBlur: new CenteredZoomBlurFilter(),
    grain,
    glitch: new ImageGlitchFilter(),
    active: [],
    colorKey: '',
  }
}

export function destroyImageLayerFilterBundle(bundle: ImageLayerFilterBundle | undefined) {
  if (!bundle) return
  bundle.color.destroy()
  bundle.zoomBlur.destroy()
  bundle.grain.destroy()
  bundle.glitch.destroy()
}

/**
 * Apply a layer's effects to its sprite. Only effects that are switched on get a filter pass,
 * in this order: colour → zoom blur → film grain → glitch (blur before grain, so the grain
 * stays crisp).
 */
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

  const active: Filter[] = []

  const colorAdjust = resolveColorAdjust(layer)
  if (!isColorAdjustNeutral(colorAdjust)) {
    const key = `${colorAdjust.brightness}|${colorAdjust.contrast}|${colorAdjust.saturation}|${colorAdjust.hue}`
    if (key !== bundle.colorKey) {
      bundle.color.matrix = buildImageColorMatrix(colorAdjust) as ColorMatrixFilter['matrix']
      bundle.colorKey = key
    }
    active.push(bundle.color)
  }

  const zoomBlur = Math.max(0, Math.min(1, layer.zoomBlur ?? 0))
  if (zoomBlur > EFFECT_EPSILON) {
    bundle.zoomBlur.amount = zoomBlur
    active.push(bundle.zoomBlur)
  }

  const grainAmount = Math.max(0, Math.min(1, layer.filmGrain ?? 0))
  if (grainAmount > EFFECT_EPSILON) {
    bundle.grain.noise = grainAmount
    bundle.grain.noiseSize = 1 + grainAmount * 0.8
    active.push(bundle.grain)
  }

  const glitchAmount = resolveGlitchAmount(layer, audio, projectIntensity)
  if (glitchAmount > EFFECT_EPSILON) {
    bundle.glitch.glitch = mapGlitchShaderStrength(glitchAmount)
    bundle.glitch.time = time
    active.push(bundle.glitch)
  }

  const unchanged =
    active.length === bundle.active.length && active.every((filter, i) => filter === bundle.active[i])
  // Also reassign if something else cleared the sprite's filters since the last sync.
  if (unchanged && active.length === (sprite.filters?.length ?? 0)) return
  bundle.active = active
  sprite.filters = active.length ? active : null
}
