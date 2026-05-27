import * as THREE from 'three'
import type { AudioReactiveState, CameraSettings } from '~/types/visualizer'

export class CameraController {
  private basePosition = new THREE.Vector3(0, 0, 8)
  private targetPosition = new THREE.Vector3(0, 0, 8)
  private shake = 0
  private orbitAngle = 0

  constructor(
    public camera: THREE.Camera,
    private settings: CameraSettings,
  ) {}

  update(audio: AudioReactiveState, dt: number, elapsed: number) {
    const s = this.settings

    if (s.autoOrbit) {
      this.orbitAngle += dt * s.orbitSpeed * (0.5 + audio.mids * 0.5)
    }

    const orbitRadius = 8 + audio.bass * s.parallax * 2
    const zoom = 1 - audio.beatPulse * s.zoomPulse * 0.08
    const x = Math.sin(this.orbitAngle) * orbitRadius * 0.15
    const y = Math.sin(elapsed * 0.3) * s.parallax * 0.5 + audio.mids * 0.3
    const z = orbitRadius * zoom

    this.targetPosition.set(x, y, z)
    this.basePosition.lerp(this.targetPosition, 0.05)

    if (audio.kick > 0.4) {
      this.shake = s.bassShake * audio.kick
    }
    this.shake *= 0.9

    this.camera.position.copy(this.basePosition)
    this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.3
    this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.2
    this.camera.lookAt(0, 0, 0)
  }

  setSettings(settings: CameraSettings) {
    this.settings = settings
  }

  onResize(aspect: number) {
    const cam = this.camera as THREE.PerspectiveCamera
    if (!('aspect' in cam)) return
    cam.aspect = aspect
    cam.updateProjectionMatrix()
  }
}
