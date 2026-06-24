'use client'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-4 bg-[#050508] px-6 text-center">
      <h1 className="font-display text-xl font-bold text-white">Something went wrong</h1>
      <p className="max-w-md text-sm text-gray-400">{error.message || 'An unexpected error occurred.'}</p>
      <button
        type="button"
        className="btn-primary text-sm px-4"
        onClick={() => reset()}
      >
        Try again
      </button>
    </div>
  )
}
