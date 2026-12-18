/** A single `bytes=` range (the form browsers send for media), clamped to the body. */
export function parseRange(
  header: string | null,
  size: number,
): { start: number; end: number } | 'unsatisfiable' | null {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/)
  if (!match) return null
  const [, startText = '', endText = ''] = match
  if (!startText && !endText) return null

  let start: number
  let end: number
  if (!startText) {
    // Suffix range: the last N bytes.
    start = Math.max(0, size - Number(endText))
    end = size - 1
  } else {
    start = Number(startText)
    end = endText ? Math.min(Number(endText), size - 1) : size - 1
  }
  if (start >= size || start > end) return 'unsatisfiable'
  return { start, end }
}
