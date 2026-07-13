'use client'

import type { Text3DFontWeight, Text3DLayer, Text3DShadingStyle } from '@/types/layers'
import { TEXT3D_LAYER_DEFAULTS } from '@/types/layers'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { TEXT3D_FONTS } from '@/utils/text3dFonts'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { LayerParamWithAnimation } from '@/components/visualizer/LayerParamWithAnimation'
import {
  LayerOptionsSeparator,
  layerOptionsDivideStackClassName,
  layerOptionsSectionClassName,
} from '@/components/visualizer/layerOptionsLayout'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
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

function formatDepthValue(value: number) {
  return value.toFixed(0)
}

function formatIntensityValue(value: number) {
  return value.toFixed(2)
}

interface Text3DLayerSettingsProps {
  layer: Text3DLayer
  baselineLayer?: Text3DLayer
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  onPatch: (partial: Partial<Text3DLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function Text3DLayerSettings({
  layer,
  baselineLayer,
  frequencyBands,
  layerFieldResetBtnClass,
  studio = false,
  onPatch,
  onPatchModulations,
}: Text3DLayerSettingsProps) {
  const defaults = TEXT3D_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: Text3DLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault
  const divideStack = layerOptionsDivideStackClassName(studio)

  return (
    <div>
      <div className={layerOptionsSectionClassName}>
        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span className="flex items-center justify-between gap-2 w-full">
            <span>Text</span>
            <button
              type="button"
              className={layerFieldResetBtnClass}
              title="Reset to default"
              disabled={layer.text === resetValue((entry) => entry.text, defaults.text)}
              onClick={(e) => {
                e.stopPropagation()
                onPatch({ text: resetValue((entry) => entry.text, defaults.text) })
              }}
            >
              ↺
            </button>
          </span>
          <Textarea
            rows={2}
            className="normal-case tracking-normal resize-y min-h-[56px]"
            value={layer.text}
            onChange={(e) => onPatch({ text: e.target.value })}
          />
        </div>
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'space-y-3')}>
        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>Font</span>
          <Select
            value={layer.fontId}
            onValueChange={(value) => onPatch({ fontId: value })}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TEXT3D_FONTS.map((font) => (
                <SelectItem key={font.id} value={font.id}>{font.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>Weight</span>
          <Select
            value={layer.fontWeight}
            onValueChange={(value) => onPatch({ fontWeight: value as Text3DFontWeight })}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="regular">Regular</SelectItem>
              <SelectItem value="bold">Bold</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'space-y-3')}>
        <LayerColorField
          label="Color"
          value={layer.color}
          defaultValue={resetValue((entry) => entry.color, defaults.color)}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(color) => onPatch({ color })}
        />
        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>Shading</span>
          <Select
            value={layer.shadingStyle}
            onValueChange={(value) => onPatch({ shadingStyle: value as Text3DShadingStyle })}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="flat">Flat</SelectItem>
              <SelectItem value="soft">Soft</SelectItem>
              <SelectItem value="glossy">Glossy</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <LayerColorField
          label="Glow color"
          value={layer.emissiveColor}
          defaultValue={resetValue((entry) => entry.emissiveColor, defaults.emissiveColor)}
          resetBtnClass={layerFieldResetBtnClass}
          onChange={(emissiveColor) => onPatch({ emissiveColor })}
        />
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'space-y-3')}>
        <div className="flex items-center justify-between gap-2 w-full">
          <Label className="flex items-center gap-2 text-sm text-foreground font-normal cursor-pointer">
            <Checkbox
              checked={layer.bevelEnabled}
              onCheckedChange={(checked) => onPatch({ bevelEnabled: checked === true })}
            />
            Bevel
          </Label>
          <button
            type="button"
            className={layerFieldResetBtnClass}
            title="Reset to default"
            disabled={layer.bevelEnabled === resetValue((entry) => entry.bevelEnabled, defaults.bevelEnabled)}
            onClick={(e) => {
              e.stopPropagation()
              onPatch({ bevelEnabled: resetValue((entry) => entry.bevelEnabled, defaults.bevelEnabled) })
            }}
          >
            ↺
          </button>
        </div>

        {(
          [
            ['bevelSize', 'Bevel size', 0, 8, 0.1, (v: number) => v.toFixed(1)],
            ['bevelSegments', 'Bevel segments', 1, 8, 1, (v: number) => String(Math.round(v))],
            ['curveSegments', 'Curve smoothness', 2, 24, 1, (v: number) => String(Math.round(v))],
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
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={cn(layerOptionsSectionClassName, 'space-y-3')}>
        <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          <span className="flex items-center justify-between gap-2 w-full">
            <span>Perspective</span>
            <button
              type="button"
              className={layerFieldResetBtnClass}
              title="Reset to default"
              disabled={layer.perspectiveStrength === resetValue((entry) => entry.perspectiveStrength, defaults.perspectiveStrength)}
              onClick={(e) => {
                e.stopPropagation()
                onPatch({
                  perspectiveStrength: resetValue((entry) => entry.perspectiveStrength, defaults.perspectiveStrength),
                })
              }}
            >
              ↺
            </button>
          </span>
          <RangeWithTooltip
            value={layer.perspectiveStrength}
            min={0}
            max={1}
            step={0.01}
            format={(v) => v.toFixed(2)}
            onChange={(perspectiveStrength) => onPatch({ perspectiveStrength })}
          />
        </div>
      </div>

      <LayerOptionsSeparator studio={studio} />

      <div className={divideStack}>
        <LayerParamWithAnimation
          label="Scale"
          layer={layer}
          layerType="text3d"
          paramKey="scale"
          frequencyBands={frequencyBands}
          value={layer.scale}
          defaultValue={resetValue((entry) => entry.scale, defaults.scale)}
          min={0.1}
          max={3}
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
            layerType="text3d"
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
          label="Rotation Z"
          layer={layer}
          layerType="text3d"
          paramKey="rotation"
          frequencyBands={frequencyBands}
          value={layer.rotationZ}
          defaultValue={resetValue((entry) => entry.rotationZ, defaults.rotationZ)}
          min={-180}
          max={180}
          step={1}
          format={formatRotationValue}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(rotationZ) => onPatch({ rotationZ })}
          onPatchModulations={onPatchModulations}
        />

        <LayerParamWithAnimation
          label="Rotation X"
          layer={layer}
          layerType="text3d"
          paramKey="rotationX"
          frequencyBands={frequencyBands}
          value={layer.rotationX}
          defaultValue={resetValue((entry) => entry.rotationX, defaults.rotationX)}
          min={-90}
          max={90}
          step={1}
          format={formatRotationValue}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(rotationX) => onPatch({ rotationX })}
          onPatchModulations={onPatchModulations}
        />

        <LayerParamWithAnimation
          label="Rotation Y"
          layer={layer}
          layerType="text3d"
          paramKey="rotationY"
          frequencyBands={frequencyBands}
          value={layer.rotationY}
          defaultValue={resetValue((entry) => entry.rotationY, defaults.rotationY)}
          min={-90}
          max={90}
          step={1}
          format={formatRotationValue}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(rotationY) => onPatch({ rotationY })}
          onPatchModulations={onPatchModulations}
        />

        <LayerParamWithAnimation
          label="Extrude depth"
          layer={layer}
          layerType="text3d"
          paramKey="extrudeDepth"
          frequencyBands={frequencyBands}
          value={layer.extrudeDepth}
          defaultValue={resetValue((entry) => entry.extrudeDepth, defaults.extrudeDepth)}
          min={1}
          max={80}
          step={1}
          format={formatDepthValue}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(extrudeDepth) => onPatch({ extrudeDepth })}
          onPatchModulations={onPatchModulations}
        />

        <LayerParamWithAnimation
          label="Glow intensity"
          layer={layer}
          layerType="text3d"
          paramKey="emissiveIntensity"
          frequencyBands={frequencyBands}
          value={layer.emissiveIntensity}
          defaultValue={resetValue((entry) => entry.emissiveIntensity, defaults.emissiveIntensity)}
          min={0}
          max={3}
          step={0.05}
          format={formatIntensityValue}
          resetBtnClass={layerFieldResetBtnClass}
          baselineLayer={baselineLayer}
          onValueChange={(emissiveIntensity) => onPatch({ emissiveIntensity })}
          onPatchModulations={onPatchModulations}
        />

        <LayerParamWithAnimation
          label="Opacity"
          layer={layer}
          layerType="text3d"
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
