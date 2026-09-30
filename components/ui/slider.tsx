'use client'

import * as React from 'react'
import { Slider as SliderPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

type SliderVariant = 'default' | 'filled'

type SliderProps = React.ComponentProps<typeof SliderPrimitive.Root> & {
  variant?: SliderVariant
}

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  orientation = 'horizontal',
  variant = 'default',
  ...props
}: SliderProps) {
  const _values = React.useMemo(
    () =>
      Array.isArray(value)
        ? value
        : Array.isArray(defaultValue)
          ? defaultValue
          : [min, max],
    [value, defaultValue, min, max],
  )

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      data-variant={variant}
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      orientation={orientation}
      className={cn('ui-slider', className)}
      {...props}
    >
      <SliderPrimitive.Track data-slot="slider-track" className="ui-slider__track">
        {variant === 'filled' ? (
          <SliderPrimitive.Range data-slot="slider-range" className="ui-slider__range" />
        ) : null}
      </SliderPrimitive.Track>
      {Array.from({ length: _values.length }, (_, index) => (
        <SliderPrimitive.Thumb
          data-slot="slider-thumb"
          key={index}
          className="ui-slider__thumb"
        />
      ))}
    </SliderPrimitive.Root>
  )
}

export { Slider }
export type { SliderProps, SliderVariant }
