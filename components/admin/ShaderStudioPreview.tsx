'use client'

import {
  ShaderPreviewCanvas,
  type ShaderPreviewAudioFrame,
  type ShaderPreviewLayerTransform,
} from '@/components/admin/ShaderPreviewCanvas'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { ShaderUniformDef } from '@/types/shaderPreset'
import { DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG } from '@/utils/frequencySpectrum'
import { cn } from '@/lib/utils'

interface ShaderStudioPreviewProps {
  fragmentShader: string
  uniformDefs: ShaderUniformDef[]
  uniformValues: Record<string, number | string>
  uniformModulations?: Record<string, { drive: string; amount: number }[]>
  frequencyBands?: SpectrumFrequencyBand[]
  spectrumBandHalfWidthLog?: number
  layerTransform?: ShaderPreviewLayerTransform
  getAudioFrame: () => ShaderPreviewAudioFrame
  onCompileError: (error: string | null) => void
  className?: string
}

/** Preview canvas only — audio chrome lives full-width below the studio columns. */
export function ShaderStudioPreview({
  fragmentShader,
  uniformDefs,
  uniformValues,
  uniformModulations,
  frequencyBands = [],
  spectrumBandHalfWidthLog = DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG,
  layerTransform,
  getAudioFrame,
  onCompileError,
  className,
}: ShaderStudioPreviewProps) {
  return (
    <div className={cn('min-h-0 flex-1 overflow-hidden rounded border border-border bg-black', className)}>
      <ShaderPreviewCanvas
        fragmentShader={fragmentShader}
        uniformDefs={uniformDefs}
        uniformValues={uniformValues}
        uniformModulations={uniformModulations}
        frequencyBands={frequencyBands}
        spectrumBandHalfWidthLog={spectrumBandHalfWidthLog}
        layerTransform={layerTransform}
        onCompileError={onCompileError}
        getAudioFrame={getAudioFrame}
        className="h-full w-full"
      />
    </div>
  )
}
