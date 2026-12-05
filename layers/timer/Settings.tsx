'use client'

import {
  TIMER_LAYER_DEFAULTS,
  type TimerLayer,
} from '@/layers/timer/model'
import {
  TEXT_TRANSFORM_LABELS,
  type TextAlign,
  type TextFontStyle,
  type TextTransform,
} from '@/layers/shared/textFields'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { TEXT_LAYER_FONT_WEIGHT_OPTIONS } from '@/utils/textLayerFonts'
import { toColorInputValue } from '@/utils/colorInput'
import {
  formatOffsetValue,
  formatOpacityValue,
  formatRotationValue,
  formatScaleValue,
} from '@/utils/layerParamFormatters'
import { LayerParamWithAnimation } from '@/components/visualizer/LayerParamWithAnimation'
import {
  TextStyleColorField,
  TextStyleFontFamilyField,
  TextStyleRangeField,
} from '@/components/visualizer/layerTextStyleFields'
import {
  LayerOptionsSeparator,
  layerOptionsDivideStackClassName,
  layerOptionsSectionClassName,
} from '@/components/visualizer/layerOptionsLayout'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

function formatFontSizeValue(value: number) {
  return String(Math.round(value))
}

function formatSignedValue(value: number) {
  const rounded = Math.round(value)
  return rounded > 0 ? `+${rounded}` : String(rounded)
}

function formatMultiplierValue(value: number) {
  return value.toFixed(2)
}

function formatPxValue(value: number) {
  return `${Math.round(value)}px`
}

interface TimerLayerSettingsProps {
  layer: TimerLayer
  baselineLayer?: TimerLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<TimerLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function TimerLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  studio = false,
  onPatch,
  onPatchModulations,
}: TimerLayerSettingsProps) {
  const resetValue = <T,>(read: (entry: TimerLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault

  return (
    <div>
                  <div className={layerOptionsSectionClassName}>
                    <div className="layer-field studio-section-label">
                      <span>Idle placeholder</span>
                      <Input
                        type="text"
                        className="normal-case tracking-normal font-mono"
                        value={layer.placeholder}
                        placeholder="0:00"
                        onChange={(e) => onPatch({ placeholder: e.target.value })}
                      />
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={studio} />

                  <div className={layerOptionsSectionClassName}>
                    <div className="layer-field studio-section-label">
                      <span>Color</span>
                      <div className="layer-inline-row">
                        <input
                          type="color"
                          className="layer-color-field__swatch"
                          value={toColorInputValue(layer.color, '#ffffff')}
                          onChange={(e) => onPatch({ color: e.target.value })}
                        />
                        <Input
                          type="text"
                          className="layer-color-field__hex"
                          value={layer.color}
                          onChange={(e) => onPatch({ color: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={studio} />

                  <div className={layerOptionsSectionClassName}>
                    <div className="layer-field studio-section-label">
                      <span>Align</span>
                      <Select
                        value={layer.textAlign}
                        onValueChange={(align) =>
                          onPatch({ textAlign: align as TextAlign })
                        }
                      >
                        <SelectTrigger className="layer-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="left">Left</SelectItem>
                          <SelectItem value="center">Center</SelectItem>
                          <SelectItem value="right">Right</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={studio} />

                  <div className={cn(layerOptionsSectionClassName)}>
                    <TextStyleFontFamilyField
                      label="Font family"
                      value={layer.fontFamily}
                      defaultValue={resetValue((entry) => entry.fontFamily, TIMER_LAYER_DEFAULTS.fontFamily)}
                      resetBtnClass={layerFieldResetBtnClass}
                      onChange={(fontFamily) => onPatch({ fontFamily })}
                    />

                    <div className="layer-field studio-section-label">
                      <span className="layer-field__row">
                        <span>Weight</span>
                        <button
                          type="button"
                          className={layerFieldResetBtnClass}
                          title="Reset to default"
                          disabled={layer.fontWeight === resetValue((entry) => entry.fontWeight, TIMER_LAYER_DEFAULTS.fontWeight)}
                          onClick={(e) => {
                            e.stopPropagation()
                            onPatch({
                              fontWeight: resetValue((entry) => entry.fontWeight, TIMER_LAYER_DEFAULTS.fontWeight),
                            })
                          }}
                        >
                          ↺
                        </button>
                      </span>
                      <Select
                        value={layer.fontWeight}
                        onValueChange={(fontWeight) => onPatch({ fontWeight })}
                      >
                        <SelectTrigger className="layer-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TEXT_LAYER_FONT_WEIGHT_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <Label className="layer-check-row layer-check-row--lg">
                      <Checkbox
                        checked={layer.fontStyle === 'italic'}
                        onCheckedChange={(checked) =>
                          onPatch({ fontStyle: (checked === true ? 'italic' : 'normal') as TextFontStyle })
                        }
                      />
                      Italic
                    </Label>
                  </div>

                  <LayerOptionsSeparator studio={studio} />

                  <div className={cn(layerOptionsSectionClassName)}>
                    <TextStyleRangeField
                      label="Letter spacing"
                      value={layer.letterSpacing}
                      defaultValue={resetValue((entry) => entry.letterSpacing, TIMER_LAYER_DEFAULTS.letterSpacing)}
                      min={-10}
                      max={40}
                      step={1}
                      format={formatSignedValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      onChange={(letterSpacing) => onPatch({ letterSpacing })}
                    />
                    <TextStyleRangeField
                      label="Line height"
                      value={layer.lineHeight}
                      defaultValue={resetValue((entry) => entry.lineHeight, TIMER_LAYER_DEFAULTS.lineHeight)}
                      min={0.8}
                      max={2.5}
                      step={0.05}
                      format={formatMultiplierValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      onChange={(lineHeight) => onPatch({ lineHeight })}
                    />
                    <div className="layer-field studio-section-label">
                      <span className="layer-field__row">
                        <span>Transform</span>
                        <button
                          type="button"
                          className={layerFieldResetBtnClass}
                          title="Reset to default"
                          disabled={layer.textTransform === resetValue((entry) => entry.textTransform, TIMER_LAYER_DEFAULTS.textTransform)}
                          onClick={(e) => {
                            e.stopPropagation()
                            onPatch({
                              textTransform: resetValue((entry) => entry.textTransform, TIMER_LAYER_DEFAULTS.textTransform),
                            })
                          }}
                        >
                          ↺
                        </button>
                      </span>
                      <Select
                        value={layer.textTransform}
                        onValueChange={(textTransform) =>
                          onPatch({ textTransform: textTransform as TextTransform })
                        }
                      >
                        <SelectTrigger className="layer-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(TEXT_TRANSFORM_LABELS).map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <LayerOptionsSeparator studio={studio} />

                  <div className={cn(layerOptionsSectionClassName)}>
                    <p className="studio-section-label">Outline</p>
                    <TextStyleRangeField
                      label="Outline width"
                      value={layer.strokeWidth}
                      defaultValue={resetValue((entry) => entry.strokeWidth, TIMER_LAYER_DEFAULTS.strokeWidth)}
                      min={0}
                      max={16}
                      step={1}
                      format={formatPxValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      onChange={(strokeWidth) => onPatch({ strokeWidth })}
                    />
                    {layer.strokeWidth > 0 && (
                      <TextStyleColorField
                        label="Outline color"
                        value={layer.strokeColor}
                        defaultValue={resetValue((entry) => entry.strokeColor, TIMER_LAYER_DEFAULTS.strokeColor)}
                        resetBtnClass={layerFieldResetBtnClass}
                        onChange={(strokeColor) => onPatch({ strokeColor })}
                      />
                    )}
                  </div>

                  <LayerOptionsSeparator studio={studio} />

                  <div className={cn(layerOptionsSectionClassName)}>
                    <div className="layer-field__row">
                      <Label className="layer-check-row layer-check-row--lg">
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
                        disabled={layer.shadowEnabled === resetValue((entry) => entry.shadowEnabled, TIMER_LAYER_DEFAULTS.shadowEnabled)}
                        onClick={(e) => {
                          e.stopPropagation()
                          onPatch({
                            shadowEnabled: resetValue((entry) => entry.shadowEnabled, TIMER_LAYER_DEFAULTS.shadowEnabled),
                          })
                        }}
                      >
                        ↺
                      </button>
                    </div>
                    {layer.shadowEnabled && (
                      <>
                        <TextStyleRangeField
                          label="Shadow blur"
                          value={layer.shadowBlur}
                          defaultValue={resetValue((entry) => entry.shadowBlur, TIMER_LAYER_DEFAULTS.shadowBlur)}
                          min={0}
                          max={48}
                          step={1}
                          format={formatPxValue}
                          resetBtnClass={layerFieldResetBtnClass}
                          onChange={(shadowBlur) => onPatch({ shadowBlur })}
                        />
                        <TextStyleColorField
                          label="Shadow color"
                          value={layer.shadowColor}
                          defaultValue={resetValue((entry) => entry.shadowColor, TIMER_LAYER_DEFAULTS.shadowColor)}
                          resetBtnClass={layerFieldResetBtnClass}
                          onChange={(shadowColor) => onPatch({ shadowColor })}
                        />
                        <TextStyleRangeField
                          label="Shadow offset X"
                          value={layer.shadowOffsetX}
                          defaultValue={resetValue((entry) => entry.shadowOffsetX, TIMER_LAYER_DEFAULTS.shadowOffsetX)}
                          min={-48}
                          max={48}
                          step={1}
                          format={formatPxValue}
                          resetBtnClass={layerFieldResetBtnClass}
                          onChange={(shadowOffsetX) => onPatch({ shadowOffsetX })}
                        />
                        <TextStyleRangeField
                          label="Shadow offset Y"
                          value={layer.shadowOffsetY}
                          defaultValue={resetValue((entry) => entry.shadowOffsetY, TIMER_LAYER_DEFAULTS.shadowOffsetY)}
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

                  <LayerOptionsSeparator studio={studio} />

                  <div className={layerOptionsDivideStackClassName(studio)}>
                    <LayerParamWithAnimation
                      label="Font size"
                      layer={layer}
                      layerType="timer"
                      paramKey="fontSize"
                      frequencyBands={frequencyBands}
                      value={layer.fontSize}
                      defaultValue={resetValue((entry) => entry.fontSize, TIMER_LAYER_DEFAULTS.fontSize)}
                      min={12}
                      max={160}
                      step={1}
                      format={formatFontSizeValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      baselineLayer={baselineLayer}
                      onValueChange={(fontSize) => onPatch({ fontSize })}
                      onPatchModulations={(mod) => onPatchModulations(mod)}
                    />

                    {(['scale', 'offsetX', 'offsetY', 'rotation'] as const).map((paramKey) => {
                      const labels: Record<typeof paramKey, string> = {
                        scale: 'Scale',
                        offsetX: 'Position X',
                        offsetY: 'Position Y',
                        rotation: 'Rotation',
                      }
                      const rangeProps =
                        paramKey === 'scale'
                          ? { min: 0.25, max: 2, step: 0.05, format: formatScaleValue }
                          : paramKey === 'rotation'
                            ? { min: 0, max: 360, step: 1, format: formatRotationValue }
                            : { min: -1, max: 1, step: 0.01, format: formatOffsetValue }

                      return (
                        <LayerParamWithAnimation
                          key={paramKey}
                          label={labels[paramKey]}
                          layer={layer}
                          layerType="timer"
                          paramKey={paramKey}
                          frequencyBands={frequencyBands}
                          value={layer[paramKey]}
                          defaultValue={resetValue((entry) => entry[paramKey], TIMER_LAYER_DEFAULTS[paramKey])}
                          resetBtnClass={layerFieldResetBtnClass}
                          baselineLayer={baselineLayer}
                          onValueChange={(value) => onPatch({ [paramKey]: value })}
                          onPatchModulations={(mod) => onPatchModulations(mod)}
                          {...rangeProps}
                        />
                      )
                    })}

                    <LayerParamWithAnimation
                      label="Opacity"
                      layer={layer}
                      layerType="timer"
                      paramKey="opacity"
                      frequencyBands={frequencyBands}
                      value={layer.opacity}
                      defaultValue={resetValue((entry) => entry.opacity, TIMER_LAYER_DEFAULTS.opacity)}
                      min={0}
                      max={1}
                      step={0.01}
                      format={formatOpacityValue}
                      resetBtnClass={layerFieldResetBtnClass}
                      baselineLayer={baselineLayer}
                      onValueChange={(opacity) => onPatch({ opacity })}
                      onPatchModulations={(mod) => onPatchModulations(mod)}
                    />
                  </div>
    </div>
  )
}
