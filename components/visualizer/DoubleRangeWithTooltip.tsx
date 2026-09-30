'use client'

import { useCallback } from 'react'
import { Slider, type SliderVariant } from '@/components/ui/slider'
import { cn } from '@/lib/utils'

interface DoubleRangeWithTooltipProps {
  values: [number, number]
  min?: number | string
  max?: number | string
  step?: number | string
  format?: (value: number) => string
  startLabel?: string
  endLabel?: string
  inputClass?: string
  variant?: SliderVariant
  disabled?: boolean
  onChange: (values: [number, number]) => void
}

export function DoubleRangeWithTooltip({
  values,
  min = 0,
  max = 1,
  step = 0.01,
  format,
  startLabel = 'Min',
  endLabel = 'Max',
  inputClass,
  variant = 'filled',
  disabled = false,
  onChange,
}: DoubleRangeWithTooltipProps) {
  const [low, high] = values
  const minValue = Number(min)
  const maxValue = Number(max)
  const stepValue = Number(step)

  const formatValue = useCallback(
    (value: number) => {
      if (format) return format(value)
      if (stepValue >= 1) return String(Math.round(value))
      const stepText = String(stepValue)
      const decimals = stepText.includes('.') ? (stepText.split('.')[1]?.length ?? 2) : 0
      return value.toFixed(decimals)
    },
    [format, stepValue],
  )

  const onValueChange = useCallback(
    (next: number[]) => {
      if (next.length < 2) return
      const a = next[0] ?? low
      const b = next[1] ?? high
      onChange(a <= b ? [a, b] : [b, a])
    },
    [high, low, onChange],
  )

  return (
    <div className="double-range">
      <div className="double-range__labels">
        <span className="double-range__end">
          <span className="double-range__caption">{startLabel}</span>
          <span className="double-range__value">{formatValue(low)}</span>
        </span>
        <span className="double-range__end double-range__end--right">
          <span className="double-range__caption">{endLabel}</span>
          <span className="double-range__value">{formatValue(high)}</span>
        </span>
      </div>
      <Slider
        className={cn('w-full', inputClass)}
        variant={variant}
        min={minValue}
        max={maxValue}
        step={stepValue}
        disabled={disabled}
        value={[low, high]}
        onValueChange={onValueChange}
      />
    </div>
  )
}
