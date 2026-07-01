/** Format seconds as minutes:seconds (e.g. 0:00, 3:42, 12:05). */
export function formatTrackTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}
