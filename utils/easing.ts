import {
  LAYER_EASING_BEZIER,
  type CubicBezier,
  type LayerEasingId,
} from '~/types/layerParamModulation'

function clamp01(t: number): number {
  return Math.min(1, Math.max(0, t))
}

/** Bézier coordinate on one axis (control values c1, c2). */
function cubicBezierComponent(t: number, c1: number, c2: number): number {
  const u = 1 - t
  return 3 * u * u * t * c1 + 3 * u * t * t * c2 + t * t * t
}

/** Sample y for x on a CSS-style cubic-bezier easing curve. */
function cubicBezierY(x: number, bezier: CubicBezier): number {
  const px = clamp01(x)
  if (px <= 0) return 0
  if (px >= 1) return 1

  const [x1, y1, x2, y2] = bezier
  let lo = 0
  let hi = 1
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) * 0.5
    if (cubicBezierComponent(mid, x1, x2) < px) lo = mid
    else hi = mid
  }
  const t = (lo + hi) * 0.5
  return cubicBezierComponent(t, y1, y2)
}

function polynomialEase(t: number, power: number, mode: 'in' | 'out' | 'inOut'): number {
  const x = clamp01(t)
  if (mode === 'in') return x ** power
  if (mode === 'out') return 1 - (1 - x) ** power
  if (x < 0.5) return (2 * x) ** power / 2
  return 1 - ((1 - x) * 2) ** power / 2
}

function expoEase(t: number, mode: 'in' | 'out'): number {
  const x = clamp01(t)
  if (mode === 'in') return x <= 0 ? 0 : 2 ** (10 * x - 10)
  return x >= 1 ? 1 : 1 - 2 ** (-10 * x)
}

export function resolveBezier(
  easing: LayerEasingId,
  custom?: CubicBezier,
): CubicBezier {
  if (easing === 'customBezier' && custom) return custom
  return LAYER_EASING_BEZIER[easing] ?? LAYER_EASING_BEZIER.easeOut!
}

/** Map normalized progress 0–1 through the selected easing. */
export function applyEasing(
  t: number,
  easing: LayerEasingId,
  customBezier?: CubicBezier,
): number {
  const x = clamp01(t)
  switch (easing) {
    case 'linear':
      return x
    case 'easeInQuad':
      return polynomialEase(x, 2, 'in')
    case 'easeOutQuad':
      return polynomialEase(x, 2, 'out')
    case 'easeInOutQuad':
      return polynomialEase(x, 2, 'inOut')
    case 'easeInCubic':
      return polynomialEase(x, 3, 'in')
    case 'easeOutCubic':
      return polynomialEase(x, 3, 'out')
    case 'easeInOutCubic':
      return polynomialEase(x, 3, 'inOut')
    case 'easeInExpo':
      return expoEase(x, 'in')
    case 'easeOutExpo':
      return expoEase(x, 'out')
    case 'customBezier':
    case 'easeIn':
    case 'easeOut':
    case 'easeInOut':
    default:
      return cubicBezierY(x, resolveBezier(easing, customBezier))
  }
}

/** Map eased 0–1 progress to -1…1 when reverse / bidirectional motion is enabled. */
export function easingToBipolar(eased: number): number {
  return clamp01(eased) * 2 - 1
}
