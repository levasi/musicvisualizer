import * as THREE from 'three'
import type { AudioReactiveState } from '~/types/visualizer'

export class Starfield {
  private points: THREE.Points
  private speeds: Float32Array
  private count: number

  constructor(count = 2000) {
    this.count = count
    const positions = new Float32Array(count * 3)
    this.speeds = new Float32Array(count)

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 40
      positions[i * 3 + 1] = (Math.random() - 0.5) * 40
      positions[i * 3 + 2] = -Math.random() * 30 - 1
      this.speeds[i] = 0.5 + Math.random() * 2
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))

    const material = new THREE.PointsMaterial({
      size: 1.2,
      color: new THREE.Color('#aaccff'),
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    this.points = new THREE.Points(geometry, material)
  }

  get object() {
    return this.points
  }

  update(audio: AudioReactiveState, dt: number) {
    const pos = this.points.geometry.getAttribute('position') as THREE.BufferAttribute
    const arr = pos.array as Float32Array
    const speedMul = 1 + audio.treble * 3 + audio.intensity

    for (let i = 0; i < this.count; i++) {
      arr[i * 3 + 2]! += this.speeds[i]! * dt * speedMul
      if (arr[i * 3 + 2]! > 2) {
        arr[i * 3 + 2] = -30 - Math.random() * 10
      }
    }
    pos.needsUpdate = true
  }

  dispose() {
    this.points.geometry.dispose()
    ;(this.points.material as THREE.Material).dispose()
  }
}
