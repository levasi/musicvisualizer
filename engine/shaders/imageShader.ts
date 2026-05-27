import { NOISE_GLSL, WAVE_DISTORT_GLSL } from './chunks'

export const IMAGE_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const IMAGE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uBass;
uniform float uMids;
uniform float uTreble;
uniform float uKick;
uniform float uBeat;
uniform float uIntensity;
uniform float uTransient;
uniform vec3 uPrimary;
uniform vec3 uSecondary;
uniform sampler2D uTexture;
uniform vec2 uResolution;
uniform float uEffectMix;
uniform float uDistortion;
uniform float uRgbSplit;
uniform float uScanlines;
uniform float uGlitch;
uniform float uZoom;
uniform float uNoise;
uniform float uFeedback;
uniform bool uHasTexture;

varying vec2 vUv;

${NOISE_GLSL}
${WAVE_DISTORT_GLSL}

vec3 sampleArt(vec2 uv) {
  if (uHasTexture) {
    return texture2D(uTexture, uv).rgb;
  }
  float g = length(uv - 0.5);
  vec3 grad = mix(uPrimary, uSecondary, g + sin(uTime * 0.3) * 0.2);
  float n = snoise(vec3(uv * 4.0, uTime * 0.2)) * 0.15;
  return grad + n;
}

vec3 rgbSplit(vec3 col, vec2 uv, float amount) {
  float off = amount * (0.002 + uBass * 0.008 + uKick * 0.015);
  float r = sampleArt(uv + vec2(off, 0.0)).r;
  float g = col.g;
  float b = sampleArt(uv - vec2(off, 0.0)).b;
  return vec3(r, g, b);
}

void main() {
  vec2 uv = vUv - 0.5;
  uv *= 1.0 - uZoom * (uBass * 0.08 + uKick * 0.12);
  uv += 0.5;

  uv = liquidDistort(uv, uBass, uTime, uDistortion * uEffectMix);
  uv = rippleDistort(uv, vec2(0.5), uKick, uTime);

  float glitchLine = step(0.98, fract(sin(floor(uv.y * 80.0 + uTime * 20.0 * uGlitch)) * 43758.5453));
  uv.x += glitchLine * uGlitch * uTransient * 0.08 * sin(uTime * 40.0);

  vec3 col = sampleArt(uv);
  col = rgbSplit(col, uv, uRgbSplit * uEffectMix);

  float scan = sin(uv.y * uResolution.y * 1.5) * 0.5 + 0.5;
  col *= 1.0 - uScanlines * scan * 0.15;

  float grain = snoise(vec3(uv * uResolution * 0.5, uTime * 3.0)) * uNoise;
  col += grain * 0.08;

  col += uPrimary * uKick * 0.35;
  col += uSecondary * uTreble * 0.15;
  col *= 1.0 + uBeat * 0.25 + uIntensity * 0.2;

  float vig = smoothstep(0.9, 0.25, length(vUv - 0.5));
  col *= mix(1.0, vig, 0.35);

  gl_FragColor = vec4(col, 1.0);
}
`
