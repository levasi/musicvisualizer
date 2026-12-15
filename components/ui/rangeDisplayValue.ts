/** First number in a formatted value ("35%" → 35, "−12px" → -12, "1.25×" → 1.25). */
export function parseDisplayNumber(text: string): number | null {
  const match = text.replace(/−/g, '-').match(/[-+]?\d*\.?\d+/)
  if (!match) return null
  const n = Number.parseFloat(match[0])
  return Number.isFinite(n) ? n : null
}

export interface DisplayValueMap {
  /** Turn typed text (in the units the slider displays) into a slider value. */
  fromText: (text: string) => number | null
}

/**
 * Infer how a slider's `format` maps values to the number it displays (e.g. opacity 0–1 shown
 * as 0–100%), so a typed number can be mapped back. Only linear formats are supported; returns
 * null for non-linear ones (log frequency, m:ss time) where a typed number would be ambiguous.
 */
export function createDisplayValueMap(
  format: (value: number) => string,
  min: number,
  max: number,
): DisplayValueMap | null {
  if (!(max > min)) return null
  const shown = (v: number) => parseDisplayNumber(format(v))
  const lo = shown(min)
  const hi = shown(max)
  if (lo === null || hi === null || hi === lo) return null

  const factor = (hi - lo) / (max - min)
  const offset = lo - factor * min
  // Display rounding (Math.round, toFixed) is fine; anything bigger means the format isn't linear.
  const tolerance = Math.max(Math.abs(hi - lo) * 0.01, 0.5)
  for (const t of [0.25, 0.5, 0.75]) {
    const v = min + (max - min) * t
    const s = shown(v)
    if (s === null || Math.abs(s - (factor * v + offset)) > tolerance) return null
  }

  return {
    fromText: (text) => {
      const n = parseDisplayNumber(text)
      return n === null ? null : (n - offset) / factor
    },
  }
}
