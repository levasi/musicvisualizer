import { cn } from '@/lib/utils'

interface CanvasThirdsGridProps {
  className?: string
}

/** Rule-of-thirds guide overlay for the preview canvas. */
export function CanvasThirdsGrid({ className }: CanvasThirdsGridProps) {
  const lineClassName =
    'absolute bg-primary/50 pointer-events-none'

  return (
    <div
      className={cn('pointer-events-none absolute inset-0 z-20', className)}
      aria-hidden
    >
      <div className={cn(lineClassName, 'top-0 bottom-0 left-1/3 w-px -translate-x-1/2')} />
      <div className={cn(lineClassName, 'top-0 bottom-0 left-2/3 w-px -translate-x-1/2')} />
      <div className={cn(lineClassName, 'left-0 right-0 top-1/3 h-px -translate-y-1/2')} />
      <div className={cn(lineClassName, 'left-0 right-0 top-2/3 h-px -translate-y-1/2')} />
    </div>
  )
}
