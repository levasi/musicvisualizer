export type QualityTier = 'high' | 'medium' | 'low'

export interface QualitySettings {
  tier: QualityTier
  pixelRatio: number
  particleCount: number
  enableBloom: boolean
  enableTrails: boolean
  targetFps: number
}

export class PerformanceManager {
  private fpsSamples: number[] = []
  private lastTime = performance.now()
  private hidden = false
  private tier: QualityTier = 'high'

  constructor(private onTierChange?: (tier: QualityTier) => void) {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        this.hidden = document.hidden
      })
    }
  }

  get isHidden() {
    return this.hidden
  }

  get currentTier() {
    return this.tier
  }

  tick(): number {
    const now = performance.now()
    const dt = (now - this.lastTime) / 1000
    this.lastTime = now
    const fps = dt > 0 ? 1 / dt : 60
    this.fpsSamples.push(fps)
    if (this.fpsSamples.length > 60) this.fpsSamples.shift()
    return dt
  }

  getAverageFps(): number {
    if (!this.fpsSamples.length) return 60
    return this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length
  }

  adapt(requestedQuality: 'auto' | QualityTier, baseParticleCount: number): QualitySettings {
    const avg = this.getAverageFps()

    if (requestedQuality === 'high') this.tier = 'high'
    else if (requestedQuality === 'medium') this.tier = 'medium'
    else if (requestedQuality === 'low') this.tier = 'low'
    else if (avg < 45) this.tier = 'low'
    else if (avg < 52) this.tier = 'medium'
    else this.tier = 'high'

    const isMobile = typeof navigator !== 'undefined'
      && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

    if (isMobile && this.tier === 'high') this.tier = 'medium'

    const settings: QualitySettings = {
      tier: this.tier,
      pixelRatio: this.tier === 'high' ? 2 : this.tier === 'medium' ? 1.5 : 1,
      particleCount: Math.floor(baseParticleCount * (this.tier === 'high' ? 1 : this.tier === 'medium' ? 0.6 : 0.3)),
      enableBloom: this.tier !== 'low',
      enableTrails: this.tier === 'high',
      targetFps: 60,
    }

    this.onTierChange?.(this.tier)
    return settings
  }
}
