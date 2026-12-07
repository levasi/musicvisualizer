'use client'

import type { ReactElement } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

interface EditorStackedTooltipProps {
  label: string
  description: string
  side?: 'left' | 'right' | 'top' | 'bottom'
  children: ReactElement
}

/** Label + description tooltip used by editor chrome rails. */
export function EditorStackedTooltip({
  label,
  description,
  side = 'left',
  children,
}: EditorStackedTooltipProps) {
  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} sideOffset={8} className="editor-tooltip-stack">
        <strong>{label}</strong>
        <span>{description}</span>
      </TooltipContent>
    </Tooltip>
  )
}
