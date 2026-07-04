/** GLSL fragment for Pixi ImageGlitchFilter (WebGL). */
export const IMAGE_GLITCH_GL_FRAGMENT = /* glsl */ `
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform float uGlitch;
uniform float uTime;

float hash(vec2 co) {
  return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 uv = vTextureCoord;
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
    tex.r = texture(uTexture, uv + vec2(split, 0.0)).r;
    tex.g = texture(uTexture, uv).g;
    tex.b = texture(uTexture, uv - vec2(split, 0.0)).b;
    tex.a = texture(uTexture, uv).a;
  } else {
    tex = texture(uTexture, uv);
  }

  finalColor = tex;
}
`

/** WGSL fragment for Pixi ImageGlitchFilter (WebGPU). */
export const IMAGE_GLITCH_WGSL_FRAGMENT = /* wgsl */ `
struct ImageGlitchUniforms {
  uGlitch: f32,
  uTime: f32,
}

@group(0) @binding(1) var uTexture: texture_2d<f32>;
@group(0) @binding(2) var uSampler: sampler;
@group(1) @binding(0) var<uniform> imageGlitchUniforms: ImageGlitchUniforms;

fn hash(co: vec2<f32>) -> f32 {
  return fract(sin(dot(co, vec2<f32>(12.9898, 78.233))) * 43758.5453);
}

@fragment
fn mainFragment(
  @location(0) uv: vec2<f32>,
  @builtin(position) position: vec4<f32>
) -> @location(0) vec4<f32> {
  var sampleUv = uv;
  let strength = clamp(imageGlitchUniforms.uGlitch, 0.0, 1.0);

  if (strength > 0.001) {
    let bands = mix(8.0, 56.0, strength);
    let row = floor(sampleUv.y * bands);
    let tick = floor(imageGlitchUniforms.uTime * 16.0);
    let shift = (hash(vec2<f32>(row, tick)) - 0.5) * strength * 0.035;
    sampleUv.x = clamp(sampleUv.x + shift, 0.0, 1.0);
  }

  if (strength > 0.001) {
    let split = strength * 0.014;
    let r = textureSample(uTexture, uSampler, sampleUv + vec2<f32>(split, 0.0)).r;
    let g = textureSample(uTexture, uSampler, sampleUv).g;
    let b = textureSample(uTexture, uSampler, sampleUv - vec2<f32>(split, 0.0)).b;
    let a = textureSample(uTexture, uSampler, sampleUv).a;
    return vec4<f32>(r, g, b, a);
  }

  return textureSample(uTexture, uSampler, sampleUv);
}
`
