'use client'

import { useEffect, useRef, useState } from 'react'
import { clampLayerName, limitLayerNameLength, LAYER_NAME_MAX_LENGTH } from '@/types/layers'
import { Input } from '@/components/ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

const layerNameInputClassName = 'layer-name-input'

export function LayerNameInput({
  layerId,
  value,
  onCommit,
}: {
  layerId: string
  value: string
  onCommit: (name: string) => void
}) {
  const [draft, setDraft] = useState(() => clampLayerName(value))
  const [isFocused, setIsFocused] = useState(false)
  const [tooltipOpen, setTooltipOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const storedName = clampLayerName(value)
  const fullName = storedName || draft.trim()
  // Size to the text; CSS caps it at the space the header has left and adds an ellipsis.
  const visibleChars = Math.min(Math.max(draft.length || 1, 1), LAYER_NAME_MAX_LENGTH)

  useEffect(() => {
    setDraft(clampLayerName(value))
    setIsFocused(false)
  }, [layerId])

  useEffect(() => {
    if (!isFocused) setDraft(clampLayerName(value))
  }, [isFocused, value])

  // Same element tree whether focused or not, so focusing never remounts the input.
  return (
    <Tooltip
      open={tooltipOpen && !isFocused}
      onOpenChange={(open) => {
        // Only offer the full name when the title is actually cut off.
        const el = inputRef.current
        setTooltipOpen(open && !!el && el.scrollWidth > el.clientWidth)
      }}
    >
      <TooltipTrigger asChild>
        <span className="layer-name-input-label">
          <Input
            ref={inputRef}
            type="text"
            className={cn(layerNameInputClassName, !isFocused && 'layer-name-input-truncated')}
            style={{ width: `${visibleChars}ch` }}
            value={draft}
            maxLength={LAYER_NAME_MAX_LENGTH}
            onClick={(e) => e.stopPropagation()}
            onFocus={() => {
              setTooltipOpen(false)
              setDraft(clampLayerName(value))
              setIsFocused(true)
            }}
            onBlur={() => {
              setIsFocused(false)
              const next = clampLayerName(draft)
              setDraft(next)
              if (next !== clampLayerName(value)) onCommit(next)
            }}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter') {
                e.currentTarget.blur()
              }
            }}
            onChange={(e) => setDraft(limitLayerNameLength(e.target.value))}
          />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="layer-tooltip">
        {fullName}
      </TooltipContent>
    </Tooltip>
  )
}
