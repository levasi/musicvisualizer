import type { CinematicPreset, TimelineSettings } from '~/types/visualizer'
import { listCinematicPresets } from '~/engine/scenes/presetRegistry'

/** Bar-based scene rotation and intensity curves */
export class TimelineAutomation {
  private presetIndex = 0
  private lastBarPhase = 0
  private transition = 0

  constructor(private settings: TimelineSettings) {}

  setSettings(settings: TimelineSettings) {
    this.settings = settings
  }

  update(barPhase: number, dt: number): {
    intensityBoost: number
    shouldSwitchPreset: boolean
    nextPreset?: CinematicPreset
    transition: number
  } {
    if (!this.settings.enabled) {
      return { intensityBoost: 1, shouldSwitchPreset: false, transition: 0 }
    }

    const curve = this.settings.intensityCurve
    const intensityBoost = 0.7 + Math.sin(barPhase * Math.PI * 2) * 0.3 * curve + 0.3

    let shouldSwitchPreset = false
    if (barPhase < this.lastBarPhase && barPhase < 0.05) {
      shouldSwitchPreset = true
    }
    this.lastBarPhase = barPhase

    if (shouldSwitchPreset) {
      const presets = listCinematicPresets()
      this.presetIndex = (this.presetIndex + 1) % presets.length
      this.transition = 0
    }

    this.transition = Math.min(1, this.transition + dt / this.settings.transitionDuration)

    return {
      intensityBoost,
      shouldSwitchPreset,
      nextPreset: shouldSwitchPreset ? listCinematicPresets()[this.presetIndex] : undefined,
      transition: this.transition,
    }
  }
}
