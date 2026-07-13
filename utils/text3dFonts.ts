import { DEFAULT_TEXT3D_FONT_ID } from '~/types/layers'

export interface Text3DFontOption {
  id: string
  label: string
  regularUrl: string
  boldUrl: string
}

/** Bundled typeface.json fonts for the 3D text layer (facetype.js format). */
export const TEXT3D_FONTS: Text3DFontOption[] = [
  {
    id: 'helvetiker',
    label: 'Helvetiker',
    regularUrl: '/fonts3d/helvetiker_regular.typeface.json',
    boldUrl: '/fonts3d/helvetiker_bold.typeface.json',
  },
  {
    id: 'optimer',
    label: 'Optimer',
    regularUrl: '/fonts3d/optimer_regular.typeface.json',
    boldUrl: '/fonts3d/optimer_bold.typeface.json',
  },
  {
    id: 'gentilis',
    label: 'Gentilis',
    regularUrl: '/fonts3d/gentilis_regular.typeface.json',
    boldUrl: '/fonts3d/gentilis_bold.typeface.json',
  },
  {
    id: 'droidSans',
    label: 'Droid Sans',
    regularUrl: '/fonts3d/droid_sans_regular.typeface.json',
    boldUrl: '/fonts3d/droid_sans_bold.typeface.json',
  },
]

export { DEFAULT_TEXT3D_FONT_ID }

export function resolveText3DFontUrl(fontId: string, weight: 'regular' | 'bold'): string {
  const font = TEXT3D_FONTS.find((f) => f.id === fontId) ?? TEXT3D_FONTS[0]!
  return weight === 'bold' ? font.boldUrl : font.regularUrl
}
