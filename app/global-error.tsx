'use client'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body className="min-h-dvh flex flex-col items-center justify-center gap-4 bg-[#050508] px-6 text-center text-white">
        <h1 className="text-xl font-bold">Something went wrong</h1>
        <p className="max-w-md text-sm text-gray-400">{error.message || 'An unexpected error occurred.'}</p>
        <button
          type="button"
          className="rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/15"
          onClick={() => reset()}
        >
          Try again
        </button>
      </body>
    </html>
  )
}
