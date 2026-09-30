import { cn } from '@/lib/utils'

interface CanvasThirdsGridProps {
  className?: string
}

/** Rule-of-thirds guide overlay for the preview canvas. */
export function CanvasThirdsGrid({ className }: CanvasThirdsGridProps) {
  return (
    <div className={cn('thirds-grid', className)} aria-hidden>
      <div className="thirds-grid__line thirds-grid__line--v thirds-grid__line--v1" />
      <div className="thirds-grid__line thirds-grid__line--v thirds-grid__line--v2" />
      <div className="thirds-grid__line thirds-grid__line--h thirds-grid__line--h1" />
      <div className="thirds-grid__line thirds-grid__line--h thirds-grid__line--h2" />
    </div>
  )
}
