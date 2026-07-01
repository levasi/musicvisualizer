'use client'

import { Button } from '@/components/ui/button'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body className="min-h-dvh flex flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
        <h1 className="text-xl font-bold">Something went wrong</h1>
        <p className="max-w-md text-sm text-muted-foreground">{error.message || 'An unexpected error occurred.'}</p>
        <Button type="button" size="sm" appButton="error-try-again" className="px-4" onClick={() => reset()}>
          Try again
        </Button>
      </body>
    </html>
  )
}
