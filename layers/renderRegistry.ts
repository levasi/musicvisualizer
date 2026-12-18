import type { Container, FederatedPointerEvent } from 'pixi.js'
import type { LayerType } from '@/layers/shared/base'
import type {
  LayerRenderContext,
  LayerRenderer,
  LayerRendererFactory,
} from '@/layers/shared/contracts'
import { PixiWaveformRenderer } from '@/layers/waveform/Renderer'
import type { WaveformLayer } from '@/layers/waveform/model'
import { PixiSnowRenderer } from '@/layers/snow/Renderer'
import { SNOW_BRIGHTNESS_MOD_GAIN, type SnowLayer } from '@/layers/snow/model'
import { PixiDiscoLightsRenderer } from '@/layers/discoLights/Renderer'
import {
  DISCO_LIGHTS_BRIGHTNESS_MOD_GAIN,
  type DiscoLightsLayer,
} from '@/layers/discoLights/model'
import { PixiMistRenderer } from '@/layers/mist/Renderer'
import { MIST_THICKNESS_MOD_GAIN, type MistLayer } from '@/layers/mist/model'
import { createMist3DLayerRenderer } from '@/layers/mist3d/lazyRenderer'
import { createLights3DLayerRenderer } from '@/layers/lights3d/lazyRenderer'
import { PixiStarsRenderer } from '@/layers/stars/Renderer'
import type { StarsLayer } from '@/layers/stars/model'
import { PixiSpectrogramRenderer } from '@/layers/spectrogram/Renderer'
import type { SpectrogramLayer } from '@/layers/spectrogram/model'
import { PixiCassetteRenderer } from '@/layers/cassette/Renderer'
import type { CassetteLayer } from '@/layers/cassette/model'
import { PixiStereoTraceRenderer } from '@/layers/stereoTrace/Renderer'
import type { StereoTraceLayer } from '@/layers/stereoTrace/model'

function wrapPointerBridge(
  setHandler: (handler: ((event: FederatedPointerEvent) => void) | null) => void,
): LayerRenderer['setPointerDownHandler'] {
  return (handler) => setHandler(handler)
}

function createWaveformRenderer(root: Container): LayerRenderer {
  const impl = new PixiWaveformRenderer(root)
  return {
    update(ctx: LayerRenderContext) {
      const layer = ctx.layer as WaveformLayer
      impl.update(
        layer,
        { width: ctx.size.width, height: ctx.size.height },
        ctx.audio.frequencyData,
        ctx.elapsed,
        {
          offsetX: ctx.transform.offsetX,
          offsetY: ctx.transform.offsetY,
          scale: ctx.transform.scale,
          scaleX: ctx.transform.scaleX,
          scaleY: ctx.transform.scaleY,
          rotation: ctx.transform.rotation,
          opacity: ctx.transform.opacity,
          zIndex: ctx.transform.zIndex,
        },
        ctx.audio.sampleRate > 0 && ctx.audio.fftSize > 0
          ? { sampleRate: ctx.audio.sampleRate, fftSize: ctx.audio.fftSize }
          : null,
        ctx.audio.sensitivity,
      )
    },
    dispose: () => impl.dispose(),
    getContainer: () => impl.getContainer(),
    getBoundsRect: () => impl.getBoundsRect(),
    containsTarget: (node) => impl.containsTarget(node),
    setPointerDownHandler: wrapPointerBridge((h) => impl.setPointerDownHandler(h)),
  }
}

function createSnowRenderer(root: Container): LayerRenderer {
  const impl = new PixiSnowRenderer(root)
  return {
    update(ctx: LayerRenderContext) {
      const layer = ctx.layer as SnowLayer
      impl.update(
        layer,
        { width: ctx.size.width, height: ctx.size.height },
        ctx.elapsed,
        {
          offsetX: ctx.transform.offsetX,
          offsetY: ctx.transform.offsetY,
          scale: ctx.transform.scale,
          scaleX: ctx.transform.scaleX,
          scaleY: ctx.transform.scaleY,
          rotation: ctx.transform.rotation,
          opacity: ctx.transform.opacity,
          zIndex: ctx.transform.zIndex,
          density: layer.density,
          size: layer.size,
          speed: layer.speed,
          brightness:
            (layer.brightness ?? 1) + (ctx.transform.intensityAdd ?? 0) * SNOW_BRIGHTNESS_MOD_GAIN,
        },
      )
    },
    dispose: () => impl.dispose(),
    getContainer: () => impl.getContainer(),
    getBoundsRect: () => impl.getBoundsRect(),
    containsTarget: (node) => impl.containsTarget(node),
    setPointerDownHandler: wrapPointerBridge((h) => impl.setPointerDownHandler(h)),
  }
}

function createDiscoLightsRenderer(root: Container): LayerRenderer {
  const impl = new PixiDiscoLightsRenderer(root)
  return {
    update(ctx: LayerRenderContext) {
      const layer = ctx.layer as DiscoLightsLayer
      impl.update(
        layer,
        { width: ctx.size.width, height: ctx.size.height },
        ctx.elapsed,
        {
          offsetX: ctx.transform.offsetX,
          offsetY: ctx.transform.offsetY,
          scale: ctx.transform.scale,
          scaleX: ctx.transform.scaleX,
          scaleY: ctx.transform.scaleY,
          rotation: ctx.transform.rotation,
          opacity: ctx.transform.opacity,
          zIndex: ctx.transform.zIndex,
          brightness:
            (layer.brightness ?? 1)
            + (ctx.transform.intensityAdd ?? 0) * DISCO_LIGHTS_BRIGHTNESS_MOD_GAIN,
        },
        ctx.audio.analysis,
      )
    },
    dispose: () => impl.dispose(),
    getContainer: () => impl.getContainer(),
    getBoundsRect: () => impl.getBoundsRect(),
    containsTarget: (node) => impl.containsTarget(node),
    setPointerDownHandler: wrapPointerBridge((h) => impl.setPointerDownHandler(h)),
  }
}

function createMistRenderer(root: Container): LayerRenderer {
  const impl = new PixiMistRenderer(root)
  return {
    update(ctx: LayerRenderContext) {
      const layer = ctx.layer as MistLayer
      impl.update(
        layer,
        { width: ctx.size.width, height: ctx.size.height },
        ctx.elapsed,
        {
          offsetX: ctx.transform.offsetX,
          offsetY: ctx.transform.offsetY,
          scale: ctx.transform.scale,
          scaleX: ctx.transform.scaleX,
          scaleY: ctx.transform.scaleY,
          rotation: ctx.transform.rotation,
          opacity: ctx.transform.opacity,
          zIndex: ctx.transform.zIndex,
          thickness:
            (layer.thickness ?? 1) + (ctx.transform.intensityAdd ?? 0) * MIST_THICKNESS_MOD_GAIN,
        },
      )
    },
    dispose: () => impl.dispose(),
    getContainer: () => impl.getContainer(),
    getBoundsRect: () => impl.getBoundsRect(),
    containsTarget: (node) => impl.containsTarget(node),
    setPointerDownHandler: wrapPointerBridge((h) => impl.setPointerDownHandler(h)),
  }
}

function createSpectrogramRenderer(root: Container): LayerRenderer {
  const impl = new PixiSpectrogramRenderer(root)
  return {
    update(ctx: LayerRenderContext) {
      const layer = ctx.layer as SpectrogramLayer
      impl.update(
        layer,
        { width: ctx.size.width, height: ctx.size.height },
        ctx.audio.frequencyData,
        ctx.audio.sampleRate > 0 && ctx.audio.fftSize > 0
          ? { sampleRate: ctx.audio.sampleRate, fftSize: ctx.audio.fftSize }
          : null,
        // Song time drives the scroll, so it matches between preview and export.
        ctx.audio.analysis?.time ?? ctx.elapsed,
        {
          offsetX: ctx.transform.offsetX,
          offsetY: ctx.transform.offsetY,
          scale: ctx.transform.scale,
          scaleX: ctx.transform.scaleX,
          scaleY: ctx.transform.scaleY,
          rotation: ctx.transform.rotation,
          opacity: ctx.transform.opacity,
          zIndex: ctx.transform.zIndex,
        },
      )
    },
    dispose: () => impl.dispose(),
    getContainer: () => impl.getContainer(),
    getBoundsRect: () => impl.getBoundsRect(),
    containsTarget: (node) => impl.containsTarget(node),
    setPointerDownHandler: wrapPointerBridge((h) => impl.setPointerDownHandler(h)),
    setInvalidateHandler: (handler) => impl.setInvalidateHandler(handler),
    whenReady: () => impl.ready,
  }
}

function createStarsRenderer(root: Container): LayerRenderer {
  const impl = new PixiStarsRenderer(root)
  return {
    update(ctx: LayerRenderContext) {
      const layer = ctx.layer as StarsLayer
      impl.update(
        layer,
        { width: ctx.size.width, height: ctx.size.height },
        ctx.elapsed,
        {
          offsetX: ctx.transform.offsetX,
          offsetY: ctx.transform.offsetY,
          scale: ctx.transform.scale,
          scaleX: ctx.transform.scaleX,
          scaleY: ctx.transform.scaleY,
          rotation: ctx.transform.rotation,
          opacity: ctx.transform.opacity,
          zIndex: ctx.transform.zIndex,
          density: layer.density,
          size: layer.size,
          speed: layer.speed,
          warp: layer.warp,
        },
        ctx.audio.analysis,
      )
    },
    dispose: () => impl.dispose(),
    getContainer: () => impl.getContainer(),
    getBoundsRect: () => impl.getBoundsRect(),
    containsTarget: (node) => impl.containsTarget(node),
    setPointerDownHandler: wrapPointerBridge((h) => impl.setPointerDownHandler(h)),
  }
}

function createCassetteRenderer(root: Container): LayerRenderer {
  const impl = new PixiCassetteRenderer(root)
  return {
    update(ctx: LayerRenderContext) {
      const layer = ctx.layer as CassetteLayer
      const settings = ctx.settings as {
        selectedLayerId?: string | null
        selectedLayerIds?: string[] | null
      } | null
      const selectedIds = settings?.selectedLayerIds?.length
        ? settings.selectedLayerIds
        : settings?.selectedLayerId
          ? [settings.selectedLayerId]
          : []
      impl.update(
        layer,
        { width: ctx.size.width, height: ctx.size.height },
        ctx.elapsed,
        {
          offsetX: ctx.transform.offsetX,
          offsetY: ctx.transform.offsetY,
          scale: ctx.transform.scale,
          scaleX: ctx.transform.scaleX,
          scaleY: ctx.transform.scaleY,
          rotation: ctx.transform.rotation,
          opacity: ctx.transform.opacity,
          zIndex: ctx.transform.zIndex,
        },
        ctx.audio.analysis,
        { selected: selectedIds.includes(layer.id) },
      )
    },
    dispose: () => impl.dispose(),
    getContainer: () => impl.getContainer(),
    getBoundsRect: () => impl.getBoundsRect(),
    containsTarget: (node) => impl.containsTarget(node),
    setPointerDownHandler: wrapPointerBridge((h) => impl.setPointerDownHandler(h)),
    setLabelTransformHandler: (handler) => {
      impl.setLabelTransformHandler(handler)
    },
    setInvalidateHandler: (handler) => {
      impl.setInvalidateHandler(handler)
    },
  }
}

function createStereoTraceRenderer(root: Container): LayerRenderer {
  const impl = new PixiStereoTraceRenderer(root)
  return {
    update(ctx: LayerRenderContext) {
      const layer = ctx.layer as StereoTraceLayer
      impl.update(
        layer,
        { width: ctx.size.width, height: ctx.size.height },
        ctx.audio.waveformDataL ?? ctx.audio.waveformData,
        ctx.audio.waveformDataR ?? ctx.audio.waveformDataL ?? ctx.audio.waveformData,
        ctx.elapsed,
        {
          offsetX: ctx.transform.offsetX,
          offsetY: ctx.transform.offsetY,
          scale: ctx.transform.scale,
          scaleX: ctx.transform.scaleX,
          scaleY: ctx.transform.scaleY,
          rotation: ctx.transform.rotation,
          opacity: ctx.transform.opacity,
          zIndex: ctx.transform.zIndex,
        },
      )
    },
    dispose: () => impl.dispose(),
    getContainer: () => impl.getContainer(),
    getBoundsRect: () => impl.getBoundsRect(),
    containsTarget: (node) => impl.containsTarget(node),
    setPointerDownHandler: wrapPointerBridge((h) => impl.setPointerDownHandler(h)),
  }
}

/** Custom (non-sprite) renderer factories. Compositor-only import. */
export const LAYER_RENDERER_FACTORIES: Partial<Record<LayerType, LayerRendererFactory>> = {
  waveform: createWaveformRenderer,
  snow: createSnowRenderer,
  discoLights: createDiscoLightsRenderer,
  mist: createMistRenderer,
  mist3d: createMist3DLayerRenderer,
  lights3d: createLights3DLayerRenderer,
  stars: createStarsRenderer,
  spectrogram: createSpectrogramRenderer,
  cassette: createCassetteRenderer,
  stereoTrace: createStereoTraceRenderer,
}

export function getLayerRendererFactory(
  type: LayerType,
): LayerRendererFactory | undefined {
  return LAYER_RENDERER_FACTORIES[type]
}
