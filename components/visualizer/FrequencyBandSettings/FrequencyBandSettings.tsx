'use client'

import type React from 'react'
import { useMemo } from 'react'
import {
  clampSpectrumHz,
  hzRangeFromLogCenter,
  logCenterFromHzRange,
  MAX_BAND_HOLD_MS,
  MAX_BAND_SENSITIVITY,
  MAX_BAND_THRESHOLD,
  MAX_SPECTRUM_BAND_HALF_WIDTH_LOG,
  MIN_BAND_HOLD_MS,
  MIN_BAND_SENSITIVITY,
  MIN_BAND_THRESHOLD,
  MIN_SPECTRUM_BAND_HALF_WIDTH_LOG,
  normalizeSpectrumBand,
  snapSpectrumDragHz,
  SPECTRUM_BAND_PRESETS,
  spectrumBandWidthPercent,
} from '@/features/audio/frequencySpectrum'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { LAYER_TYPE_LABELS, type VisualizerLayer } from '@/types/layers'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Label } from '@/components/ui/label'
import { toColorInputValue } from '@/utils/colorInput'
import { cn } from '@/lib/utils'
import styles from './FrequencyBandSettings.module.scss'

/** Accepts "440", "440 Hz", "2.5k", "2.5 kHz". */
function parseBandHzInput(raw: string): number | null {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, '')
  if (!normalized) return null

  const kHzMatch = normalized.match(/^([\d.]+)k(hz)?$/)
  if (kHzMatch) {
    const value = Number(kHzMatch[1])
    return Number.isFinite(value) ? value * 1000 : null
  }

  const hzMatch = normalized.match(/^([\d.]+)(hz)?$/)
  if (hzMatch) {
    const value = Number(hzMatch[1])
    return Number.isFinite(value) ? value : null
  }

  const value = Number(normalized)
  return Number.isFinite(value) ? value : null
}

/** Linear value ↔ slider position (0–1). */
function toT(value: number, min: number, max: number) {
  return (value - min) / (max - min)
}
function fromT(t: number, min: number, max: number) {
  return min + t * (max - min)
}

/** Band width uses a log slider so narrow widths stay easy to tune. */
function widthToT(halfWidthLog: number) {
  return Math.log(halfWidthLog / MIN_SPECTRUM_BAND_HALF_WIDTH_LOG)
    / Math.log(MAX_SPECTRUM_BAND_HALF_WIDTH_LOG / MIN_SPECTRUM_BAND_HALF_WIDTH_LOG)
}
function widthFromT(t: number) {
  return MIN_SPECTRUM_BAND_HALF_WIDTH_LOG
    * (MAX_SPECTRUM_BAND_HALF_WIDTH_LOG / MIN_SPECTRUM_BAND_HALF_WIDTH_LOG) ** t
}

/** True when any string value in `value` equals `bandId` exactly. */
function referencesBand(value: unknown, bandId: string): boolean {
  if (value === bandId) return true
  if (value && typeof value === 'object') {
    return Object.values(value).some((entry) => referencesBand(entry, bandId))
  }
  return false
}

/** Layers whose settings reference the band id (audio drives, shader uniforms…). */
function layersUsingBand(layers: VisualizerLayer[], bandId: string) {
  return layers.filter((layer) => referencesBand(layer, bandId))
}

/** Setting name on top, its controls on a full-width line below. */
function BandRow({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor?: string
  children: React.ReactNode
}) {
  return (
    <div className={styles.controlRow}>
      <Label htmlFor={htmlFor} className={styles.controlLabel}>
        {label}
      </Label>
      <div className={styles.controlBody}>{children}</div>
    </div>
  )
}

function BandSliderRow({
  id,
  label,
  t,
  onT,
  valueText,
}: {
  id: string
  label: string
  t: number
  onT: (t: number) => void
  valueText: string
}) {
  return (
    <BandRow label={label} htmlFor={id}>
      <Slider
        id={id}
        className={styles.slider}
        min={0}
        max={100}
        step={1}
        value={[Math.round(Math.max(0, Math.min(1, t)) * 100)]}
        onValueChange={(value) => onT((value[0] ?? 0) / 100)}
        aria-label={label}
      />
      <span className={styles.controlValue}>{valueText}</span>
    </BandRow>
  )
}

/** Uncontrolled text field: commits on Enter / blur, Escape restores the current value. */
function BandTextInput<T>({
  id,
  label,
  value,
  hz = false,
  parse,
  onCommit,
}: {
  id: string
  label: string
  value: string
  /** Numeric Hz field (decimal keyboard, tabular digits). */
  hz?: boolean
  parse: (raw: string) => T | null
  onCommit: (value: T) => void
}) {
  const commit = (input: HTMLInputElement) => {
    const parsed = parse(input.value)
    if (parsed == null) input.value = value
    else onCommit(parsed)
  }
  return (
    <input
      key={value}
      id={id}
      type="text"
      inputMode={hz ? 'decimal' : undefined}
      aria-label={label}
      defaultValue={value}
      className={hz ? cn(styles.bandInput, styles.bandInputTabular) : styles.bandInput}
      onBlur={(e) => commit(e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          e.currentTarget.blur()
        } else if (e.key === 'Escape') {
          e.preventDefault()
          e.currentTarget.value = value
          e.currentTarget.blur()
        }
      }}
    />
  )
}

const parseName = (raw: string) => raw.trim() || null
const parseHz = (raw: string) => {
  const hz = parseBandHzInput(raw)
  return hz == null ? null : Math.round(clampSpectrumHz(hz))
}

export interface FrequencyBandSettingsProps {
  band: SpectrumFrequencyBand
  /** Project layers, used to show which layers react to the band. */
  layers?: VisualizerLayer[]
  onPatch: (patch: Partial<SpectrumFrequencyBand>) => void
}

/** Per-band settings form (preset, name, frequency, range, hit tuning, colour, mute/solo). */
export function FrequencyBandSettings({
  band: rawBand,
  layers = [],
  onPatch,
}: FrequencyBandSettingsProps) {
  const band = normalizeSpectrumBand(rawBand)
  const range = hzRangeFromLogCenter(band.centerHz, band.halfWidthLog)
  const usedBy = useMemo(() => layersUsingBand(layers, band.id), [layers, band.id])

  return (
    <div className={styles.controls}>
      <BandRow label="Preset">
        <div className={styles.bandPresets}>
          {SPECTRUM_BAND_PRESETS.map((preset) => (
            <Button
              key={preset.name}
              type="button"
              variant="outline"
              size="xs"
              onClick={() =>
                onPatch({
                  name: preset.name,
                  ...logCenterFromHzRange(preset.lowHz, preset.highHz),
                  threshold: preset.threshold,
                  holdMs: preset.holdMs,
                })
              }
            >
              {preset.name}
            </Button>
          ))}
        </div>
      </BandRow>

      <BandRow label="Name" htmlFor={`band-name-${band.id}`}>
        <BandTextInput
          id={`band-name-${band.id}`}
          label="Band name"
          value={band.name}
          parse={parseName}
          onCommit={(name) => onPatch({ name })}
        />
      </BandRow>

      <BandRow label="Frequency" htmlFor={`band-hz-${band.id}`}>
        <BandTextInput
          id={`band-hz-${band.id}`}
          label="Band center frequency"
          value={String(band.centerHz)}
          hz
          parse={parseHz}
          onCommit={(hz) =>
            onPatch({ centerHz: snapSpectrumDragHz(hz) })
          }
        />
        <span className={styles.controlValue}>Hz</span>
      </BandRow>

      <BandRow label="Range" htmlFor={`band-low-${band.id}`}>
        <BandTextInput
          id={`band-low-${band.id}`}
          label="Band low frequency"
          value={String(Math.round(range.lowHz))}
          hz
          parse={parseHz}
          onCommit={(lowHz) =>
            onPatch(logCenterFromHzRange(lowHz, range.highHz))
          }
        />
        <span className={styles.bandRangeText} aria-hidden>–</span>
        <BandTextInput
          id={`band-high-${band.id}`}
          label="Band high frequency"
          value={String(Math.round(range.highHz))}
          hz
          parse={parseHz}
          onCommit={(highHz) =>
            onPatch(logCenterFromHzRange(range.lowHz, highHz))
          }
        />
        <span className={styles.bandRangeText}>Hz</span>
      </BandRow>

      <BandSliderRow
        id={`band-width-${band.id}`}
        label="Width"
        t={widthToT(band.halfWidthLog)}
        onT={(t) => onPatch({ halfWidthLog: widthFromT(t) })}
        valueText={`${spectrumBandWidthPercent(band.halfWidthLog).toFixed(1)}%`}
      />
      <BandSliderRow
        id={`band-sensitivity-${band.id}`}
        label="Sensitivity"
        t={toT(band.sensitivity, MIN_BAND_SENSITIVITY, MAX_BAND_SENSITIVITY)}
        onT={(t) =>
          onPatch({ sensitivity: fromT(t, MIN_BAND_SENSITIVITY, MAX_BAND_SENSITIVITY) })
        }
        valueText={`${band.sensitivity.toFixed(2)}×`}
      />
      <BandSliderRow
        id={`band-threshold-${band.id}`}
        label="Hit threshold"
        t={toT(band.threshold, MIN_BAND_THRESHOLD, MAX_BAND_THRESHOLD)}
        onT={(t) => onPatch({ threshold: fromT(t, MIN_BAND_THRESHOLD, MAX_BAND_THRESHOLD) })}
        valueText={`${Math.round(band.threshold * 100)}%`}
      />
      <BandSliderRow
        id={`band-hold-${band.id}`}
        label="Hold"
        t={toT(band.holdMs, MIN_BAND_HOLD_MS, MAX_BAND_HOLD_MS)}
        onT={(t) =>
          onPatch({ holdMs: Math.round(fromT(t, MIN_BAND_HOLD_MS, MAX_BAND_HOLD_MS)) })
        }
        valueText={`${band.holdMs} ms`}
      />

      <BandRow label="Colour" htmlFor={`band-color-${band.id}`}>
        <input
          id={`band-color-${band.id}`}
          type="color"
          className={styles.bandColor}
          value={toColorInputValue(band.color, '#888888')}
          onChange={(e) => onPatch({ color: e.target.value })}
        />
        {band.color ? (
          <Button type="button" variant="ghost" size="xs" onClick={() => onPatch({ color: '' })}>
            Use theme
          </Button>
        ) : null}
      </BandRow>

      <BandRow label="Playback">
        <Button
          type="button"
          variant={band.muted ? 'default' : 'outline'}
          size="xs"
          aria-pressed={band.muted}
          onClick={() => onPatch({ muted: !band.muted })}
        >
          Mute
        </Button>
        <Button
          type="button"
          variant={band.solo ? 'default' : 'outline'}
          size="xs"
          aria-pressed={band.solo}
          onClick={() => onPatch({ solo: !band.solo })}
        >
          Solo
        </Button>
      </BandRow>

      <BandRow label="Used by">
        <span className={styles.bandUsage}>
          {usedBy.length
            ? usedBy.map((layer) => LAYER_TYPE_LABELS[layer.type] ?? layer.type).join(', ')
            : 'No layers yet'}
        </span>
      </BandRow>
    </div>
  )
}
