/** Parse CSS hex colors for Pixi backgrounds and tints. */
export function parsePixiBackground(bg: string): { color: number; alpha: number } {
  if (bg === 'transparent' || bg === '#00000000') {
    return { color: 0x000000, alpha: 0 }
  }

  const hex = bg.replace('#', '')
  if (hex.length === 8) {
    const color = Number.parseInt(hex.slice(0, 6), 16)
    const alpha = Number.parseInt(hex.slice(6, 8), 16) / 255
    return { color, alpha }
  }

  return { color: Number.parseInt(hex.slice(0, 6), 16), alpha: 1 }
}

export function hexToPixiTint(hex: string): number {
  const normalized = hex.replace('#', '')
  if (normalized.length >= 6) {
    return Number.parseInt(normalized.slice(0, 6), 16)
  }
  return 0xffffff
}
