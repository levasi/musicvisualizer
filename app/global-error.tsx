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
      <body className="error-page">
        <h1 className="error-page__title">Something went wrong</h1>
        <p className="error-page__message">{error.message || 'An unexpected error occurred.'}</p>
        <Button type="button" size="sm" appButton="error-try-again" onClick={() => reset()}>
          Try again
        </Button>
      </body>
    </html>
  )
}
