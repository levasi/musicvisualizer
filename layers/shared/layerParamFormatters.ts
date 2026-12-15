export function formatScaleValue(value: number) {
  return value.toFixed(2)
}

export function formatOffsetValue(value: number) {
  return value.toFixed(2)
}

export function formatRotationValue(value: number) {
  return `${Math.round(value)}°`
}

export function formatOpacityValue(value: number) {
  return `${Math.round(value * 100)}%`
}
