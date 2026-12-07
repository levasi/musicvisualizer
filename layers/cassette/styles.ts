/** Built-in cassette artwork (source files live under ./assets/). */

import { CASSETTE_SVG_SOURCES } from '@/layers/cassette/svgSources'

export interface CassetteStyle {
  id: string
  label: string
  /** Filename under ./assets/ (documentation / tooling). */
  file: string
}

export const CASSETTE_STYLES: readonly CassetteStyle[] = [
  {
    id: 'cassette-01-black-red-stripes-60',
    label: 'Black / red stripes · 60',
    file: 'cassette-01-black-red-stripes-60.svg',
  },
  {
    id: 'cassette-02-beige-brown-90',
    label: 'Beige / brown · 90',
    file: 'cassette-02-beige-brown-90.svg',
  },
  {
    id: 'cassette-03-black-green-90',
    label: 'Black / green · 90',
    file: 'cassette-03-black-green-90.svg',
  },
  {
    id: 'cassette-04-grey-clear-60',
    label: 'Grey / clear · 60',
    file: 'cassette-04-grey-clear-60.svg',
  },
  {
    id: 'cassette-05-black-clear-round-60',
    label: 'Black / round window · 60',
    file: 'cassette-05-black-clear-round-60.svg',
  },
  {
    id: 'cassette-06-grey-blue-stripe-90',
    label: 'Grey / blue stripe · 90',
    file: 'cassette-06-grey-blue-stripe-90.svg',
  },
  {
    id: 'cassette-07-red-striped-label-60',
    label: 'Red / striped label · 60',
    file: 'cassette-07-red-striped-label-60.svg',
  },
  {
    id: 'cassette-08-black-cyan-90',
    label: 'Black / cyan · 90',
    file: 'cassette-08-black-cyan-90.svg',
  },
  {
    id: 'cassette-09-black-clear-wide-60',
    label: 'Black / wide window · 60',
    file: 'cassette-09-black-clear-wide-60.svg',
  },
  {
    id: 'cassette-10-black-cream-thin-red-90',
    label: 'Black / cream · 90',
    file: 'cassette-10-black-cream-thin-red-90.svg',
  },
  {
    id: 'cassette-11-beige-red-block-90',
    label: 'Beige / red block · 90',
    file: 'cassette-11-beige-red-block-90.svg',
  },
  {
    id: 'cassette-12-black-minimal-90',
    label: 'Black / minimal · 90',
    file: 'cassette-12-black-minimal-90.svg',
  },
] as const

export const DEFAULT_CASSETTE_STYLE_ID = CASSETTE_STYLES[0]!.id

export function resolveCassetteStyle(styleId: string | undefined | null): CassetteStyle {
  return CASSETTE_STYLES.find((s) => s.id === styleId) ?? CASSETTE_STYLES[0]!
}

/** Exact SVG markup for a style (bundled at build time). */
export function cassetteSvgSource(style: CassetteStyle | string): string {
  const resolved = typeof style === 'string' ? resolveCassetteStyle(style) : style
  const source = CASSETTE_SVG_SOURCES[resolved.id]
  if (!source) {
    throw new Error(`Missing cassette SVG source for ${resolved.id}`)
  }
  return source
}

export function isCassetteStyleId(value: string): boolean {
  return CASSETTE_STYLES.some((s) => s.id === value)
}
