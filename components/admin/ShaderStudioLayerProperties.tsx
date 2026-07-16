'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createShaderLayer, type ShaderLayer } from '@/types/layers'
import type { LayerParamModulations } from '@/types/layerParamModulation'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import type { ShaderPreset, ShaderUniformDef } from '@/types/shaderPreset'
import { defaultShaderUniformValues } from '@/types/shaderPreset'
import { ShaderLayerSettings } from '@/components/visualizer/ShaderLayerSettings'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

const DRAFT_PRESET_ID = '__draft__'

const layerFieldResetBtnClass = cn(
  appBtn('layer-field-reset'),
  'shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-primary hover:text-primary hover:bg-primary/15 transition-colors disabled:opacity-25 disabled:pointer-events-none disabled:text-muted-foreground disabled:hover:bg-transparent disabled:hover:text-muted-foreground',
)

function syncUniformValues(
  prev: Record<string, number | string>,
  uniformDefs: ShaderUniformDef[],
): Record<string, number | string> {
  const next: Record<string, number | string> = {}
  for (const def of uniformDefs) {
    next[def.name] = Object.prototype.hasOwnProperty.call(prev, def.name)
      ? prev[def.name]!
      : def.defaultValue
  }
  return next
}

function syncUniformModulations(
  prev: ShaderLayer['uniformModulations'],
  uniformDefs: ShaderUniformDef[],
): ShaderLayer['uniformModulations'] {
  if (!prev) return undefined
  const floatNames = new Set(
    uniformDefs.filter((def) => def.uniformType === 'float').map((def) => def.name),
  )
  const next: NonNullable<ShaderLayer['uniformModulations']> = {}
  for (const [name, drives] of Object.entries(prev)) {
    if (floatNames.has(name)) next[name] = drives
  }
  return Object.keys(next).length > 0 ? next : undefined
}

interface ShaderStudioLayerPropertiesProps {
  presetId: string | null
  presetName: string
  fragmentShader: string
  uniformDefs: ShaderUniformDef[]
  frequencyBands: SpectrumFrequencyBand[]
  onLayerChange: (layer: ShaderLayer) => void
  className?: string
}

/** Live mirror of template-editor shader layer controls for the draft preset. */
export function ShaderStudioLayerProperties({
  presetId,
  presetName,
  fragmentShader,
  uniformDefs,
  frequencyBands,
  onLayerChange,
  className,
}: ShaderStudioLayerPropertiesProps) {
  const draftPresetId = presetId ?? DRAFT_PRESET_ID
  const onLayerChangeRef = useRef(onLayerChange)
  onLayerChangeRef.current = onLayerChange

  const [layer, setLayer] = useState<ShaderLayer>(() =>
    createShaderLayer({
      presetId: draftPresetId,
      uniformValues: defaultShaderUniformValues(uniformDefs),
    }),
  )

  const draftPreset = useMemo<ShaderPreset>(
    () => ({
      id: draftPresetId,
      name: presetName.trim() || 'Draft shader',
      data: { fragmentShader, uniformDefs },
      createdBy: null,
      createdAt: '',
      updatedAt: '',
    }),
    [draftPresetId, fragmentShader, presetName, uniformDefs],
  )

  useEffect(() => {
    setLayer((prev) => ({
      ...prev,
      presetId: draftPresetId,
      uniformValues: syncUniformValues(prev.uniformValues, uniformDefs),
      uniformModulations: syncUniformModulations(prev.uniformModulations, uniformDefs),
    }))
  }, [draftPresetId, uniformDefs])

  useEffect(() => {
    onLayerChangeRef.current(layer)
  }, [layer])

  const onPatch = useCallback((partial: Partial<ShaderLayer>) => {
    setLayer((prev) => ({ ...prev, ...partial }))
  }, [])

  const onPatchModulations = useCallback((mod: LayerParamModulations) => {
    setLayer((prev) => ({ ...prev, paramModulations: mod }))
  }, [])

  return (
    <div className={cn('flex min-h-0 flex-col gap-2', className)}>
      <Label className="shrink-0 text-xs uppercase tracking-wider text-muted-foreground">
        Layer properties
      </Label>
      <p className="shrink-0 text-[11px] text-muted-foreground">
        Exact controls users get when this shader is added as a layer.
      </p>
      <div className="min-h-0 flex-1 overflow-y-auto rounded border border-border p-3">
        <ShaderLayerSettings
          layer={layer}
          presets={[draftPreset]}
          frequencyBands={frequencyBands}
          layerFieldResetBtnClass={layerFieldResetBtnClass}
          studio
          hidePresetSelect
          onPatch={onPatch}
          onPatchModulations={onPatchModulations}
        />
      </div>
    </div>
  )
}
