/** Best user-facing message from an API error, falling back to `fallback`. */
export function apiErrorMessage(err: unknown, fallback: string): string {
  const data = err as { data?: { statusMessage?: string }; statusMessage?: string }
  return (
    data.data?.statusMessage ??
    data.statusMessage ??
    (err instanceof Error ? err.message : fallback)
  )
}
