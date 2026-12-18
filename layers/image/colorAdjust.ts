/**
 * Brightness / contrast / saturation / hue for image layers, folded into one 4×5 colour
 * matrix so all four cost a single filter pass. Values are relative: 0 leaves the image
 * unchanged; brightness, contrast and saturation run -1…1, hue -180…180 degrees.
 */

export interface ImageColorAdjust {
  brightness: number
  contrast: number
  saturation: number
  hue: number
}

/** Below this, a value counts as untouched (keeps the filter off for tiny animation residue). */
const NEUTRAL_EPSILON = 1e-4

/** Rec. 709 luma weights, used for saturation so perceived brightness is kept. */
const LUMA_R = 0.2126
const LUMA_G = 0.7152
const LUMA_B = 0.0722

/** 4×5 row-major matrix (Pixi ColorMatrixFilter layout; offsets in 0–1 units). */
export type ColorMatrix = number[]

export const IDENTITY_COLOR_MATRIX: readonly number[] = [
  1, 0, 0, 0, 0,
  0, 1, 0, 0, 0,
  0, 0, 1, 0, 0,
  0, 0, 0, 1, 0,
]

export function isColorAdjustNeutral(adjust: ImageColorAdjust): boolean {
  return (
    Math.abs(adjust.brightness) < NEUTRAL_EPSILON
    && Math.abs(adjust.contrast) < NEUTRAL_EPSILON
    && Math.abs(adjust.saturation) < NEUTRAL_EPSILON
    && Math.abs(adjust.hue) < NEUTRAL_EPSILON
  )
}

/** `a · b`: apply `b` first, then `a` (both 4×5, treated as affine 5×5). */
function multiply(a: readonly number[], b: readonly number[]): ColorMatrix {
  const out = new Array<number>(20)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      let sum = col === 4 ? a[row * 5 + 4]! : 0
      for (let k = 0; k < 4; k++) sum += a[row * 5 + k]! * b[k * 5 + col]!
      out[row * 5 + col] = sum
    }
  }
  return out
}

function brightnessMatrix(amount: number): ColorMatrix {
  // -1 = black, 0 = unchanged, 1 = twice as bright.
  const f = Math.max(0, 1 + amount)
  return [f, 0, 0, 0, 0, 0, f, 0, 0, 0, 0, 0, f, 0, 0, 0, 0, 0, 1, 0]
}

function contrastMatrix(amount: number): ColorMatrix {
  // Scale around mid-gray: -1 = flat gray, 1 = double contrast.
  const f = Math.max(0, 1 + amount)
  const o = 0.5 * (1 - f)
  return [f, 0, 0, 0, o, 0, f, 0, 0, o, 0, 0, f, 0, o, 0, 0, 0, 1, 0]
}

function saturationMatrix(amount: number): ColorMatrix {
  // -1 = grayscale, 1 = twice as saturated.
  const s = Math.max(0, 1 + amount)
  const ir = (1 - s) * LUMA_R
  const ig = (1 - s) * LUMA_G
  const ib = (1 - s) * LUMA_B
  return [
    ir + s, ig, ib, 0, 0,
    ir, ig + s, ib, 0, 0,
    ir, ig, ib + s, 0, 0,
    0, 0, 0, 1, 0,
  ]
}

function hueMatrix(degrees: number): ColorMatrix {
  // SVG feColorMatrix hueRotate: rotation around the gray axis, so grays stay gray.
  const rad = (degrees * Math.PI) / 180
  const c = Math.cos(rad)
  const s = Math.sin(rad)
  return [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0, 0,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0, 0,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0, 0,
    0, 0, 0, 1, 0,
  ]
}

/** Combined matrix, applied in order: brightness → contrast → saturation → hue. */
export function buildImageColorMatrix(adjust: ImageColorAdjust): ColorMatrix {
  let m: ColorMatrix = [...IDENTITY_COLOR_MATRIX]
  if (Math.abs(adjust.brightness) >= NEUTRAL_EPSILON) m = multiply(brightnessMatrix(adjust.brightness), m)
  if (Math.abs(adjust.contrast) >= NEUTRAL_EPSILON) m = multiply(contrastMatrix(adjust.contrast), m)
  if (Math.abs(adjust.saturation) >= NEUTRAL_EPSILON) m = multiply(saturationMatrix(adjust.saturation), m)
  if (Math.abs(adjust.hue) >= NEUTRAL_EPSILON) m = multiply(hueMatrix(adjust.hue), m)
  return m
}
