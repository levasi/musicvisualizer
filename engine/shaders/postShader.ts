export const COPY_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const TRAIL_FRAGMENT = /* glsl */ `
uniform sampler2D tDiffuse;
uniform sampler2D tFeedback;
uniform float uTrail;
uniform float uTime;
varying vec2 vUv;

void main() {
  vec4 curr = texture2D(tDiffuse, vUv);
  vec4 prev = texture2D(tFeedback, vUv);
  float mixAmt = clamp(uTrail, 0.0, 0.92);
  gl_FragColor = mix(curr, prev, mixAmt);
}
`

export const CHROMATIC_FRAGMENT = /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uAmount;
uniform float uBass;
varying vec2 vUv;

void main() {
  float off = uAmount * (0.001 + uBass * 0.006);
  float r = texture2D(tDiffuse, vUv + vec2(off, 0.0)).r;
  float g = texture2D(tDiffuse, vUv).g;
  float b = texture2D(tDiffuse, vUv - vec2(off, 0.0)).b;
  gl_FragColor = vec4(r, g, b, 1.0);
}
`

export const VIGNETTE_FRAGMENT = /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uVignette;
varying vec2 vUv;

void main() {
  vec4 col = texture2D(tDiffuse, vUv);
  float d = distance(vUv, vec2(0.5));
  float vig = smoothstep(0.85, 0.2, d);
  col.rgb *= mix(1.0, vig, uVignette);
  gl_FragColor = col;
}
`

export const GRAIN_FRAGMENT = /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uGrain;
uniform float uTime;
varying vec2 vUv;

float rand(vec2 co) {
  return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec4 col = texture2D(tDiffuse, vUv);
  float n = rand(vUv + uTime) * uGrain;
  col.rgb += n - uGrain * 0.5;
  gl_FragColor = col;
}
`
