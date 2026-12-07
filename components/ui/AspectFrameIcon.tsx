interface AspectFrameIconProps {
  frameW: number
  frameH: number
  wrapClassName?: string
  frameClassName?: string
}

/** Compact aspect-ratio glyph shared by canvas rails and listing toggles. */
export function AspectFrameIcon({
  frameW,
  frameH,
  wrapClassName = 'ui-btn__rail-frame-wrap',
  frameClassName = 'ui-btn__rail-frame',
}: AspectFrameIconProps) {
  const max = 14
  const scale = max / Math.max(frameW, frameH)
  const w = Math.max(4, Math.round(frameW * scale))
  const h = Math.max(4, Math.round(frameH * scale))

  return (
    <span className={wrapClassName} aria-hidden>
      <span className={frameClassName} style={{ width: w, height: h }} />
    </span>
  )
}
