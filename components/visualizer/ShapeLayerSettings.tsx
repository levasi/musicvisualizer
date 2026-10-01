'use client'

import type { ShapeKind, ShapeLayer } from '@/types/layers'
import { SHAPE_KIND_LABELS, SHAPE_LAYER_DEFAULTS } from '@/types/layers'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { LayerParamWithAnimation } from '@/components/visualizer/LayerParamWithAnimation'
import {
  LayerOptionsSeparator,
  layerOptionsDivideStackClassName,
  layerOptionsSectionClassName,
  layerColorFieldClassName,
  layerColorFieldLabelClassName,
  layerColorFieldRowClassName,
  layerColorFieldSwatchClassName,
  layerColorFieldHexClassName,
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
    <div className={layerColorFieldClassName}>
      <span className={layerColorFieldLabelClassName}>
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
      <div className={layerColorFieldRowClassName}>
        <input
          type="color"
          className={layerColorFieldSwatchClassName}
          value={toColorInputValue(value, defaultValue)}
          onChange={(e) => onChange(e.target.value)}
        />
        <Input
          type="text"
          className={layerColorFieldHexClassName}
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

function formatPercentValue(value: number) {
  return `${Math.round(value * 100)}%`
}

function formatPxValue(value: number) {
  return `${Math.round(value)}px`
}

function ShapeRangeField({
  label,
  value,
  defaultValue,
  min,
  max,
  step,
  format,
  resetBtnClass,
  onChange,
}: {
  label: string
  value: number
  defaultValue: number
  min: number
  max: number
  step: number
  format: (value: number) => string
  resetBtnClass: string
  onChange: (value: number) => void
}) {
  return (
    <div className="layer-field studio-section-label">
      <span className="layer-field__row">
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
      <RangeWithTooltip
        value={value}
        min={min}
        max={max}
        step={step}
        format={format}
        onChange={onChange}
      />
    </div>
  )
}

interface ShapeLayerSettingsProps {
  layer: ShapeLayer
  baselineLayer?: ShapeLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<ShapeLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function ShapeLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  studio = false,
  onPatch,
  onPatchModulations,
}: ShapeLayerSettingsProps) {
  const defaults = SHAPE_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: ShapeLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault
  const divideStack = layerOptionsDivideStackClassName(studio)
  const showHeight = layer.shape !== 'circle' && layer.shape !== 'line' && layer.shape !== 'star' && layer.shape !== 'hexagon'
  const showCornerRadius = layer.shape === 'rectangle'
  const showStarPoints = layer.shape === 'star'
  const showFill = layer.shape !== 'line'

  return (
    <div>
      <div className={layerOptionsSectionClassName}>
        <Label className="studio-section-label">Shape</Label>
        <Select
          value={layer.shape}
          onValueChange={(value) => onPatch({ shape: value as ShapeKind })}
        >
          <SelectTrigger className="design-input--sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(SHAPE_KIND_LABELS) as ShapeKind[]).map((value) => (
              <SelectItem key={value} value={value}>
                {SHAPE_KIND_LABELS[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'layer-options-section--spaced')}>
        {showFill && (
          <LayerColorField
            label="Fill"
            value={layer.fillColor}
            defaultValue={resetValue((entry) => entry.fillColor, defaults.fillColor)}
            resetBtnClass={layerFieldResetBtnClass}
            onChange={(fillColor) => onPatch({ fillColor })}
          />
        )}
        <LayerColorField
          label={layer.shape === 'line' ? 'Color' : 'Stroke'}
          value={layer.strokeColor}
          defaultValue={resetValue((entry) => entry.strokeColor, defaults.strokeColor)}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(strokeColor) => onPatch({ strokeColor })}
        />
        <ShapeRangeField
          label={layer.shape === 'line' ? 'Thickness' : 'Stroke width'}
          value={layer.strokeWidth}
          defaultValue={resetValue((entry) => entry.strokeWidth, defaults.strokeWidth)}
          min={0}
          max={48}
          step={1}
          format={formatPxValue}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(strokeWidth) => onPatch({ strokeWidth })}
        />
        {showCornerRadius && (
          <ShapeRangeField
            label="Corner radius"
            value={layer.cornerRadius}
            defaultValue={resetValue((entry) => entry.cornerRadius, defaults.cornerRadius)}
            min={0}
            max={128}
            step={1}
            format={formatPxValue}
            resetBtnClass={layerFieldResetBtnClass}
            onChange={(cornerRadius) => onPatch({ cornerRadius })}
          />
        )}
        {showStarPoints && (
          <ShapeRangeField
            label="Points"
            value={layer.starPoints}
            defaultValue={resetValue((entry) => entry.starPoints, defaults.starPoints)}
            min={3}
            max={12}
            step={1}
            format={(value) => `${Math.round(value)}`}
            resetBtnClass={layerFieldResetBtnClass}
            onChange={(starPoints) => onPatch({ starPoints: Math.round(starPoints) })}
          />
        )}
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={divideStack}>
        <ShapeRangeField
          label="Width"
          value={layer.width}
          defaultValue={resetValue((entry) => entry.width, defaults.width)}
          min={0.05}
          max={1}
          step={0.01}
          format={formatPercentValue}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(width) => onPatch({ width })}
        />
        {showHeight && (
          <ShapeRangeField
            label="Height"
            value={layer.height}
            defaultValue={resetValue((entry) => entry.height, defaults.height)}
            min={0.05}
            max={1}
            step={0.01}
            format={formatPercentValue}
            resetBtnClass={layerFieldResetBtnClass}
            onChange={(height) => onPatch({ height })}
          />
        )}
        <LayerParamWithAnimation
          label="Scale"
          layer={layer}
          layerType="shape"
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
            layerType="shape"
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
          layerType="shape"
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
          layerType="shape"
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
