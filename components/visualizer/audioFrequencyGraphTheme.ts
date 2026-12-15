import { hexToRgb } from '@/features/audio/frequencyBands'

export interface BandOverlayStyle {
  mask: string
  fill: string
  stroke: string
  edge: string
  isHit: boolean
}

export function readThemeColor(variable: string, el: Element | null | undefined): string {
  const target = el ?? document.documentElement
  const value = getComputedStyle(target).getPropertyValue(variable).trim()
  if (value) return value
  return getComputedStyle(document.documentElement).getPropertyValue(variable).trim()
}

export function colorWithAlpha(color: string, alpha: number): string {
  if (!color) return `rgba(128, 128, 128, ${alpha})`
  const a = Math.max(0, Math.min(1, alpha))
  if (color.startsWith('oklch(')) {
    if (color.includes('/')) {
      return color.replace(/\/\s*[\d.]+%?\)/, `/ ${a})`)
    }
    return color.replace(/\)$/, ` / ${a})`)
  }
  if (/^#([0-9a-f]{3}){1,2}$/i.test(color)) {
    const [r, g, b] = hexToRgb(color)
    return `rgba(${r}, ${g}, ${b}, ${a})`
  }
  return color
}

export function resolveBandOverlayStyle(
  level: number,
  selectedBandId: string | null,
  bandId: string,
  primary: string,
  dark: boolean,
  cardBg = '',
): BandOverlayStyle {
  const isHit = level >= 0.95
  const isSelected = selectedBandId === bandId
  const isActive = level > 0.12
  const plotBg = dark ? '#0e0e14' : (cardBg || '#fffaf0')

  let borderColor = colorWithAlpha(primary, dark ? 0.38 : 0.32)
  if (isHit || isSelected) {
    borderColor = primary
  } else if (isActive) {
    borderColor = colorWithAlpha(primary, 0.65)
  }

  if (isHit) {
    return {
      mask: plotBg,
      fill: colorWithAlpha(primary, dark ? 0.42 : 0.28),
      stroke: borderColor,
      edge: borderColor,
      isHit: true,
    }
  }

  if (isSelected) {
    return {
      mask: plotBg,
      fill: colorWithAlpha(primary, dark ? 0.18 : 0.12),
      stroke: borderColor,
      edge: borderColor,
      isHit: false,
    }
  }

  if (isActive) {
    return {
      mask: plotBg,
      fill: colorWithAlpha(primary, dark ? 0.1 : 0.07),
      stroke: borderColor,
      edge: borderColor,
      isHit: false,
    }
  }

  return {
    mask: plotBg,
    fill: 'transparent',
    stroke: borderColor,
    edge: borderColor,
    isHit: false,
  }
}
