import type { SpectrumFrequencyBand } from '~/types/frequencySpectrum'
import type { AudioReactiveState } from '~/types/visualizer'
import type { LayerAudioDrive } from '~/types/layers'
import { LAYER_AUDIO_DRIVE_LABELS } from '~/types/layers'
import type { SpectrumBandHitTrackerStore } from '~/features/audio/spectrumBandHits'
import { getAudioDriveValue } from '~/layers/shared/layerAudioAnimation'

const LEGACY_AUDIO_DRIVES = new Set<string>(Object.keys(LAYER_AUDIO_DRIVE_LABELS))

export function isLegacyAudioDrive(id: string): id is LayerAudioDrive {
  return LEGACY_AUDIO_DRIVES.has(id)
}

export function getBandDriveValue(
  driveId: string,
  bands: SpectrumFrequencyBand[],
  bandHits: SpectrumBandHitTrackerStore | null,
  audio: AudioReactiveState,
): number {
  const band = bands.find((b) => b.id === driveId)
  if (band) {
    return bandHits?.getHitPulse(band.id) ?? 0
  }
  if (isLegacyAudioDrive(driveId)) {
    return getAudioDriveValue(audio, driveId)
  }
  return 0
}

/** Peak drive across selected bands (hit pulse for spectrum bands). */
export function combineBandDrives(
  driveIds: string[],
  bands: SpectrumFrequencyBand[],
  bandHits: SpectrumBandHitTrackerStore | null,
  audio: AudioReactiveState,
): number {
  if (!driveIds.length) return 0
  let peak = 0
  for (const id of driveIds) {
    peak = Math.max(peak, getBandDriveValue(id, bands, bandHits, audio))
  }
  return peak
}
