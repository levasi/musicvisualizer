'use client'

import type { CircularBarsLayer } from '@/types/layers'
import { CIRCULAR_BARS_LAYER_DEFAULTS } from '@/types/layers'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { DoubleRangeWithTooltip } from '@/components/visualizer/DoubleRangeWithTooltip'
import { LayerParamWithAnimation } from '@/components/visualizer/LayerParamWithAnimation'
import {
  LayerOptionsSeparator,
  layerOptionsDivideStackClassName,
  layerOptionsSectionClassName,
  layerParamGroupClassName,
} from '@/components/visualizer/layerOptionsLayout'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { CircularSpectrumStyle } from '@/types/visualizer'
import {
  clampSpectrumBandPass,
  formatSpectrumHz,
  hzFromLogT,
  logTFromHz,
} from '@/utils/frequencySpectrum'
import { cn } from '@/lib/utils'
import { toColorInputValue } from '@/utils/colorInput'

function LayerColorField({
  label,
  value,
  defaultValue,
  resetBtnClass,
  onChange,
}: {
  label: string
  value: string
  defaultValue: string
  resetBtnClass: string
  onChange: (color: string) => void
}) {
  return (
    <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
      <span className="flex items-center justify-between gap-2 w-full">
        <span>{label}</span>
        <button
          type="button"
          className={resetBtnClass}
          title="Reset to default"
          disabled={value === defaultValue}
          onClick={(e) => {
            e.stopPropagation()
            onChange(defaultValue)
          }}
        >
          ↺
        </button>
      </span>
      <div className="flex items-center gap-2">
        <input
          type="color"
          className="h-9 rounded cursor-pointer bg-transparent border border-border p-0.5 w-12 shrink-0"
          value={toColorInputValue(value, defaultValue)}
          onChange={(e) => onChange(e.target.value)}
        />
        <Input
          type="text"
          className="flex-1 font-mono text-xs normal-case tracking-normal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  )
}

function formatScaleValue(value: number) {
  return value.toFixed(2)
}

function formatOffsetValue(value: number) {
  return value.toFixed(2)
}

function formatRotationValue(value: number) {
  return `${Math.round(value)}°`
}

function formatOpacityValue(value: number) {
  return `${Math.round(value * 100)}%`
}

interface CircularBarsLayerSettingsProps {
  layer: CircularBarsLayer
  baselineLayer?: CircularBarsLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<CircularBarsLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function CircularBarsLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  studio = false,
  onPatch,
  onPatchModulations,
}: CircularBarsLayerSettingsProps) {
  const defaults = CIRCULAR_BARS_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: CircularBarsLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault
  const divideStack = layerOptionsDivideStackClassName(studio)

  return (
    <div>
      <div className={layerOptionsSectionClassName}>
        <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Style</Label>
        <Select
          value={layer.style === 'concentric' ? 'glow' : layer.style}
          onValueChange={(value) => {
            onPatch({ style: value as Exclude<CircularSpectrumStyle, 'concentric'> })
          }}
        >
          <SelectTrigger className="h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="neumorphic">Neumorphic</SelectItem>
            <SelectItem value="glow">Glow</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'space-y-3')}>
        <LayerColorField
          label={layer.style === 'glow' ? 'Start color' : 'Bar color'}
          value={layer.primaryColor}
          defaultValue={resetValue((entry) => entry.primaryColor, defaults.primaryColor)}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(primaryColor) => onPatch({ primaryColor })}
        />
        {layer.style === 'glow' && (
          <LayerColorField
            label="End color"
            value={layer.secondaryColor}
            defaultValue={resetValue((entry) => entry.secondaryColor, defaults.secondaryColor)}
            resetBtnClass={layerFieldResetBtnClass}
            onChange={(secondaryColor) => onPatch({ secondaryColor })}
          />
        )}
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerParamGroupClassName, 'py-3')}>
        <span className="flex items-center justify-between gap-2 w-full text-[10px] uppercase tracking-wider text-muted-foreground">
          <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Frequency range
          </Label>
          <button
            type="button"
            className={layerFieldResetBtnClass}
            title="Reset to default"
            disabled={
              layer.highPassHz === resetValue((entry) => entry.highPassHz, defaults.highPassHz)
              && layer.lowPassHz === resetValue((entry) => entry.lowPassHz, defaults.lowPassHz)
            }
            onClick={(e) => {
              e.stopPropagation()
              onPatch(
                clampSpectrumBandPass(
                  resetValue((entry) => entry.highPassHz, defaults.highPassHz),
                  resetValue((entry) => entry.lowPassHz, defaults.lowPassHz),
                ),
              )
            }}
          >
            ↺
          </button>
        </span>
        <DoubleRangeWithTooltip
          values={[logTFromHz(layer.highPassHz), logTFromHz(layer.lowPassHz)]}
          min={0}
          max={1}
          step={0.002}
          startLabel="High pass"
          endLabel="Low pass"
          format={(t) => formatSpectrumHz(hzFromLogT(t))}
          onChange={([lowT, highT]) => {
            onPatch(clampSpectrumBandPass(hzFromLogT(lowT), hzFromLogT(highT)))
          }}
        />
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'space-y-3')}>
        {(
          [
            ['innerRadius', 'Inner radius', 0.1, 0.8, 0.01, (v: number) => v.toFixed(2)],
            ['maxBarLength', 'Bar length', 0.02, 0.3, 0.01, (v: number) => v.toFixed(2)],
            ['barCount', 'Bar count', 16, 128, 1, (v: number) => String(Math.round(v))],
            ['barWidth', 'Bar width', 0.5, 8, 0.1, (v: number) => v.toFixed(1)],
            ['rotationSpeed', 'Spin speed', -20, 20, 0.5, (v: number) => `${v.toFixed(1)}°/s`],
          ] as const
        ).map(([key, label, min, max, step, format]) => (
          <div key={key} className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
            <span className="flex items-center justify-between gap-2 w-full">
              <span>{label}</span>
              <button
                type="button"
                className={layerFieldResetBtnClass}
                title="Reset to default"
                disabled={layer[key] === resetValue((entry) => entry[key], defaults[key])}
                onClick={(e) => {
                  e.stopPropagation()
                  onPatch({ [key]: resetValue((entry) => entry[key], defaults[key]) })
                }}
              >
                ↺
              </button>
            </span>
            <RangeWithTooltip
              value={layer[key]}
              min={min}
              max={max}
              step={step}
              format={format}
              onChange={(value) => onPatch({ [key]: value })}
            />
          </div>
        ))}

        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span className="flex items-center justify-between gap-2 w-full">
            <span>Bar rings</span>
            <button
              type="button"
              className={layerFieldResetBtnClass}
              title="Reset to default"
              disabled={layer.ringCount === resetValue((entry) => entry.ringCount, defaults.ringCount)}
              onClick={(e) => {
                e.stopPropagation()
                onPatch({ ringCount: resetValue((entry) => entry.ringCount, defaults.ringCount) })
              }}
            >
              ↺
            </button>
          </span>
          <RangeWithTooltip
            value={layer.ringCount}
            min={1}
            max={12}
            step={1}
            format={(v) => String(Math.round(v))}
            onChange={(value) => onPatch({ ringCount: Math.round(value) })}
          />
        </div>
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={divideStack}>
        <LayerParamWithAnimation
          label="Scale"
          layer={layer}
          layerType="circularBars"
          paramKey="scale"
          frequencyBands={frequencyBands}
          value={layer.scale}
          defaultValue={resetValue((entry) => entry.scale, defaults.scale)}
          min={0.25}
          max={2}
          step={0.05}
          format={formatScaleValue}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(scale) => onPatch({ scale })}
          onPatchModulations={onPatchModulations}
        />

        {(['offsetX', 'offsetY'] as const).map((paramKey) => (
          <LayerParamWithAnimation
            key={paramKey}
            label={paramKey === 'offsetX' ? 'Position X' : 'Position Y'}
            layer={layer}
            layerType="circularBars"
            paramKey={paramKey}
            frequencyBands={frequencyBands}
            value={layer[paramKey]}
            defaultValue={resetValue((entry) => entry[paramKey], defaults[paramKey])}
            min={-1}
            max={1}
            step={0.01}
            format={formatOffsetValue}
            resetBtnClass={layerFieldResetBtnClass}
            baselineLayer={baselineLayer}
            onValueChange={(value) => onPatch({ [paramKey]: value })}
            onPatchModulations={onPatchModulations}
          />
        ))}

        <LayerParamWithAnimation
          label="Rotation"
          layer={layer}
          layerType="circularBars"
          paramKey="rotation"
          frequencyBands={frequencyBands}
          value={layer.rotation}
          defaultValue={resetValue((entry) => entry.rotation, defaults.rotation)}
          min={0}
          max={360}
          step={1}
          format={formatRotationValue}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(rotation) => onPatch({ rotation })}
          onPatchModulations={onPatchModulations}
        />

        <LayerParamWithAnimation
          label="Opacity"
          layer={layer}
          layerType="circularBars"
          paramKey="opacity"
          frequencyBands={frequencyBands}
          value={layer.opacity}
          defaultValue={resetValue((entry) => entry.opacity, defaults.opacity)}
          min={0}
          max={1}
          step={0.01}
          format={formatOpacityValue}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(opacity) => onPatch({ opacity })}
          onPatchModulations={onPatchModulations}
        />
      </div>
    </div>
  )
}
