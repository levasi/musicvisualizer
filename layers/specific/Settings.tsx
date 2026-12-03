'use client'

import { toColorInputValue } from '@/utils/colorInput'
import type { SpecificControl, SpecificLayer } from '@/layers/specific/model'
import type { VisualizerSettings } from '@/types/visualizer'
import { buildSettingsPatch, getSettingsValue } from '@/utils/settingsPath'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface SpecificLayerSettingsProps {
  layer: SpecificLayer
  settings: VisualizerSettings
  onUpdateSettings: (partial: Partial<VisualizerSettings>) => void
}

function readNumber(value: unknown, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function SpecificControlField({
  control,
  settings,
  onUpdateSettings,
}: {
  control: SpecificControl
  settings: VisualizerSettings
  onUpdateSettings: (partial: Partial<VisualizerSettings>) => void
}) {
  const rawValue = getSettingsValue(settings, control.property)

  const patch = (value: unknown) => {
    onUpdateSettings(buildSettingsPatch(control.property, value))
  }

  if (control.input === 'toggle') {
    const checked = rawValue === true
    return (
      <Label className="layer-checkbox-row__label">
        <Checkbox
          checked={checked}
          onCheckedChange={(next) => patch(next === true)}
        />
        {control.label}
      </Label>
    )
  }

  if (control.input === 'color') {
    const color = typeof rawValue === 'string' ? rawValue : '#ffffff'
    return (
      <div className="layer-field">
        <Label className="studio-section-label">{control.label}</Label>
        <Input
          type="color"
          className="layer-color-field__swatch layer-color-field__swatch--wide"
          value={toColorInputValue(color)}
          onChange={(e) => patch(e.target.value)}
        />
      </div>
    )
  }

  const min = control.min ?? 0
  const max = control.max ?? 1
  const step = control.step ?? 0.01
  const value = readNumber(rawValue, min)

  return (
    <div className="layer-field">
      <Label className="studio-section-label">{control.label}</Label>
      <RangeWithTooltip
        min={min}
        max={max}
        step={step}
        value={value}
        format={(v) => (step >= 1 ? String(Math.round(v)) : v.toFixed(2))}
        onChange={(next) => patch(step >= 1 ? Math.round(next) : next)}
      />
    </div>
  )
}

export function SpecificLayerSettings({
  layer,
  settings,
  onUpdateSettings,
}: SpecificLayerSettingsProps) {
  if (layer.controls.length === 0) {
    return (
      <p className="specific-layer-controls__empty">
        No template controls defined for this layer.
      </p>
    )
  }

  return (
    <div className="specific-layer-controls">
      {layer.controls.map((control) => (
        <SpecificControlField
          key={control.id}
          control={control}
          settings={settings}
          onUpdateSettings={onUpdateSettings}
        />
      ))}
    </div>
  )
}
