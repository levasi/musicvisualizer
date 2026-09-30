'use client'

import { Separator } from '@/components/ui/separator'

/** Inner spacing for a single parameter row (slider + optional animation). */
export const layerParamGroupClassName = 'layer-param-group'

/** Spacing for non-grouped option blocks (fit, color, upload meta). */
export const layerOptionsSectionClassName = 'layer-options-section'

/** Expanded layer inspector surface — follows the active account theme. */
export const studioLayerOptionsSurfaceClassName = 'layer-options-surface'

/** Stack parameter groups with a single hairline between each — no double borders. */
export function layerOptionsDivideStackClassName(_studio = false) {
  return 'layer-options-divide'
}

/** Full-bleed rule between layer option sections (counteracts panel `p-3`). */
export function LayerOptionsSeparator({ studio: _studio = false }: { studio?: boolean }) {
  return (
    <div className="layer-options-sep" aria-hidden>
      <Separator />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// BEM class names for layer field components (used by layer settings)
// ─────────────────────────────────────────────────────────────────────────────

/** Color field container. */
export const layerColorFieldClassName = 'layer-color-field studio-section-label'

/** Color field label row (with reset). */
export const layerColorFieldLabelClassName = 'layer-color-field__label'

/** Color field input row (swatch + hex). */
export const layerColorFieldRowClassName = 'layer-color-field__row'

/** Color swatch input. */
export const layerColorFieldSwatchClassName = 'layer-color-field__swatch'

/** Hex input in color field. */
export const layerColorFieldHexClassName = 'layer-color-field__hex'

/** Upload zone container (alias used by LayersPanel drop targets). */
export const layerUploadZoneClassName = 'layer-dropzone'

/** Upload zone preview area. */
export const layerUploadZonePreviewClassName = 'layer-dropzone__preview'

/** Upload zone empty state. */
export const layerUploadZoneEmptyClassName = 'layer-dropzone__empty'

/** Upload zone footer / actions. */
export const layerUploadZoneFooterClassName = 'layer-dropzone__actions'

/** Checkbox row. */
export const layerCheckboxRowClassName = 'layer-checkbox-row'

/** Checkbox label. */
export const layerCheckboxLabelClassName = 'layer-checkbox-row__label'
