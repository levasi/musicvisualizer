'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Slider } from '@/components/ui/slider'
import { cn } from '@/lib/utils'

interface RangeWithTooltipProps {
  value: number
  min?: number | string
  max?: number | string
  step?: number | string
  format?: (value: number) => string
  inputClass?: string
  onChange: (value: number) => void
}

export function RangeWithTooltip({
  value,
  min = 0,
  max = 1,
  step = 0.01,
  format,
  inputClass,
  onChange,
}: RangeWithTooltipProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const tooltipRef = useRef<HTMLDivElement | null>(null)
  const [tooltipLeftPx, setTooltipLeftPx] = useState(0)
  const [isHovering, setIsHovering] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  const minValue = Number(min)
  const maxValue = Number(max)
  const stepValue = Number(step)

  const thumbPercent = useMemo(() => {
    const range = maxValue - minValue
    if (range <= 0) return 0
    return Math.max(0, Math.min(100, ((value - minValue) / range) * 100))
  }, [maxValue, minValue, value])

  const formattedValue = useMemo(() => {
    if (format) return format(value)
    if (stepValue >= 1) return String(Math.round(value))
    const stepText = String(stepValue)
    const decimals = stepText.includes('.') ? (stepText.split('.')[1]?.length ?? 2) : 0
    return value.toFixed(decimals)
  }, [format, stepValue, value])

  const showTooltip = isHovering || isDragging

  const updateTooltipPosition = useCallback(() => {
    const wrap = wrapRef.current
    const tooltip = tooltipRef.current
    if (!wrap || !tooltip) return

    const trackWidth = wrap.clientWidth
    const tooltipWidth = tooltip.offsetWidth
    if (trackWidth <= 0 || tooltipWidth <= 0) return

    const idealCenter = (thumbPercent / 100) * trackWidth
    const half = tooltipWidth / 2
    setTooltipLeftPx(Math.max(half, Math.min(trackWidth - half, idealCenter)))
  }, [thumbPercent])

  const onValueChange = useCallback(
    (values: number[]) => {
      onChange(values[0] ?? value)
    },
    [onChange, value],
  )

  const onPointerUp = useCallback(() => {
    setIsDragging(false)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
  }, [])

  const onPointerDown = useCallback(() => {
    setIsDragging(true)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
  }, [onPointerUp])

  useEffect(() => {
    if (!showTooltip) return
    updateTooltipPosition()
  }, [formattedValue, showTooltip, thumbPercent, updateTooltipPosition])

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const ro = new ResizeObserver(() => {
      if (showTooltip) updateTooltipPosition()
    })
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [showTooltip, updateTooltipPosition])

  useEffect(() => {
    return () => {
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
    }
  }, [onPointerUp])

  return (
    <div
      ref={wrapRef}
      className="range-tooltip-wrap relative"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      {showTooltip && (
        <div
          ref={tooltipRef}
          className="range-tooltip pointer-events-none absolute bottom-full z-10 mb-2.5 px-1.5 py-0.5 rounded border border-border bg-popover text-[10px] font-medium text-popover-foreground tabular-nums shadow-md -translate-x-1/2 whitespace-nowrap"
          style={{ left: `${tooltipLeftPx}px` }}
        >
          {formattedValue}
        </div>
      )}
      <Slider
        className={cn('w-full', inputClass)}
        min={minValue}
        max={maxValue}
        step={stepValue}
        value={[value]}
        onValueChange={onValueChange}
        onPointerDown={onPointerDown}
      />
    </div>
  )
}
