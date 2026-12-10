'use client'

import { LayerFieldResetButton, LayerFieldLabel } from '@/components/visualizer/layerOptionsLayout'
import { LayerRangeField } from '@/components/visualizer/LayerRangeField'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toColorInputValue } from '@/utils/colorInput'
import { ensureGoogleFontLoaded, resolveFontSelectValue } from '@/utils/designFonts'
import { TEXT_LAYER_FONT_OPTIONS } from '@/utils/textLayerFonts'

/** Color swatch + hex input, matching the color field used elsewhere in this panel. */
export function TextStyleColorField({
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
    <div className="layer-field studio-section-label">
      <span className="layer-field-row">
        <LayerFieldLabel>{label}</LayerFieldLabel>
        <LayerFieldResetButton
          className={resetBtnClass}
          disabled={value === defaultValue}
          onReset={() => onChange(defaultValue)}
        />
      </span>
      <div className="layer-color-field-swatches">
        <input
          type="color"
          className="layer-color-field-swatch"
          value={toColorInputValue(value, defaultValue)}
          onChange={(e) => onChange(e.target.value)}
        />
        <Input
          type="text"
          className="layer-color-field-hex"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  )
}

/** Font family select (curated list + free-text fallback for custom CSS font stacks). */
export function TextStyleFontFamilyField({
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
  onChange: (fontFamily: string) => void
}) {
  const selectValue = resolveFontSelectValue(TEXT_LAYER_FONT_OPTIONS, value)

  return (
    <div className="layer-field studio-section-label">
      <span className="layer-field-row">
        <LayerFieldLabel>{label}</LayerFieldLabel>
        <LayerFieldResetButton
          className={resetBtnClass}
          disabled={value === defaultValue}
          onReset={() => onChange(defaultValue)}
        />
      </span>
      <Select
        value={selectValue}
        onValueChange={(id) => {
          if (id === 'custom') return
          const option = TEXT_LAYER_FONT_OPTIONS.find((entry) => entry.id === id)
          if (!option) return
          ensureGoogleFontLoaded(option.googleFontsQuery)
          onChange(option.family)
        }}
      >
        <SelectTrigger className="layer-select">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TEXT_LAYER_FONT_OPTIONS.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
          <SelectItem value="custom">Custom…</SelectItem>
        </SelectContent>
      </Select>
      {selectValue === 'custom' && (
        <Input
          type="text"
          className="layer-color-field-hex"
          placeholder='e.g. "Bebas Neue", sans-serif'
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  )
}
