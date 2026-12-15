'use client'

import { useId, type ReactNode } from 'react'

/** Inner spacing for a single parameter row (slider + optional animation). */
export const layerParamGroupClassName = 'layer-param-group'

/** Expanded layer inspector surface — follows the active account theme. */
export const studioLayerOptionsSurfaceClassName = 'layer-options-surface'

/**
 * Titled group of related layer options (e.g. Font, Outline). Renders as one direct child of
 * the layer options body, which spaces groups with `gap`; the group spaces its own fields the
 * same way.
 */
export function LayerOptionsGroup({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId()
  return (
    <section className="layer-options-group" aria-labelledby={titleId}>
      <h4 id={titleId} className="layer-options-group-title studio-section-label">
        {title}
      </h4>
      {children}
    </section>
  )
}

/** Text label shown at the start of a layer field row, with an optional inline value. */
export function LayerFieldLabel({ children, value }: { children: ReactNode; value?: ReactNode }) {
  return (
    <span className="option-label">
      {children}
      {value !== undefined ? (
        <span className="layer-field-value" aria-hidden="true">
          {' '}
          {value}
        </span>
      ) : null}
    </span>
  )
}

/** The ↺ button that resets a layer field to its default value. */
export function LayerFieldResetButton({
  className,
  disabled,
  title = 'Reset to default',
  onReset,
}: {
  className: string
  disabled: boolean
  title?: string
  onReset: () => void
}) {
  return (
    <button
      type="button"
      className={className}
      title={title}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation()
        onReset()
      }}
    >
      ↺
    </button>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Class names for layer field components (used by layer settings)
// ─────────────────────────────────────────────────────────────────────────────

/** Color field container. */
export const layerColorFieldClassName = 'layer-color-field studio-section-label'

/** Color field label row (with reset). */
export const layerColorFieldLabelClassName = 'layer-color-field-label'

/** Color field input row (swatch + hex). */
export const layerColorFieldRowClassName = 'layer-color-field-row'

/** Color swatch input. */
export const layerColorFieldSwatchClassName = 'layer-color-field-swatch'

/** Hex input in color field. */
export const layerColorFieldHexClassName = 'layer-color-field-hex'

/** Checkbox label. */
export const layerCheckboxLabelClassName = 'layer-checkbox-row-label'
