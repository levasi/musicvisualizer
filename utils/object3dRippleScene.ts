/**
 * Sandbox-adapted ink-ripple surface (from a standalone Three.js demo).
 * Contract: attach to `root`; drive uniforms from `root.userData.update(time, audio)`.
 */
export const RIPPLE_SURFACE_SCENE_CODE = `// Ink ripple surface — attach to root only (no CDN, renderer, or DOM).
const uniforms = {
  uTime: { value: 0 },
  uAmplitude: { value: Number(options.amplitude ?? 0.18) },
  uFrequency: { value: Number(options.frequency ?? 24) },
  uCenter: { value: new THREE.Vector2(0, 0) },
  uSurface: { value: new THREE.Color(String(options.surface ?? '#d8dde0')) },
  uEdge: { value: new THREE.Color(String(options.edge ?? '#778087')) },
  uInk: { value: new THREE.Color(String(options.ink ?? '#17191b')) },
}

const material = new THREE.ShaderMaterial({
  uniforms,
  toneMapped: false,
  vertexShader: \`
    uniform float uTime;
    uniform float uAmplitude;
    uniform float uFrequency;
    uniform vec2 uCenter;

    varying vec3 vViewNormal;
    varying vec3 vViewPosition;
    varying float vPhase;

    void main() {
      vec3 transformedPosition = position;

      vec2 offset = transformedPosition.xy - uCenter;
      float radius = max(length(offset), 0.0001);

      float phase = radius * uFrequency - uTime * 1.45;
      float envelope = 0.9 + 0.1 * smoothstep(0.0, 4.5, radius);

      float wave =
          0.68 * sin(phase)
        + 0.20 * sin(phase * 2.0 + 0.55)
        + 0.08 * sin(phase * 3.0 + 1.15);

      transformedPosition.z += uAmplitude * envelope * wave;

      float slope =
        uAmplitude * envelope * uFrequency * (
            0.68 * cos(phase)
          + 0.40 * cos(phase * 2.0 + 0.55)
          + 0.24 * cos(phase * 3.0 + 1.15)
        );

      vec2 gradient = (offset / radius) * slope;
      vec3 rippleNormal = normalize(vec3(-gradient, 1.0));

      vec4 viewPosition = modelViewMatrix * vec4(transformedPosition, 1.0);
      vViewPosition = viewPosition.xyz;
      vViewNormal = normalize(normalMatrix * rippleNormal);
      vPhase = phase;
      gl_Position = projectionMatrix * viewPosition;
    }
  \`,
  fragmentShader: \`
    precision highp float;

    uniform vec3 uSurface;
    uniform vec3 uEdge;
    uniform vec3 uInk;

    varying vec3 vViewNormal;
    varying vec3 vViewPosition;
    varying float vPhase;

    void main() {
      vec3 normal = normalize(vViewNormal);
      vec3 primaryLight = normalize(vec3(-0.72, 0.82, 1.15));
      vec3 secondaryLight = normalize(vec3(0.55, -0.35, 0.65));
      vec3 viewDirection = normalize(-vViewPosition);

      float primaryDiffuse = max(dot(normal, primaryLight), 0.0);
      float secondaryDiffuse = max(dot(normal, secondaryLight), 0.0);
      float facing = clamp(normal.z, 0.0, 1.0);

      float specular = pow(
        max(dot(reflect(-primaryLight, normal), viewDirection), 0.0),
        42.0
      );

      float groove = smoothstep(0.72, 0.98, sin(vPhase + 0.35));

      vec3 color = mix(
        uEdge,
        uSurface,
        0.40 + 0.44 * primaryDiffuse + 0.10 * secondaryDiffuse
      );
      color = mix(color, uSurface, 0.22 * facing);
      color = mix(color, uInk, groove * 0.08);
      color += specular * 0.24;

      gl_FragColor = vec4(color, 1.0);
    }
  \`,
})

const geometry = new THREE.PlaneGeometry(14, 14, 220, 220)
const surface = new THREE.Mesh(geometry, material)
root.add(surface)

const targetCenter = new THREE.Vector2()

root.userData.update = (t, a) => {
  const amp = Number(options.amplitude ?? 0.18)
  const freq = Number(options.frequency ?? 24)
  const bass = a?.bass ?? 0
  const energy = a?.energy ?? 0

  uniforms.uTime.value = t
  uniforms.uAmplitude.value = amp * (1 + bass * 0.85)
  uniforms.uFrequency.value = freq
  uniforms.uSurface.value.set(String(options.surface ?? '#d8dde0'))
  uniforms.uEdge.value.set(String(options.edge ?? '#778087'))
  uniforms.uInk.value.set(String(options.ink ?? '#17191b'))

  // Soft traveling focus (pointer isn't available in the offscreen layer render).
  targetCenter.set(
    Math.sin(t * 0.55) * (0.9 + energy * 1.2),
    Math.cos(t * 0.42) * (0.7 + bass * 1.0),
  )
  uniforms.uCenter.value.lerp(targetCenter, 0.035)
}
`
