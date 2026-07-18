'use client'

import {
  OBJECT3D_LAYER_DEFAULTS,
  type Object3DLayer,
} from '@/types/layers'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { Object3DOptionDef, Object3DTemplate } from '@/types/object3dTemplate'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { LayerParamWithAnimation } from '@/components/visualizer/LayerParamWithAnimation'
import {
  LayerOptionsSeparator,
  layerOptionsDivideStackClassName,
  layerOptionsSectionClassName,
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
import { mergeObject3DOptionValues } from '@/utils/object3dResolve'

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
      <span className="flex w-full items-center justify-between gap-2">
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
          className="h-9 w-12 shrink-0 cursor-pointer rounded border border-border bg-transparent p-0.5"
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

interface Object3DLayerSettingsProps {
  layer: Object3DLayer
  baselineLayer?: Object3DLayer
  templates: Object3DTemplate[]
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  hideTemplateSelect?: boolean
  onPatch: (partial: Partial<Object3DLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function Object3DLayerSettings({
  layer,
  baselineLayer,
  templates,
  frequencyBands,
  layerFieldResetBtnClass,
  studio = false,
  hideTemplateSelect = false,
  onPatch,
  onPatchModulations,
}: Object3DLayerSettingsProps) {
  const defaults = OBJECT3D_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: Object3DLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault

  const template = templates.find((t) => t.id === layer.templateId) ?? null
  const optionDefs = template?.data.optionDefs ?? []
  const mergedOptions = mergeObject3DOptionValues(template, layer.optionValues)
  const isTextSource = template?.data.source === 'text'

  const patchOption = (name: string, value: number | string | boolean) => {
    onPatch({
      optionValues: {
        ...layer.optionValues,
        [name]: value,
      },
    })
  }

  const renderOption = (def: Object3DOptionDef) => {
    const value = mergedOptions[def.name] ?? def.defaultValue
    const resetDefault = def.defaultValue

    if (def.optionType === 'color') {
      return (
        <LayerColorField
          key={def.name}
          label={def.label}
          value={typeof value === 'string' ? value : String(def.defaultValue)}
          defaultValue={typeof resetDefault === 'string' ? resetDefault : '#ffffff'}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(color) => patchOption(def.name, color)}
        />
      )
    }

    if (def.optionType === 'boolean') {
      const checked = value === true
      return (
        <label
          key={def.name}
          className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-muted-foreground"
        >
          <span>{def.label}</span>
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => patchOption(def.name, e.target.checked)}
          />
        </label>
      )
    }

    if (def.optionType === 'string') {
      return (
        <div key={def.name} className="space-y-1">
          <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {def.label}
          </Label>
          <Input
            value={typeof value === 'string' ? value : String(value ?? '')}
            onChange={(e) => patchOption(def.name, e.target.value)}
          />
        </div>
      )
    }

    const num = typeof value === 'number' ? value : Number(def.defaultValue) || 0
    return (
      <div key={def.name} className="space-y-1">
        <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>{def.label}</span>
          <button
            type="button"
            className={layerFieldResetBtnClass}
            title="Reset to default"
            disabled={num === resetDefault}
            onClick={(e) => {
              e.stopPropagation()
              patchOption(def.name, resetDefault)
            }}
          >
            ↺
          </button>
        </div>
        <RangeWithTooltip
          min={def.min ?? 0}
          max={def.max ?? 1}
          step={def.step ?? 0.01}
          value={num}
          onChange={(next) => patchOption(def.name, next)}
          format={(v: number) => (Number.isInteger(def.step) ? String(Math.round(v)) : v.toFixed(2))}
        />
      </div>
    )
  }

  return (
    <div className={cn(layerOptionsDivideStackClassName, studio && 'studio')}>
      {!hideTemplateSelect ? (
        <div className={layerOptionsSectionClassName}>
          <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">
            Template
          </Label>
          <Select
            value={layer.templateId}
            onValueChange={(templateId) => {
              const next = templates.find((t) => t.id === templateId)
              if (!next) return
              onPatch({
                templateId: next.id,
                optionValues: { ...next.data.defaultOptionValues },
                text: next.data.previewText ?? layer.text,
                name: next.name.slice(0, 8),
              })
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select template" />
            </SelectTrigger>
            <SelectContent>
              {templates.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      {isTextSource ? (
        <div className={layerOptionsSectionClassName}>
          <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Text</Label>
          <Input
            value={layer.text ?? ''}
            onChange={(e) => onPatch({ text: e.target.value })}
            placeholder="Your text"
          />
        </div>
      ) : null}

      {optionDefs.length > 0 ? (
        <>
          <LayerOptionsSeparator />
          <div className={cn(layerOptionsSectionClassName, 'space-y-3')}>
            {optionDefs.map(renderOption)}
          </div>
        </>
      ) : null}

      <LayerOptionsSeparator />

      <div className={cn(layerOptionsSectionClassName, 'space-y-3')}>
        <LayerParamWithAnimation
          label="Scale"
          layerType="object3d"
          paramKey="scale"
          value={layer.scale}
          defaultValue={resetValue((l) => l.scale, defaults.scale)}
          min={0.05}
          max={3}
          step={0.01}
          format={formatScaleValue}
          layer={layer}
          frequencyBands={frequencyBands}
          resetBtnClass={layerFieldResetBtnClass}
          onValueChange={(scale) => onPatch({ scale })}
          onPatchModulations={onPatchModulations}
        />
        <LayerParamWithAnimation
          label="Offset X"
          layerType="object3d"
          paramKey="offsetX"
          value={layer.offsetX}
          defaultValue={resetValue((l) => l.offsetX, defaults.offsetX)}
          min={-1}
          max={1}
          step={0.01}
          format={formatOffsetValue}
          layer={layer}
          frequencyBands={frequencyBands}
          resetBtnClass={layerFieldResetBtnClass}
          onValueChange={(offsetX) => onPatch({ offsetX })}
          onPatchModulations={onPatchModulations}
        />
        <LayerParamWithAnimation
          label="Offset Y"
          layerType="object3d"
          paramKey="offsetY"
          value={layer.offsetY}
          defaultValue={resetValue((l) => l.offsetY, defaults.offsetY)}
          min={-1}
          max={1}
          step={0.01}
          format={formatOffsetValue}
          layer={layer}
          frequencyBands={frequencyBands}
          resetBtnClass={layerFieldResetBtnClass}
          onValueChange={(offsetY) => onPatch({ offsetY })}
          onPatchModulations={onPatchModulations}
        />
        <LayerParamWithAnimation
          label="Rotation X"
          layerType="object3d"
          paramKey="rotationX"
          value={layer.rotationX}
          defaultValue={resetValue((l) => l.rotationX, defaults.rotationX)}
          min={-180}
          max={180}
          step={1}
          format={formatRotationValue}
          layer={layer}
          frequencyBands={frequencyBands}
          resetBtnClass={layerFieldResetBtnClass}
          onValueChange={(rotationX) => onPatch({ rotationX })}
          onPatchModulations={onPatchModulations}
        />
        <LayerParamWithAnimation
          label="Rotation Y"
          layerType="object3d"
          paramKey="rotationY"
          value={layer.rotationY}
          defaultValue={resetValue((l) => l.rotationY, defaults.rotationY)}
          min={-180}
          max={180}
          step={1}
          format={formatRotationValue}
          layer={layer}
          frequencyBands={frequencyBands}
          resetBtnClass={layerFieldResetBtnClass}
          onValueChange={(rotationY) => onPatch({ rotationY })}
          onPatchModulations={onPatchModulations}
        />
        <LayerParamWithAnimation
          label="Rotation Z"
          layerType="object3d"
          paramKey="rotation"
          value={layer.rotationZ}
          defaultValue={resetValue((l) => l.rotationZ, defaults.rotationZ)}
          min={-180}
          max={180}
          step={1}
          format={formatRotationValue}
          layer={layer}
          frequencyBands={frequencyBands}
          resetBtnClass={layerFieldResetBtnClass}
          onValueChange={(rotationZ) => onPatch({ rotationZ })}
          onPatchModulations={onPatchModulations}
        />
        <LayerParamWithAnimation
          label="Opacity"
          layerType="object3d"
          paramKey="opacity"
          value={layer.opacity}
          defaultValue={resetValue((l) => l.opacity, defaults.opacity)}
          min={0}
          max={1}
          step={0.01}
          format={formatOpacityValue}
          layer={layer}
          frequencyBands={frequencyBands}
          resetBtnClass={layerFieldResetBtnClass}
          onValueChange={(opacity) => onPatch({ opacity })}
          onPatchModulations={onPatchModulations}
        />
      </div>
    </div>
  )
}
