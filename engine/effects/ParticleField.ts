import * as THREE from 'three'
import type { AudioReactiveState } from '~/types/visualizer'

export interface ParticleFieldOptions {
  count: number
  color: THREE.Color
  orbitStrength: number
  explodeStrength: number
}

export class ParticleField {
  private points: THREE.Points
  private positions: Float32Array
  private velocities: Float32Array
  private basePositions: Float32Array
  private count: number
  private options: ParticleFieldOptions

  constructor(options: ParticleFieldOptions) {
    this.options = options
    this.count = options.count
    this.positions = new Float32Array(this.count * 3)
    this.velocities = new Float32Array(this.count * 3)
    this.basePositions = new Float32Array(this.count * 3)
    this.resetPositions()

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3))

    const material = new THREE.PointsMaterial({
      size: 2.5,
      color: options.color,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    })

    this.points = new THREE.Points(geometry, material)
  }

  get object() {
    return this.points
  }

  private resetPositions() {
    for (let i = 0; i < this.count; i++) {
      const theta = Math.random() * Math.PI * 2
      const r = 1.5 + Math.random() * 4
      const y = (Math.random() - 0.5) * 3
      const x = Math.cos(theta) * r
      const z = Math.sin(theta) * r
      this.positions[i * 3] = x
      this.positions[i * 3 + 1] = y
      this.positions[i * 3 + 2] = z
      this.basePositions[i * 3] = x
      this.basePositions[i * 3 + 1] = y
      this.basePositions[i * 3 + 2] = z
      this.velocities[i * 3] = 0
      this.velocities[i * 3 + 1] = 0
      this.velocities[i * 3 + 2] = 0
    }
  }

  setCount(count: number) {
    if (count === this.count) return
    this.dispose()
    this.count = count
    this.options.count = count
    const geometry = new THREE.BufferGeometry()
    this.positions = new Float32Array(this.count * 3)
    this.velocities = new Float32Array(this.count * 3)
    this.basePositions = new Float32Array(this.count * 3)
    this.resetPositions()
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3))
    const material = new THREE.PointsMaterial({
      size: 2.5,
      color: this.options.color,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    })
    this.points = new THREE.Points(geometry, material)
  }

  setColor(color: THREE.Color) {
    this.options.color = color
    ;(this.points.material as THREE.PointsMaterial).color = color
  }

  update(audio: AudioReactiveState, dt: number, mouse?: THREE.Vector2) {
    const orbit = this.options.orbitStrength
    const explode = this.options.explodeStrength
    const time = audio.time

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3
      let x = this.positions[i3]!
      let y = this.positions[i3 + 1]!
      let z = this.positions[i3 + 2]!

      const bx = this.basePositions[i3]!
      const by = this.basePositions[i3 + 1]!
      const bz = this.basePositions[i3 + 2]!

      const angle = Math.atan2(bz, bx) + dt * (0.3 + audio.mids * orbit)
      const dist = Math.sqrt(bx * bx + bz * bz)
      const targetX = Math.cos(angle) * dist * (1 + audio.bass * 0.2)
      const targetZ = Math.sin(angle) * dist * (1 + audio.bass * 0.2)
      const targetY = by + Math.sin(time * 2 + i * 0.01) * audio.treble * 0.5

      this.velocities[i3]! += (targetX - x) * 0.02
      this.velocities[i3 + 1]! += (targetY - y) * 0.02
      this.velocities[i3 + 2]! += (targetZ - z) * 0.02

      if (audio.kick > 0.5) {
        const dir = new THREE.Vector3(x, y, z).normalize()
        this.velocities[i3]! += dir.x * audio.kick * explode * 0.8
        this.velocities[i3 + 1]! += dir.y * audio.kick * explode * 0.5
        this.velocities[i3 + 2]! += dir.z * audio.kick * explode * 0.8
      }

      if (mouse) {
        const mx = mouse.x * 5
        const my = mouse.y * 3
        const dx = mx - x
        const dy = my - y
        const d = Math.sqrt(dx * dx + dy * dy) + 0.1
        this.velocities[i3]! += (dx / d) * audio.mids * 0.05
        this.velocities[i3 + 1]! += (dy / d) * audio.mids * 0.05
      }

      this.velocities[i3]! *= 0.92
      this.velocities[i3 + 1]! *= 0.92
      this.velocities[i3 + 2]! *= 0.92

      x += this.velocities[i3]! * dt * 60
      y += this.velocities[i3 + 1]! * dt * 60
      z += this.velocities[i3 + 2]! * dt * 60

      this.positions[i3] = x
      this.positions[i3 + 1] = y
      this.positions[i3 + 2] = z
    }

    const attr = this.points.geometry.getAttribute('position') as THREE.BufferAttribute
    attr.needsUpdate = true

    const mat = this.points.material as THREE.PointsMaterial
    mat.size = 1.5 + audio.treble * 4 + audio.kick * 3
    mat.opacity = 0.5 + audio.intensity * 0.5
  }

  dispose() {
    this.points.geometry.dispose()
    ;(this.points.material as THREE.Material).dispose()
  }
}
