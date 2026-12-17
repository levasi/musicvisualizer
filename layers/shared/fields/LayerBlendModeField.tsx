'use client'

import { Fragment } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  LAYER_BLEND_MODE_GROUPS,
  resolveLayerBlendMode,
  type LayerBlendMode,
} from '@/layers/shared/blendModes'
import { LayerFieldLabel, LayerFieldResetButton } from '@/layers/shared/fields/layerOptionsLayout'

/** Photoshop-style blend mode picker shared by every layer type. */
export function LayerBlendModeField({
  value,
  resetValue,
  resetBtnClass,
  onChange,
}: {
  value: LayerBlendMode | undefined
  /** Mode the ↺ button restores (the layer's baseline, else normal). */
  resetValue: LayerBlendMode | undefined
  resetBtnClass: string
  onChange: (mode: LayerBlendMode) => void
}) {
  const current = resolveLayerBlendMode(value)
  const reset = resolveLayerBlendMode(resetValue)

  return (
    <div className="layer-field studio-section-label">
      <span className="layer-field-row">
        <LayerFieldLabel>Blend</LayerFieldLabel>
        <LayerFieldResetButton
          className={resetBtnClass}
          disabled={current === reset}
          onReset={() => onChange(reset)}
        />
      </span>
      <Select value={current} onValueChange={(mode) => onChange(resolveLayerBlendMode(mode))}>
        <SelectTrigger className="layer-select" aria-label="Blend mode">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LAYER_BLEND_MODE_GROUPS.map((group, index) => (
            <Fragment key={group[0]!.value}>
              {index > 0 && <SelectSeparator />}
              {group.map((mode) => (
                <SelectItem key={mode.value} value={mode.value}>
                  {mode.label}
                </SelectItem>
              ))}
            </Fragment>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
