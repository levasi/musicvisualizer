'use client'

import { Button } from '@/components/ui/button'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <h1 className="text-xl font-bold text-foreground">Something went wrong</h1>
      <p className="max-w-md text-sm text-muted-foreground">{error.message || 'An unexpected error occurred.'}</p>
      <Button type="button" size="sm" appButton="error-try-again" className="px-4" onClick={() => reset()}>
        Try again
      </Button>
    </div>
  )
}
