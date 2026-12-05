'use client'

import type { ComponentType } from 'react'
import type { LayerType } from '@/layers/shared/base'
import { WaveformLayerSettings } from '@/layers/waveform/Settings'
import { StereoTraceLayerSettings } from '@/layers/stereoTrace/Settings'
import { SnowLayerSettings } from '@/layers/snow/Settings'
import { CircularBarsLayerSettings } from '@/layers/circularBars/Settings'
import { ColorLayerSettings } from '@/layers/color/Settings'
import { ShapeLayerSettings } from '@/layers/shape/Settings'
import { ImageLayerSettings } from '@/layers/image/Settings'
import { VideoLayerSettings } from '@/layers/video/Settings'
import { TextLayerSettings } from '@/layers/text/Settings'
import { TimerLayerSettings } from '@/layers/timer/Settings'

/**
 * Settings components keyed by layer type for registry-driven hosts.
 * Cast through unknown — each Settings component has a typed prop bag.
 * `object3d` / `shader` / `specific` / `text3d` keep bespoke hosts.
 */
export const LAYER_SETTINGS_COMPONENTS: Partial<
  Record<LayerType, ComponentType<Record<string, unknown>>>
> = {
  waveform: WaveformLayerSettings as unknown as ComponentType<Record<string, unknown>>,
  stereoTrace: StereoTraceLayerSettings as unknown as ComponentType<Record<string, unknown>>,
  snow: SnowLayerSettings as unknown as ComponentType<Record<string, unknown>>,
  circularBars: CircularBarsLayerSettings as unknown as ComponentType<Record<string, unknown>>,
  color: ColorLayerSettings as unknown as ComponentType<Record<string, unknown>>,
  shape: ShapeLayerSettings as unknown as ComponentType<Record<string, unknown>>,
  image: ImageLayerSettings as unknown as ComponentType<Record<string, unknown>>,
  video: VideoLayerSettings as unknown as ComponentType<Record<string, unknown>>,
  text: TextLayerSettings as unknown as ComponentType<Record<string, unknown>>,
  timer: TimerLayerSettings as unknown as ComponentType<Record<string, unknown>>,
}

export function getLayerSettingsComponent(type: LayerType) {
  return LAYER_SETTINGS_COMPONENTS[type]
}
