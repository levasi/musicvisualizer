import { cn } from '@/lib/utils'

interface CanvasThirdsGridProps {
  className?: string
}

/** Rule-of-thirds guide overlay for the preview canvas. */
export function CanvasThirdsGrid({ className }: CanvasThirdsGridProps) {
  return (
    <div className={cn('thirds-grid', className)} aria-hidden>
      <div className="thirds-grid-line thirds-grid-line-v thirds-grid-line-v1" />
      <div className="thirds-grid-line thirds-grid-line-v thirds-grid-line-v2" />
      <div className="thirds-grid-line thirds-grid-line-h thirds-grid-line-h1" />
      <div className="thirds-grid-line thirds-grid-line-h thirds-grid-line-h2" />
    </div>
  )
}
