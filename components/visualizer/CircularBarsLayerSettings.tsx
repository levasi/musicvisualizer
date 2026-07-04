'use client'

import type { CircularBarsLayer } from '@/types/layers'
import { CIRCULAR_BARS_LAYER_DEFAULTS } from '@/types/layers'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { LayerParamModulationButton } from '@/components/visualizer/LayerParamModulationButton'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { CircularSpectrumStyle } from '@/types/visualizer'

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
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  onPatch: (partial: Partial<CircularBarsLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function CircularBarsLayerSettings({
  layer,
  frequencyBands,
  layerFieldResetBtnClass,
  onPatch,
  onPatchModulations,
}: CircularBarsLayerSettingsProps) {
  const defaults = CIRCULAR_BARS_LAYER_DEFAULTS

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Style</Label>
        <Select
          value={layer.style}
          onValueChange={(value) => {
            const style = value as CircularSpectrumStyle
            const patch: Partial<CircularBarsLayer> = { style }
            if (style === 'concentric' && layer.ringCount < 8) {
              patch.ringCount = 8
            } else if (style !== 'concentric' && layer.ringCount > 12) {
              patch.ringCount = 12
            }
            onPatch(patch)
          }}
        >
          <SelectTrigger className="h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="neumorphic">Neumorphic</SelectItem>
            <SelectItem value="glow">Glow</SelectItem>
            <SelectItem value="concentric">Concentric rings</SelectItem>
          </SelectContent>
        </Select>
      </div>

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
              disabled={layer[key] === defaults[key]}
              onClick={(e) => {
                e.stopPropagation()
                onPatch({ [key]: defaults[key] })
              }}
            >
              ×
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
          <span>{layer.style === 'concentric' ? 'Ring count' : 'Bar rings'}</span>
          <button
            type="button"
            className={layerFieldResetBtnClass}
            title="Reset to default"
            disabled={layer.ringCount === defaults.ringCount}
            onClick={(e) => {
              e.stopPropagation()
              onPatch({ ringCount: defaults.ringCount })
            }}
          >
            ×
          </button>
        </span>
        <RangeWithTooltip
          value={layer.ringCount}
          min={layer.style === 'concentric' ? 8 : 1}
          max={layer.style === 'concentric' ? 120 : 12}
          step={1}
          format={(v) => String(Math.round(v))}
          onChange={(value) => onPatch({ ringCount: Math.round(value) })}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span className="flex items-center justify-between gap-2 w-full">
            <span>Scale</span>
            <button
              type="button"
              className={layerFieldResetBtnClass}
              title="Reset to default"
              disabled={layer.scale === defaults.scale}
              onClick={(e) => {
                e.stopPropagation()
                onPatch({ scale: defaults.scale })
              }}
            >
              ×
            </button>
          </span>
          <RangeWithTooltip
            value={layer.scale}
            min={0.25}
            max={2}
            step={0.05}
            format={formatScaleValue}
            onChange={(scale) => onPatch({ scale })}
          />
        </div>
        <LayerParamModulationButton
          layer={layer}
          frequencyBands={frequencyBands}
          layerType="circularBars"
          paramKey="scale"
          onPatch={onPatchModulations}
        />
      </div>

      {(['offsetX', 'offsetY'] as const).map((paramKey) => (
        <div key={paramKey} className="flex flex-col gap-1.5">
          <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
            <span className="flex items-center justify-between gap-2 w-full">
              <span>{paramKey === 'offsetX' ? 'Position X' : 'Position Y'}</span>
              <button
                type="button"
                className={layerFieldResetBtnClass}
                title="Reset to default"
                disabled={layer[paramKey] === defaults[paramKey]}
                onClick={(e) => {
                  e.stopPropagation()
                  onPatch({ [paramKey]: defaults[paramKey] })
                }}
              >
                ×
              </button>
            </span>
            <RangeWithTooltip
              value={layer[paramKey]}
              min={-1}
              max={1}
              step={0.01}
              format={formatOffsetValue}
              onChange={(value) => onPatch({ [paramKey]: value })}
            />
          </div>
          <LayerParamModulationButton
            layer={layer}
            frequencyBands={frequencyBands}
            layerType="circularBars"
            paramKey={paramKey}
            onPatch={onPatchModulations}
          />
        </div>
      ))}

      <div className="flex flex-col gap-1.5">
        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span className="flex items-center justify-between gap-2 w-full">
            <span>Rotation</span>
            <button
              type="button"
              className={layerFieldResetBtnClass}
              title="Reset to default"
              disabled={layer.rotation === defaults.rotation}
              onClick={(e) => {
                e.stopPropagation()
                onPatch({ rotation: defaults.rotation })
              }}
            >
              ×
            </button>
          </span>
          <RangeWithTooltip
            value={layer.rotation}
            min={0}
            max={360}
            step={1}
            format={formatRotationValue}
            onChange={(rotation) => onPatch({ rotation })}
          />
        </div>
        <LayerParamModulationButton
          layer={layer}
          frequencyBands={frequencyBands}
          layerType="circularBars"
          paramKey="rotation"
          onPatch={onPatchModulations}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span className="flex items-center justify-between gap-2 w-full">
            <span>Opacity</span>
            <button
              type="button"
              className={layerFieldResetBtnClass}
              title="Reset to default"
              disabled={layer.opacity === defaults.opacity}
              onClick={(e) => {
                e.stopPropagation()
                onPatch({ opacity: defaults.opacity })
              }}
            >
              ×
            </button>
          </span>
          <RangeWithTooltip
            value={layer.opacity}
            min={0}
            max={1}
            step={0.01}
            format={formatOpacityValue}
            onChange={(opacity) => onPatch({ opacity })}
          />
        </div>
        <LayerParamModulationButton
          layer={layer}
          frequencyBands={frequencyBands}
          layerType="circularBars"
          paramKey="opacity"
          onPatch={onPatchModulations}
        />
      </div>
    </div>
  )
}
