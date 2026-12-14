import * as THREE from 'three'
import {
  SPECTROGRAM_BINS as BINS,
  SPECTROGRAM_ROWS as ROWS,
} from '@/layers/spectrogram/spectrogramData'

/**
 * 3D spectrogram field: a lit terrain of the recent spectrum (x = pitch, z = time, newest
 * at the front) with waterfall lines and a glowing playhead. Look and framing follow the
 * homepage hero (components/home/spectrogram/spectrogramScene.ts), fed by real audio here.
 * Draws into its own canvas; the Pixi layer shows that canvas as a texture.
 *
 * Loaded on demand (three.js is large): only projects with a spectrogram layer fetch it.
 */

/** Draw one waterfall line every N history rows. */
const LINE_ROW_STEP = 2
const FIELD_WIDTH = 18
const FIELD_DEPTH = 15
const FIELD_HEIGHT = 2.8
/** Field turned a little toward the viewer, as on the homepage. */
const FIELD_ROTATION_Y_DEG = -14

const CAMERA_FOV = 38
const CAMERA_TARGET = new THREE.Vector3(0, 0.6, -0.5)
const CAMERA_OFFSET = new THREE.Vector3(-6.25, 6.6, 18)

export const SPECTROGRAM_BACKGROUND = 0x141418
const PLAYHEAD_COLOR = '#d9f99d'

const COLORMAP_GLSL = /* glsl */ `
  vec3 spectroColor(float m) {
    vec3 c0 = vec3(0.078, 0.078, 0.094);
    vec3 c1 = vec3(0.086, 0.137, 0.149);
    vec3 c2 = vec3(0.180, 0.329, 0.333);
    vec3 c3 = vec3(0.400, 0.600, 0.200);
    vec3 c4 = vec3(0.698, 0.851, 0.145);
    vec3 c5 = vec3(0.960, 1.000, 0.620);
    if (m < 0.18) return mix(c0, c1, m / 0.18);
    if (m < 0.42) return mix(c1, c2, (m - 0.18) / 0.24);
    if (m < 0.66) return mix(c2, c3, (m - 0.42) / 0.24);
    if (m < 0.86) return mix(c3, c4, (m - 0.66) / 0.20);
    return mix(c4, c5, clamp((m - 0.86) / 0.14, 0.0, 1.0));
  }
`

const VERTEX_SHADER = /* glsl */ `
  uniform sampler2D uData;
  uniform float uHeight;
  uniform float uLift;
  varying float vMag;
  varying float vAge;
  varying float vFreq;

  void main() {
    float m = texture2D(uData, uv).r;
    vMag = m;
    vAge = uv.y;
    vFreq = uv.x;
    vec3 p = position;
    p.y += m * uHeight + uLift;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

// Output is premultiplied (the canvas is premultipliedAlpha). With a background the far
// rows fade into it like the homepage; without one they fade out to transparent.
const SURFACE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uBackground;
  uniform float uSolidBackground;
  varying float vMag;
  varying float vAge;
  varying float vFreq;
  ${COLORMAP_GLSL}

  void main() {
    vec3 color = spectroColor(vMag) * 0.62;
    float fade = smoothstep(0.35, 1.0, vAge);
    float sideFade = smoothstep(0.0, 0.06, vFreq) * smoothstep(1.0, 0.94, vFreq);
    float keep = (1.0 - fade * 0.85) * sideFade;
    if (uSolidBackground > 0.5) {
      gl_FragColor = vec4(mix(uBackground, color, keep), 1.0);
    } else {
      gl_FragColor = vec4(color * keep, keep);
    }
  }
`

const LINE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  varying float vMag;
  varying float vAge;
  varying float vFreq;
  ${COLORMAP_GLSL}

  void main() {
    vec3 color = spectroColor(clamp(vMag * 1.08 + 0.12, 0.0, 1.0));
    float fade = 1.0 - smoothstep(0.25, 1.0, vAge);
    float sideFade = smoothstep(0.0, 0.06, vFreq) * smoothstep(1.0, 0.94, vFreq);
    float a = uOpacity * fade * sideFade;
    gl_FragColor = vec4(color * a, a);
  }
`

function playheadFragment(opacity: number) {
  return /* glsl */ `
    uniform vec3 uColor;
    varying float vFreq;
    void main() {
      float sideFade = smoothstep(0.0, 0.06, vFreq) * smoothstep(1.0, 0.94, vFreq);
      float a = ${opacity.toFixed(2)} * sideFade;
      gl_FragColor = vec4(uColor * a, a);
    }
  `
}

/** Premultiplied-alpha additive: adds light without darkening what is behind. */
function additiveMaterial(params: THREE.ShaderMaterialParameters) {
  return new THREE.ShaderMaterial({
    ...params,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  })
}

/** x = frequency (u), z = time (v; 0 = newest, at the front). */
function gridPosition(u: number, v: number, out: number[]) {
  out.push((u - 0.5) * FIELD_WIDTH, 0, (0.5 - v) * FIELD_DEPTH)
}

function buildSurfaceGeometry() {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let r = 0; r < ROWS; r++) {
    const v = r / (ROWS - 1)
    for (let b = 0; b < BINS; b++) {
      const u = b / (BINS - 1)
      gridPosition(u, v, positions)
      uvs.push(u, v)
    }
  }
  for (let r = 0; r < ROWS - 1; r++) {
    for (let b = 0; b < BINS - 1; b++) {
      const a = r * BINS + b
      const c = a + BINS
      indices.push(a, c, a + 1, a + 1, c, c + 1)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  return geometry
}

function appendRowSegments(v: number, positions: number[], uvs: number[]) {
  for (let b = 0; b < BINS - 1; b++) {
    const u0 = b / (BINS - 1)
    const u1 = (b + 1) / (BINS - 1)
    gridPosition(u0, v, positions)
    gridPosition(u1, v, positions)
    uvs.push(u0, v, u1, v)
  }
}

function lineGeometry(rows: number[]) {
  const positions: number[] = []
  const uvs: number[] = []
  for (const r of rows) appendRowSegments(r / (ROWS - 1), positions, uvs)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  return geometry
}

export class SpectrogramField3D {
  readonly canvas: HTMLCanvasElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 100)
  private readonly meshes: Array<THREE.Mesh | THREE.LineSegments> = []
  private readonly dataTexture: THREE.DataTexture
  private readonly data: Uint8Array
  private readonly surfaceUniforms: { uSolidBackground: { value: number } }
  private width = 0
  private height = 0
  private solidBackground: boolean | null = null

  constructor() {
    this.canvas = document.createElement('canvas')
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      // Pixi copies this canvas after the frame (and export reads it); keep the last image.
      preserveDrawingBuffer: true,
    })
    this.renderer.setPixelRatio(1)

    this.data = new Uint8Array(BINS * ROWS)
    this.dataTexture = new THREE.DataTexture(
      this.data,
      BINS,
      ROWS,
      THREE.RedFormat,
      THREE.UnsignedByteType,
    )
    this.dataTexture.minFilter = THREE.LinearFilter
    this.dataTexture.magFilter = THREE.LinearFilter
    this.dataTexture.needsUpdate = true

    // Raw sRGB, matching the clear color: a THREE.Color uniform would be converted to
    // linear and render darker, leaving a seam at the far edge.
    const background = new THREE.Vector3(
      ((SPECTROGRAM_BACKGROUND >> 16) & 0xff) / 255,
      ((SPECTROGRAM_BACKGROUND >> 8) & 0xff) / 255,
      (SPECTROGRAM_BACKGROUND & 0xff) / 255,
    )
    const data = { value: this.dataTexture }
    const height = { value: FIELD_HEIGHT }

    this.surfaceUniforms = { uSolidBackground: { value: 1 } }
    const surface = new THREE.Mesh(
      buildSurfaceGeometry(),
      new THREE.ShaderMaterial({
        uniforms: {
          uData: data,
          uHeight: height,
          uLift: { value: 0 },
          uBackground: { value: background },
          ...this.surfaceUniforms,
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: SURFACE_FRAGMENT_SHADER,
        side: THREE.DoubleSide,
        transparent: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      }),
    )

    const waterfallRows: number[] = []
    for (let r = LINE_ROW_STEP; r < ROWS; r += LINE_ROW_STEP) waterfallRows.push(r)
    const lines = new THREE.LineSegments(
      lineGeometry(waterfallRows),
      additiveMaterial({
        uniforms: { uData: data, uHeight: height, uLift: { value: 0.01 }, uOpacity: { value: 0.85 } },
        vertexShader: VERTEX_SHADER,
        fragmentShader: LINE_FRAGMENT_SHADER,
      }),
    )

    const playheadColor = new THREE.Color(PLAYHEAD_COLOR).convertLinearToSRGB()
    const playheadUniforms = () => ({
      uData: data,
      uHeight: height,
      uLift: { value: 0.03 },
      uColor: { value: playheadColor },
    })
    const playheadGlow = new THREE.LineSegments(
      lineGeometry([1]),
      additiveMaterial({
        uniforms: playheadUniforms(),
        vertexShader: VERTEX_SHADER,
        fragmentShader: playheadFragment(0.45),
      }),
    )
    const playhead = new THREE.LineSegments(
      lineGeometry([0]),
      additiveMaterial({
        uniforms: playheadUniforms(),
        vertexShader: VERTEX_SHADER,
        fragmentShader: playheadFragment(1),
      }),
    )

    const field = new THREE.Group()
    this.meshes.push(surface, lines, playheadGlow, playhead)
    for (const mesh of this.meshes) field.add(mesh)
    field.rotation.y = THREE.MathUtils.degToRad(FIELD_ROTATION_Y_DEG)
    this.scene.add(field)
  }

  /** Copy the history (row-major, row 0 = newest) for the next render. */
  setHistory(history: Uint8Array) {
    this.data.set(history)
    this.dataTexture.needsUpdate = true
  }

  /** Render at `width` × `height` device pixels. */
  render(width: number, height: number, solidBackground: boolean) {
    const w = Math.max(1, Math.round(width))
    const h = Math.max(1, Math.round(height))
    if (w !== this.width || h !== this.height) {
      this.width = w
      this.height = h
      this.renderer.setSize(w, h, false)
      this.camera.aspect = w / h
      this.camera.updateProjectionMatrix()
      // Pull back on narrow boxes so the whole field still fits, like the homepage.
      const aspect = w / h
      const scale = aspect < 1 ? 1.38 : aspect < 1.4 ? 1.14 : 1
      this.camera.position.copy(CAMERA_OFFSET).multiplyScalar(scale).add(CAMERA_TARGET)
      this.camera.lookAt(CAMERA_TARGET)
    }
    if (solidBackground !== this.solidBackground) {
      this.solidBackground = solidBackground
      this.renderer.setClearColor(SPECTROGRAM_BACKGROUND, solidBackground ? 1 : 0)
      this.surfaceUniforms.uSolidBackground.value = solidBackground ? 1 : 0
    }
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    for (const mesh of this.meshes) {
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
    }
    this.dataTexture.dispose()
    this.renderer.dispose()
    // Browsers cap live WebGL contexts; give this one back immediately.
    this.renderer.forceContextLoss()
  }
}
