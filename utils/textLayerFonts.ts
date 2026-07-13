import type { FontOption } from '~/utils/designFonts'

/** Curated fonts for Text/Timer layer overlays — spans sans, serif, mono, display, and script. */
export const TEXT_LAYER_FONT_OPTIONS: FontOption[] = [
  {
    id: 'inter',
    label: 'Inter (default)',
    family: 'Inter, system-ui, sans-serif',
    googleFontsQuery: 'Inter:wght@300;400;500;600;700;800;900',
  },
  {
    id: 'system-mono',
    label: 'System Mono (default)',
    family: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  },
  {
    id: 'poppins',
    label: 'Poppins',
    family: '"Poppins", ui-sans-serif, system-ui, sans-serif',
    googleFontsQuery: 'Poppins:wght@300;400;500;600;700;800;900',
  },
  {
    id: 'montserrat',
    label: 'Montserrat',
    family: '"Montserrat", ui-sans-serif, system-ui, sans-serif',
    googleFontsQuery: 'Montserrat:wght@300;400;500;600;700;800;900',
  },
  {
    id: 'space-grotesk',
    label: 'Space Grotesk',
    family: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
    googleFontsQuery: 'Space+Grotesk:wght@300;400;500;600;700',
  },
  {
    id: 'oswald',
    label: 'Oswald',
    family: '"Oswald", ui-sans-serif, system-ui, sans-serif',
    googleFontsQuery: 'Oswald:wght@300;400;500;600;700',
  },
  {
    id: 'bebas-neue',
    label: 'Bebas Neue',
    family: '"Bebas Neue", ui-sans-serif, system-ui, sans-serif',
    googleFontsQuery: 'Bebas+Neue',
  },
  {
    id: 'anton',
    label: 'Anton',
    family: '"Anton", ui-sans-serif, system-ui, sans-serif',
    googleFontsQuery: 'Anton',
  },
  {
    id: 'archivo-black',
    label: 'Archivo Black',
    family: '"Archivo Black", ui-sans-serif, system-ui, sans-serif',
    googleFontsQuery: 'Archivo+Black',
  },
  {
    id: 'playfair-display',
    label: 'Playfair Display',
    family: '"Playfair Display", ui-serif, Georgia, serif',
    googleFontsQuery: 'Playfair+Display:wght@400;500;600;700;800;900',
  },
  {
    id: 'roboto-mono',
    label: 'Roboto Mono',
    family: '"Roboto Mono", ui-monospace, monospace',
    googleFontsQuery: 'Roboto+Mono:wght@300;400;500;600;700',
  },
  {
    id: 'caveat',
    label: 'Caveat',
    family: '"Caveat", cursive',
    googleFontsQuery: 'Caveat:wght@400;500;600;700',
  },
  {
    id: 'pacifico',
    label: 'Pacifico',
    family: '"Pacifico", cursive',
    googleFontsQuery: 'Pacifico',
  },
]

export interface FontWeightOption {
  value: string
  label: string
}

export const TEXT_LAYER_FONT_WEIGHT_OPTIONS: FontWeightOption[] = [
  { value: '300', label: 'Light' },
  { value: '400', label: 'Regular' },
  { value: '500', label: 'Medium' },
  { value: '600', label: 'Semibold' },
  { value: '700', label: 'Bold' },
  { value: '800', label: 'Extrabold' },
  { value: '900', label: 'Black' },
]
