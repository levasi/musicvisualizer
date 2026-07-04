export const IMAGE_LAYER_VERTEX = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const IMAGE_LAYER_FRAGMENT = /* glsl */ `
uniform sampler2D map;
uniform vec3 color;
uniform float opacity;
uniform float uFilmGrain;
uniform float uGlitch;
uniform float uTime;

varying vec2 vUv;

float hash(vec2 co) {
  return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 uv = vUv;
  float strength = clamp(uGlitch, 0.0, 1.0);

  if (strength > 0.001) {
    float bands = mix(8.0, 56.0, strength);
    float row = floor(uv.y * bands);
    float tick = floor(uTime * 16.0);
    float shift = (hash(vec2(row, tick)) - 0.5) * strength * 0.035;
    uv.x = clamp(uv.x + shift, 0.0, 1.0);
  }

  vec4 tex;
  if (strength > 0.001) {
    float split = strength * 0.014;
    tex.r = texture2D(map, uv + vec2(split, 0.0)).r;
    tex.g = texture2D(map, uv).g;
    tex.b = texture2D(map, uv - vec2(split, 0.0)).b;
    tex.a = texture2D(map, uv).a;
  } else {
    tex = texture2D(map, uv);
  }

  tex.rgb *= color;

  if (uFilmGrain > 0.001) {
    float n = hash(uv * 512.0) * uFilmGrain;
    tex.rgb += n - uFilmGrain * 0.5;
  }

  gl_FragColor = vec4(tex.rgb, tex.a * opacity);
}
`
