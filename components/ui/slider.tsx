"use client"

import * as React from "react"
import { Slider as SliderPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

const sliderTrackClassName =
  "relative grow overflow-hidden rounded-full border border-border/60 bg-muted/70 shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--foreground)_6%,transparent)] data-[orientation=horizontal]:h-3.5 data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-3.5"

const sliderRangeClassName =
  "absolute rounded-none bg-gradient-to-r from-primary/85 to-primary data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full data-[orientation=vertical]:bg-gradient-to-t data-[orientation=vertical]:from-primary/85 data-[orientation=vertical]:to-primary left-0"

const sliderThumbClassName =
  "relative z-10 block size-3.5 shrink-0 cursor-pointer rounded-full border-2 border-primary/75 bg-background shadow-[0_1px_4px_rgba(0,0,0,0.3),0_0_10px_color-mix(in_oklch,var(--primary)_35%,transparent)] transition-[transform,box-shadow,border-color] duration-150 ease-out select-none after:absolute after:-inset-2.5 hover:scale-110 hover:border-primary hover:shadow-[0_2px_8px_rgba(0,0,0,0.35),0_0_14px_color-mix(in_oklch,var(--primary)_50%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-105 disabled:pointer-events-none disabled:opacity-50"

type SliderVariant = "default" | "filled"

type SliderProps = React.ComponentProps<typeof SliderPrimitive.Root> & {
  variant?: SliderVariant
}

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  orientation = "horizontal",
  variant = "default",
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
      className={cn(
        "relative flex w-full cursor-pointer touch-none items-center select-none data-disabled:cursor-not-allowed data-disabled:opacity-50 data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-40 data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col",
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className={sliderTrackClassName}
      >
        {variant === "filled" ? (
          <SliderPrimitive.Range
            data-slot="slider-range"
            className={sliderRangeClassName}
          />
        ) : null}
      </SliderPrimitive.Track>
      {Array.from({ length: _values.length }, (_, index) => (
        <SliderPrimitive.Thumb
          data-slot="slider-thumb"
          key={index}
          className={sliderThumbClassName}
        />
      ))}
    </SliderPrimitive.Root>
  )
}

export { Slider }
export type { SliderProps, SliderVariant }
