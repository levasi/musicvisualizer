/** GLSL fragment for Pixi ImageGlitchFilter (WebGL). */
export const IMAGE_GLITCH_GL_FRAGMENT = /* glsl */ `
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform float uGlitch;
uniform float uTime;
// Filter input lives in part of a pooled texture: (minX, minY, maxX, maxY) of the real image.
// Sampling outside it reads empty texels, which showed as transparent gaps at the right edge.
uniform vec4 uInputClamp;

float hash(vec2 co) {
  return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 uv = vTextureCoord;
  float strength = clamp(uGlitch, 0.0, 1.0);

  // Offsets are a fraction of the image width, so the effect looks the same at any pool size.
  float width = uInputClamp.z - uInputClamp.x;

  if (strength > 0.001) {
    float bands = mix(8.0, 56.0, strength);
    float row = floor((uv.y - uInputClamp.y) / max(uInputClamp.w - uInputClamp.y, 1e-5) * bands);
    float tick = floor(uTime * 16.0);
    float shift = (hash(vec2(row, tick)) - 0.5) * strength * 0.035 * width;
    uv.x = clamp(uv.x + shift, uInputClamp.x, uInputClamp.z);
  }

  vec4 tex;
  if (strength > 0.001) {
    vec2 split = vec2(strength * 0.014 * width, 0.0);
    tex.r = texture(uTexture, clamp(uv + split, uInputClamp.xy, uInputClamp.zw)).r;
    tex.g = texture(uTexture, uv).g;
    tex.b = texture(uTexture, clamp(uv - split, uInputClamp.xy, uInputClamp.zw)).b;
    tex.a = texture(uTexture, uv).a;
  } else {
    tex = texture(uTexture, uv);
  }

  finalColor = tex;
}
`

/** WGSL fragment for Pixi ImageGlitchFilter (WebGPU). */
export const IMAGE_GLITCH_WGSL_FRAGMENT = /* wgsl */ `
struct GlobalFilterUniforms {
  uInputSize: vec4<f32>,
  uInputPixel: vec4<f32>,
  uInputClamp: vec4<f32>,
  uOutputFrame: vec4<f32>,
  uGlobalFrame: vec4<f32>,
  uOutputTexture: vec4<f32>,
}

@group(0) @binding(0) var<uniform> gfu: GlobalFilterUniforms;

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

  let inputClamp = gfu.uInputClamp;
  let width = inputClamp.z - inputClamp.x;

  if (strength > 0.001) {
    let bands = mix(8.0, 56.0, strength);
    let row = floor((sampleUv.y - inputClamp.y) / max(inputClamp.w - inputClamp.y, 1e-5) * bands);
    let tick = floor(imageGlitchUniforms.uTime * 16.0);
    let shift = (hash(vec2<f32>(row, tick)) - 0.5) * strength * 0.035 * width;
    sampleUv.x = clamp(sampleUv.x + shift, inputClamp.x, inputClamp.z);
  }

  if (strength > 0.001) {
    let split = vec2<f32>(strength * 0.014 * width, 0.0);
    let r = textureSample(uTexture, uSampler, clamp(sampleUv + split, inputClamp.xy, inputClamp.zw)).r;
    let g = textureSample(uTexture, uSampler, sampleUv).g;
    let b = textureSample(uTexture, uSampler, clamp(sampleUv - split, inputClamp.xy, inputClamp.zw)).b;
    let a = textureSample(uTexture, uSampler, sampleUv).a;
    return vec4<f32>(r, g, b, a);
  }

  return textureSample(uTexture, uSampler, sampleUv);
}
`
