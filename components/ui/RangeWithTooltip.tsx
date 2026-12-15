'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Slider } from '@/components/ui/slider'
import { createDisplayValueMap } from '@/components/ui/rangeDisplayValue'

interface RangeWithTooltipProps {
  value: number
  min?: number | string
  max?: number | string
  step?: number | string
  format?: (value: number) => string
  inputClass?: string
  /** Accessible name for the slider thumb(s). */
  'aria-label'?: string
  /** Show a text box left of the slider for typing an exact value (default on). */
  showInput?: boolean
  onChange: (value: number) => void
}

export function RangeWithTooltip({
  value,
  min = 0,
  max = 1,
  step = 0.01,
  format,
  inputClass,
  'aria-label': ariaLabel,
  showInput = true,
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

  // Typed values are in the units the slider displays (35% → 0.35); null when the format
  // isn't linear (e.g. log frequency), in which case no input is shown.
  const displayMap = useMemo(
    () =>
      createDisplayValueMap(
        format ?? ((v) => (stepValue >= 1 ? String(Math.round(v)) : String(v))),
        minValue,
        maxValue,
      ),
    [format, maxValue, minValue, stepValue],
  )
  const [draft, setDraft] = useState<string | null>(null)
  /** Escape blurs the input; the blur must then discard the draft instead of committing it. */
  const discardDraftRef = useRef(false)

  const commitDraft = useCallback(() => {
    const discard = discardDraftRef.current
    discardDraftRef.current = false
    setDraft(null)
    // Untouched text is the rounded display value; committing it would round the real value
    // (scale 1.2345 → 1.23) just from tabbing through the box.
    if (discard || draft === null || draft === formattedValue || !displayMap) return
    const parsed = displayMap.fromText(draft)
    if (parsed === null) return
    let next = Math.min(maxValue, Math.max(minValue, parsed))
    if (stepValue >= 1) next = Math.round(next / stepValue) * stepValue
    if (next !== value) onChange(next)
  }, [displayMap, draft, formattedValue, maxValue, minValue, onChange, stepValue, value])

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

  const slider = (
    <div
      ref={wrapRef}
      className="range-tooltip-wrap"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      {showTooltip && (
        <div
          ref={tooltipRef}
          className="range-tooltip"
          style={{ left: `${tooltipLeftPx}px` }}
        >
          {formattedValue}
        </div>
      )}
      <Slider
        className={inputClass}
        min={minValue}
        max={maxValue}
        step={stepValue}
        value={[value]}
        onValueChange={onValueChange}
        onPointerDown={onPointerDown}
        aria-label={ariaLabel}
      />
    </div>
  )

  if (!showInput || !displayMap) return slider

  return (
    <div className="range-field">
      <input
        type="text"
        inputMode="decimal"
        className="ui-input ui-input-sm range-field-input"
        aria-label={ariaLabel ? `${ariaLabel} value` : 'Value'}
        value={draft ?? formattedValue}
        onFocus={(e) => {
          setDraft(formattedValue)
          e.currentTarget.select()
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitDraft}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            discardDraftRef.current = true
            e.currentTarget.blur()
          }
        }}
      />
      {slider}
    </div>
  )
}
