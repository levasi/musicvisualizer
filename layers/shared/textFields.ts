export type TextAlign = 'left' | 'center' | 'right'

export type TextFontStyle = 'normal' | 'italic'

export type TextTransform = 'none' | 'uppercase' | 'lowercase' | 'capitalize'

export const TEXT_TRANSFORM_LABELS: Record<TextTransform, string> = {
  none: 'None',
  uppercase: 'UPPERCASE',
  lowercase: 'lowercase',
  capitalize: 'Capitalize',
}

export interface StyledTextLayerFields {
  color: string
  fontSize: number
  fontFamily: string
  fontWeight: string
  fontStyle: TextFontStyle
  /** Extra space between characters, in the same units as `fontSize`. */
  letterSpacing: number
  /** Row-to-row spacing multiplier for multi-line text. */
  lineHeight: number
  textTransform: TextTransform
  textAlign: TextAlign
  /** Outline width around glyphs, in the same units as `fontSize` (0 = off). */
  strokeWidth: number
  strokeColor: string
  shadowEnabled: boolean
  shadowBlur: number
  shadowColor: string
  shadowOffsetX: number
  shadowOffsetY: number
  scale: number
  offsetX: number
  offsetY: number
  rotation: number
}
