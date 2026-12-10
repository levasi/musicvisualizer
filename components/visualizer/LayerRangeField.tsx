'use client'

import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import {
  LayerFieldLabel,
  LayerFieldResetButton,
} from '@/components/visualizer/layerOptionsLayout'

/** Labelled slider with a reset button: the standard numeric layer field. */
export function LayerRangeField({
  label,
  value,
  defaultValue,
  min,
  max,
  step,
  format,
  showValue = false,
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
  /** Also print the formatted value next to the label. */
  showValue?: boolean
  resetBtnClass: string
  onChange: (value: number) => void
}) {
  return (
    <div className="layer-field">
      <span className="layer-field-row studio-section-label">
        <LayerFieldLabel value={showValue ? format(value) : undefined}>{label}</LayerFieldLabel>
        <LayerFieldResetButton
          className={resetBtnClass}
          disabled={value === defaultValue}
          onReset={() => onChange(defaultValue)}
        />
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
