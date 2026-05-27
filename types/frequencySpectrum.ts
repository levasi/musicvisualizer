export interface FrequencySpectrumFrame {
  data: Uint8Array
  sampleRate: number
  fftSize: number
  kickFrequencyHz: number
  kickBandHalfWidthHz: number
  snareFrequencyHz: number
  snareBandHalfWidthHz: number
  isActive: boolean
}
