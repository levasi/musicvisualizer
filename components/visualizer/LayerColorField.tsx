'use client'

import { Input } from '@/components/ui/input'
import {
  layerColorFieldClassName,
  layerColorFieldHexClassName,
  layerColorFieldLabelClassName,
  layerColorFieldRowClassName,
  layerColorFieldSwatchClassName,
} from '@/components/visualizer/layerOptionsLayout'
import { toColorInputValue } from '@/utils/colorInput'

export function LayerColorField({
  label,
  value,
  defaultValue,
  resetBtnClass,
  onChange,
}: {
  label: string
  value: string
  defaultValue: string
  resetBtnClass: string
  onChange: (color: string) => void
}) {
  return (
    <div className={layerColorFieldClassName}>
      <span className={layerColorFieldLabelClassName}>
        <span>{label}</span>
        <button
          type="button"
          className={resetBtnClass}
          title="Reset to default"
          disabled={value === defaultValue}
          onClick={(e) => {
            e.stopPropagation()
            onChange(defaultValue)
          }}
        >
          ↺
        </button>
      </span>
      <div className={layerColorFieldRowClassName}>
        <input
          type="color"
          className={layerColorFieldSwatchClassName}
          value={toColorInputValue(value, defaultValue)}
          onChange={(e) => onChange(e.target.value)}
        />
        <Input
          type="text"
          className={layerColorFieldHexClassName}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  )
}
