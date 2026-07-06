'use client'

import type { ColorFillType, ColorLayer } from '@/types/layers'
import { COLOR_LAYER_DEFAULTS } from '@/types/layers'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { LayerParamWithAnimation } from '@/components/visualizer/LayerParamWithAnimation'
import {
  LayerOptionsSeparator,
  layerOptionsDivideStackClassName,
  layerOptionsSectionClassName,
} from '@/components/visualizer/layerOptionsLayout'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { toColorInputValue } from '@/utils/colorInput'

const FILL_TYPE_LABELS: Record<ColorFillType, string> = {
  solid: 'Solid',
  linearGradient: 'Linear gradient',
  radialGradient: 'Radial gradient',
}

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

function formatPercentValue(value: number) {
  return `${Math.round(value * 100)}%`
}

function formatPxValue(value: number) {
  return `${Math.round(value)}px`
}

function ColorRangeField({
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

interface ColorLayerSettingsProps {
  layer: ColorLayer
  baselineLayer?: ColorLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<ColorLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function ColorLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  studio = false,
  onPatch,
  onPatchModulations,
}: ColorLayerSettingsProps) {
  const defaults = COLOR_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: ColorLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault
  const divideStack = layerOptionsDivideStackClassName(studio)

  return (
    <div>
      <div className={layerOptionsSectionClassName}>
        <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Fill</Label>
        <Select
          value={layer.fillType}
          onValueChange={(value) => onPatch({ fillType: value as ColorFillType })}
        >
          <SelectTrigger className="h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(FILL_TYPE_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'space-y-3')}>
        {layer.fillType === 'solid' ? (
          <LayerColorField
            label="Color"
            value={layer.solidColor}
            defaultValue={resetValue((entry) => entry.solidColor, defaults.solidColor)}
            resetBtnClass={layerFieldResetBtnClass}
            onChange={(solidColor) => onPatch({ solidColor })}
          />
        ) : (
          <>
            <LayerColorField
              label={layer.fillType === 'radialGradient' ? 'Center color' : 'Start color'}
              value={layer.gradientStartColor}
              defaultValue={resetValue((entry) => entry.gradientStartColor, defaults.gradientStartColor)}
              resetBtnClass={layerFieldResetBtnClass}
              onChange={(gradientStartColor) => onPatch({ gradientStartColor })}
            />
            <LayerColorField
              label={layer.fillType === 'radialGradient' ? 'Edge color' : 'End color'}
              value={layer.gradientEndColor}
              defaultValue={resetValue((entry) => entry.gradientEndColor, defaults.gradientEndColor)}
              resetBtnClass={layerFieldResetBtnClass}
              onChange={(gradientEndColor) => onPatch({ gradientEndColor })}
            />
            {layer.fillType === 'linearGradient' && (
              <ColorRangeField
                label="Gradient angle"
                value={layer.gradientAngle}
                defaultValue={resetValue((entry) => entry.gradientAngle, defaults.gradientAngle)}
                min={0}
                max={360}
                step={1}
                format={formatRotationValue}
                resetBtnClass={layerFieldResetBtnClass}
                onChange={(gradientAngle) => onPatch({ gradientAngle })}
              />
            )}
          </>
        )}
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={divideStack}>
        <ColorRangeField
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
        <ColorRangeField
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
        <LayerParamWithAnimation
          label="Scale"
          layer={layer}
          layerType="color"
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
            layerType="color"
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
          layerType="color"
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
          layerType="color"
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

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'space-y-3')}>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Border</p>
        <ColorRangeField
          label="Border width"
          value={layer.borderWidth}
          defaultValue={resetValue((entry) => entry.borderWidth, defaults.borderWidth)}
          min={0}
          max={24}
          step={1}
          format={formatPxValue}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(borderWidth) => onPatch({ borderWidth })}
        />
        {layer.borderWidth > 0 && (
          <LayerColorField
            label="Border color"
            value={layer.borderColor}
            defaultValue={resetValue((entry) => entry.borderColor, defaults.borderColor)}
            resetBtnClass={layerFieldResetBtnClass}
            onChange={(borderColor) => onPatch({ borderColor })}
          />
        )}
        <ColorRangeField
          label="Corner radius"
          value={layer.borderRadius}
          defaultValue={resetValue((entry) => entry.borderRadius, defaults.borderRadius)}
          min={0}
          max={128}
          step={1}
          format={formatPxValue}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(borderRadius) => onPatch({ borderRadius })}
        />
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'space-y-3')}>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Effects</p>
        <ColorRangeField
          label="Blur"
          value={layer.blur}
          defaultValue={resetValue((entry) => entry.blur, defaults.blur)}
          min={0}
          max={40}
          step={1}
          format={formatPxValue}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(blur) => onPatch({ blur })}
        />
        <div className="flex items-center justify-between gap-2">
          <Label className="flex items-center gap-2 text-sm text-foreground font-normal cursor-pointer">
            <Checkbox
              checked={layer.shadowEnabled}
              onCheckedChange={(checked) => onPatch({ shadowEnabled: checked === true })}
            />
            Drop shadow
          </Label>
          <button
            type="button"
            className={layerFieldResetBtnClass}
            title="Reset to default"
            disabled={layer.shadowEnabled === resetValue((entry) => entry.shadowEnabled, defaults.shadowEnabled)}
            onClick={(e) => {
              e.stopPropagation()
              onPatch({ shadowEnabled: resetValue((entry) => entry.shadowEnabled, defaults.shadowEnabled) })
            }}
          >
            ↺
          </button>
        </div>
        {layer.shadowEnabled && (
          <>
            <ColorRangeField
              label="Shadow blur"
              value={layer.shadowBlur}
              defaultValue={resetValue((entry) => entry.shadowBlur, defaults.shadowBlur)}
              min={0}
              max={48}
              step={1}
              format={formatPxValue}
              resetBtnClass={layerFieldResetBtnClass}
              onChange={(shadowBlur) => onPatch({ shadowBlur })}
            />
            <LayerColorField
              label="Shadow color"
              value={layer.shadowColor}
              defaultValue={resetValue((entry) => entry.shadowColor, defaults.shadowColor)}
              resetBtnClass={layerFieldResetBtnClass}
              onChange={(shadowColor) => onPatch({ shadowColor })}
            />
            <ColorRangeField
              label="Shadow offset X"
              value={layer.shadowOffsetX}
              defaultValue={resetValue((entry) => entry.shadowOffsetX, defaults.shadowOffsetX)}
              min={-48}
              max={48}
              step={1}
              format={formatPxValue}
              resetBtnClass={layerFieldResetBtnClass}
              onChange={(shadowOffsetX) => onPatch({ shadowOffsetX })}
            />
            <ColorRangeField
              label="Shadow offset Y"
              value={layer.shadowOffsetY}
              defaultValue={resetValue((entry) => entry.shadowOffsetY, defaults.shadowOffsetY)}
              min={-48}
              max={48}
              step={1}
              format={formatPxValue}
              resetBtnClass={layerFieldResetBtnClass}
              onChange={(shadowOffsetY) => onPatch({ shadowOffsetY })}
            />
          </>
        )}
      </div>
    </div>
  )
}
