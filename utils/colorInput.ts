/** Valid #rrggbb for `<input type="color">` (rejects transparent / invalid values). */
export function toColorInputValue(value: string | undefined | null, fallback = '#000000'): string {
  if (!value || value === 'transparent') return fallback
  const six = /^#[0-9a-fA-F]{6}$/.exec(value)
  if (six) return six[0]!
  const eight = /^#([0-9a-fA-F]{8})$/.exec(value)
  if (eight) return `#${eight[1]!.slice(0, 6)}`
  return fallback
}
