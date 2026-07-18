'use client'

import { LAYER_AUDIO_DRIVE_LABELS, SHADER_LAYER_DEFAULTS, type ShaderLayer, type ShaderUniformDrive } from '@/types/layers'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { ShaderPreset, ShaderUniformDef } from '@/types/shaderPreset'
import { defaultShaderUniformValues } from '@/types/shaderPreset'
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
import { isLegacyAudioDrive } from '@/utils/layerBandDrives'

const NO_DRIVE_VALUE = 'none'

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

interface ShaderLayerSettingsProps {
  layer: ShaderLayer
  baselineLayer?: ShaderLayer
  presets: ShaderPreset[]
  frequencyBands: SpectrumFrequencyBand[]
  layerFieldResetBtnClass: string
  studio?: boolean
  /** Hide the preset picker — useful in admin when previewing the draft shader's own controls. */
  hidePresetSelect?: boolean
  onPatch: (partial: Partial<ShaderLayer>) => void
  onPatchModulations: (mod: LayerParamModulations) => void
}

export function ShaderLayerSettings({
  layer,
  baselineLayer,
  presets,
  frequencyBands,
  layerFieldResetBtnClass,
  studio = false,
  hidePresetSelect = false,
  onPatch,
  onPatchModulations,
}: ShaderLayerSettingsProps) {
  const defaults = SHADER_LAYER_DEFAULTS
  const resetValue = <T,>(read: (entry: ShaderLayer) => T, factoryDefault: T): T =>
    baselineLayer ? read(baselineLayer) : factoryDefault
  const divideStack = layerOptionsDivideStackClassName(studio)
  const preset = presets.find((p) => p.id === layer.presetId) ?? null

  const setUniformDrive = (def: ShaderUniformDef, drive: ShaderUniformDrive | null) => {
    const next = { ...(layer.uniformModulations ?? {}) }
    if (drive) {
      next[def.name] = [drive]
    } else {
      delete next[def.name]
    }
    onPatch({ uniformModulations: next })
  }

  return (
    <div>
      {!hidePresetSelect ? (
        <div className={layerOptionsSectionClassName}>
          <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Shader</Label>
          <Select
            value={layer.presetId}
            onValueChange={(presetId) => {
              const next = presets.find((p) => p.id === presetId)
              onPatch({
                presetId,
                uniformValues: next ? defaultShaderUniformValues(next.data.uniformDefs) : {},
                uniformModulations: undefined,
              })
            }}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Choose a shader…" />
            </SelectTrigger>
            <SelectContent>
              {presets.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!preset ? (
            <p className="text-xs text-muted-foreground">
              This layer&apos;s shader preset is missing — pick another one.
            </p>
          ) : null}
        </div>
      ) : null}

      {preset && preset.data.uniformDefs.length > 0 ? (
        <>
          {!hidePresetSelect ? <LayerOptionsSeparator studio={studio} /> : null}
          <div className={cn(layerOptionsSectionClassName, 'space-y-4')}>
            {preset.data.uniformDefs.map((def) => {
              const rawValue = layer.uniformValues[def.name] ?? def.defaultValue

              if (def.uniformType === 'color') {
                const value = typeof rawValue === 'string' ? rawValue : '#ffffff'
                const fallbackDefault = typeof def.defaultValue === 'string' ? def.defaultValue : '#ffffff'
                return (
                  <LayerColorField
                    key={def.name}
                    label={def.label}
                    value={value}
                    defaultValue={fallbackDefault}
                    resetBtnClass={layerFieldResetBtnClass}
                    onChange={(color) =>
                      onPatch({ uniformValues: { ...layer.uniformValues, [def.name]: color } })
                    }
                  />
                )
              }

              const value = typeof rawValue === 'number' ? rawValue : Number(def.defaultValue) || 0
              const min = def.min ?? 0
              const max = def.max ?? Math.max(1, value * 2, min + 1)
              const step = def.step ?? Math.max(0.001, (max - min) / 100)

              if (def.name === 'uIntensity') {
                return (
                  <LayerParamWithAnimation
                    key={def.name}
                    label={def.label}
                    layer={layer}
                    layerType="shader"
                    paramKey="intensity"
                    frequencyBands={frequencyBands}
                    value={value}
                    defaultValue={
                      baselineLayer
                        ? (typeof baselineLayer.uniformValues[def.name] === 'number'
                          ? (baselineLayer.uniformValues[def.name] as number)
                          : Number(def.defaultValue) || 0)
                        : (typeof def.defaultValue === 'number' ? def.defaultValue : 0)
                    }
                    min={min}
                    max={max}
                    step={step}
                    format={(v) => v.toFixed(2)}
                    resetBtnClass={layerFieldResetBtnClass}
                    baselineLayer={baselineLayer}
                    onValueChange={(next) =>
                      onPatch({ uniformValues: { ...layer.uniformValues, [def.name]: next } })
                    }
                    onPatchModulations={onPatchModulations}
                  />
                )
              }

              const drive = layer.uniformModulations?.[def.name]?.[0] ?? null
              const driveIsKnownBand = !!drive && frequencyBands.some((band) => band.id === drive.drive)
              const driveIsLegacy = !!drive && isLegacyAudioDrive(drive.drive)

              return (
                <div key={def.name} className="flex flex-col gap-1.5">
                  <div className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <span className="flex items-center justify-between gap-2 w-full">
                      <span>{def.label}</span>
                    </span>
                    <RangeWithTooltip
                      value={value}
                      min={min}
                      max={max}
                      step={step}
                      format={(v) => v.toFixed(2)}
                      onChange={(next) =>
                        onPatch({ uniformValues: { ...layer.uniformValues, [def.name]: next } })
                      }
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={drive?.drive ?? NO_DRIVE_VALUE}
                      onValueChange={(next) => {
                        if (next === NO_DRIVE_VALUE) {
                          setUniformDrive(def, null)
                          return
                        }
                        setUniformDrive(def, {
                          drive: next,
                          amount: drive?.amount ?? (max - min) * 0.25,
                        })
                      }}
                    >
                      <SelectTrigger className="h-7 flex-1 text-[11px]">
                        <SelectValue placeholder="No audio drive" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_DRIVE_VALUE}>No audio drive</SelectItem>
                        {frequencyBands.length === 0 ? (
                          <SelectItem value="__no_bands__" disabled>
                            Add bands on the frequency spectrum
                          </SelectItem>
                        ) : (
                          frequencyBands.map((band) => (
                            <SelectItem key={band.id} value={band.id}>
                              {band.name}
                            </SelectItem>
                          ))
                        )}
                        {drive && !driveIsKnownBand ? (
                          <SelectItem value={drive.drive}>
                            {driveIsLegacy
                              ? LAYER_AUDIO_DRIVE_LABELS[drive.drive as keyof typeof LAYER_AUDIO_DRIVE_LABELS]
                              : drive.drive}
                          </SelectItem>
                        ) : null}
                      </SelectContent>
                    </Select>
                    {drive ? (
                      <Input
                        type="number"
                        className="h-7 w-20 text-[11px]"
                        value={drive.amount}
                        step={step}
                        onChange={(e) =>
                          setUniformDrive(def, { drive: drive.drive, amount: Number(e.target.value) || 0 })
                        }
                      />
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      ) : null}

      {(preset && preset.data.uniformDefs.length > 0) || !hidePresetSelect ? (
        <LayerOptionsSeparator studio={studio} />
      ) : null}

      <div className={divideStack}>
        <LayerParamWithAnimation
          label="Scale"
          layer={layer}
          layerType="shader"
          paramKey="scale"
          frequencyBands={frequencyBands}
          value={layer.scale}
          defaultValue={resetValue((entry) => entry.scale, defaults.scale)}
          min={0.25}
          max={1}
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
            layerType="shader"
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
          layerType="shader"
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
          layerType="shader"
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
