'use client'

import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

/** Inner spacing for a single parameter row (slider + optional animation). */
export const layerParamGroupClassName = 'space-y-2.5'

/** Spacing for non-grouped option blocks (fit, color, upload meta). */
export const layerOptionsSectionClassName = 'space-y-2 py-3'

export function layerOptionsSeparatorClassName(studio = false) {
  return studio ? 'bg-white/[0.06]' : 'bg-border/60'
}

/** Stack parameter groups with a single hairline between each — no double borders. */
export function layerOptionsDivideStackClassName(studio = false) {
  return cn(
    'flex flex-col divide-y',
    studio ? 'divide-white/[0.06]' : 'divide-border/60',
    '[&>*]:py-3',
  )
}

/** Full-bleed rule between layer option sections (counteracts panel `p-3`). */
export function LayerOptionsSeparator({ studio = false }: { studio?: boolean }) {
  return (
    <div className="-mx-3 shrink-0" aria-hidden>
      <Separator className={layerOptionsSeparatorClassName(studio)} />
    </div>
  )
}
