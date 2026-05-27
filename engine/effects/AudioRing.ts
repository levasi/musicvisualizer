import * as THREE from 'three'
import type { AudioReactiveState } from '~/types/visualizer'

/** Trap Nation style circular spectrum ring */
export class AudioRing {
  private mesh: THREE.Mesh
  private segments = 128
  private material: THREE.MeshBasicMaterial

  constructor(color: THREE.Color) {
    const geometry = new THREE.RingGeometry(2.2, 2.5, this.segments)
    this.material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    this.mesh = new THREE.Mesh(geometry, this.material)
    this.mesh.rotation.x = -Math.PI / 2
  }

  get object() {
    return this.mesh
  }

  update(audio: AudioReactiveState, frequencyData?: Uint8Array) {
    const scale = 1 + audio.bass * 0.15 + audio.kick * 0.25
    this.mesh.scale.setScalar(scale)
    this.material.opacity = 0.4 + audio.beatPulse * 0.6

    if (frequencyData) {
      const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute
      const arr = pos.array as Float32Array
      for (let i = 0; i < this.segments; i++) {
        const idx = Math.floor((i / this.segments) * frequencyData.length)
        const v = (frequencyData[idx] ?? 0) / 255
        const angle = (i / this.segments) * Math.PI * 2
        const inner = 2.2 + v * 0.3
        const outer = 2.5 + v * 1.2
        const vi = i * 6
        if (vi + 5 < arr.length) {
          arr[vi] = Math.cos(angle) * inner
          arr[vi + 1] = Math.sin(angle) * inner
          arr[vi + 3] = Math.cos(angle) * outer
          arr[vi + 4] = Math.sin(angle) * outer
        }
      }
      pos.needsUpdate = true
      this.mesh.geometry.computeVertexNormals()
    }
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.material.dispose()
  }
}
