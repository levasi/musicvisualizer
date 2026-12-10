'use client'

import {
  ShaderPreviewCanvas,
  type ShaderPreviewAudioFrame,
  type ShaderPreviewLayerTransform,
} from '@/components/admin/ShaderPreviewCanvas'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { ShaderUniformDef } from '@/types/shaderPreset'
import { cn } from '@/lib/utils'

interface ShaderStudioPreviewProps {
  fragmentShader: string
  uniformDefs: ShaderUniformDef[]
  uniformValues: Record<string, number | string>
  uniformModulations?: Record<string, { drive: string; amount: number }[]>
  frequencyBands?: SpectrumFrequencyBand[]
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
  layerTransform,
  getAudioFrame,
  onCompileError,
  className,
}: ShaderStudioPreviewProps) {
  return (
    <div className={cn('shader-studio-preview', className)}>
      <ShaderPreviewCanvas
        fragmentShader={fragmentShader}
        uniformDefs={uniformDefs}
        uniformValues={uniformValues}
        uniformModulations={uniformModulations}
        frequencyBands={frequencyBands}
        layerTransform={layerTransform}
        onCompileError={onCompileError}
        getAudioFrame={getAudioFrame}
        className="shader-studio-preview-canvas"
      />
    </div>
  )
}
