'use client'

import { useMemo, useState, type ReactNode } from 'react'
import type { LayerType, VisualizerLayer } from '@/types/layers'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import {
  DEFAULT_PARAM_AUDIO,
  DEFAULT_PARAM_TIMELINE,
  LAYER_EASING_LABELS,
  LAYER_EASING_OPTIONS,
  LAYER_PARAM_LABELS,
  type LayerEasingId,
  type LayerParamKey,
  type LayerParamModulation,
  type LayerParamModulations,
} from '@/types/layerParamModulation'
import {
  paramModulationEquals,
  paramModulationIsDefault,
  resolveParamModulation,
  updateParamModulation,
} from '@/utils/layerParamModulation'
import { RangeWithTooltip } from '@/components/visualizer/RangeWithTooltip'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

export interface LayerParamModulationButtonProps {
  layer: VisualizerLayer
  layerType: LayerType
  paramKey: LayerParamKey
  frequencyBands: SpectrumFrequencyBand[]
  onPatch: (paramModulations: LayerParamModulations) => void
  baselineLayer?: VisualizerLayer
  /** Nested inside {@link LayerParamWithAnimation} — flatter chrome, no outer border. */
  grouped?: boolean
}

function parseBezier(input: string): [number, number, number, number] | undefined {
  const parts = input.split(/[\s,]+/).map(Number).filter((n) => !Number.isNaN(n))
  if (parts.length !== 4) return undefined
  return [parts[0]!, parts[1]!, parts[2]!, parts[3]!]
}

function bezierString(bezier?: [number, number, number, number]) {
  return bezier?.join(', ') ?? '0, 0, 0.58, 1'
}

function formatModAmount(value: number) {
  return value.toFixed(2)
}

function formatModFrequency(value: number) {
  return value.toFixed(1)
}

function ModField({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="layer-mod__field studio-section-label">
      <span>{label}</span>
      {children}
    </label>
  )
}

function EasingSelect({
  value,
  onChange,
}: {
  value: LayerEasingId
  onChange: (easing: LayerEasingId) => void
}) {
  return (
    <ModField label="Easing curve">
      <Select value={value} onValueChange={(next) => onChange(next as LayerEasingId)}>
        <SelectTrigger className="layer-mod__select">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LAYER_EASING_OPTIONS.map((easing) => (
            <SelectItem key={easing} value={easing}>
              {LAYER_EASING_LABELS[easing]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </ModField>
  )
}

export function LayerParamModulationButton({
  layer,
  paramKey,
  frequencyBands,
  onPatch,
  baselineLayer,
  grouped = false,
}: LayerParamModulationButtonProps) {
  const [expanded, setExpanded] = useState(false)

  const resolved = useMemo(() => resolveParamModulation(layer, paramKey), [layer, paramKey])
  const baselineResolved = useMemo(
    () => (baselineLayer ? resolveParamModulation(baselineLayer, paramKey) : null),
    [baselineLayer, paramKey],
  )
  const isActive = baselineResolved
    ? !paramModulationEquals(resolved, baselineResolved)
    : !paramModulationIsDefault(resolved)

  function emitMod(patch: Partial<LayerParamModulation>) {
    onPatch(updateParamModulation(layer, paramKey, patch))
  }

  function toggleBand(bandId: string) {
    const audio = resolved.audio!
    const list = [...audio.drives]
    const idx = list.indexOf(bandId)
    if (idx >= 0) list.splice(idx, 1)
    else list.push(bandId)
    emitMod({
      audio: {
        ...audio,
        enabled: list.length > 0 ? true : audio.enabled,
        drives: list,
      },
    })
  }

  function setAudioEnabled(enabled: boolean) {
    emitMod({ audio: { ...resolved.audio!, enabled } })
  }

  function setTimelineEnabled(enabled: boolean) {
    emitMod({ timeline: { ...resolved.timeline!, enabled } })
  }

  function setAudioEasing(easing: LayerEasingId) {
    const audio = resolved.audio!
    emitMod({
      audio: {
        ...audio,
        easing,
        bezier:
          easing === 'customBezier' ? audio.bezier ?? DEFAULT_PARAM_AUDIO.bezier : undefined,
      },
    })
  }

  function setTimelineEasing(easing: LayerEasingId) {
    const timeline = resolved.timeline!
    emitMod({
      timeline: {
        ...timeline,
        easing,
        bezier:
          easing === 'customBezier'
            ? timeline.bezier ?? DEFAULT_PARAM_TIMELINE.bezier
            : undefined,
      },
    })
  }

  function resetModulation() {
    if (baselineResolved) {
      emitMod(baselineResolved)
      return
    }
    emitMod({
      audio: { ...DEFAULT_PARAM_AUDIO, drives: [] },
      timeline: { ...DEFAULT_PARAM_TIMELINE },
    })
  }

  return (
    <div className={cn('layer-mod', grouped && 'layer-mod--grouped')}>
      <div
        className={cn(
          'layer-mod__inner',
          grouped && 'layer-mod__inner--grouped',
          grouped && isActive && 'is-active',
        )}
      >
        <div
          className={cn(
            'layer-mod__header',
            grouped ? 'layer-mod__header--flat' : 'layer-mod__header--boxed',
            !grouped && expanded && 'is-expanded',
            !grouped && isActive && 'is-active',
          )}
        >
          <Button
            type="button"
            variant="ghost"
            appButton="layer-param-mod-toggle"
            className="layer-mod__toggle"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <svg
              className={cn(
                'layer-mod__chevron',
                expanded && 'is-expanded',
              )}
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.168 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z"
                clipRule="evenodd"
              />
            </svg>
            <span className="layer-mod__label studio-section-label">
              {LAYER_PARAM_LABELS[paramKey]} animation
            </span>
            {isActive && (
              <Badge className="layer-mod__dot" aria-hidden="true" />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            appButton="layer-param-mod-reset"
            className="layer-mod__reset"
            title="Reset animation"
            disabled={!isActive}
            onClick={(e) => {
              e.stopPropagation()
              resetModulation()
            }}
          >
            ↺
          </Button>
        </div>

        {expanded && (
          <div
            className={cn(
              'layer-mod__body',
              grouped ? 'layer-mod__body--flat' : 'layer-mod__body--boxed',
            )}
          >
            <section className="layer-mod__section">
              <Label className="layer-checkbox-row__label">
                <Checkbox
                  checked={resolved.audio!.enabled}
                  onCheckedChange={(checked) => setAudioEnabled(checked === true)}
                />
                React to audio
              </Label>

              <div className="layer-mod__bands">
                <p className="studio-section-label">Audio triggers</p>
                {frequencyBands.length === 0 ? (
                  <p className="studio-section-label">
                    Add bands on the frequency spectrum graph first.
                  </p>
                ) : (
                  <div className="layer-mod__bands-list">
                    {frequencyBands.map((band) => (
                      <Badge
                        key={band.id}
                        asChild
                        variant={resolved.audio!.drives.includes(band.id) ? 'default' : 'outline'}
                        className={cn(
                          'layer-mod__band-toggle',
                          resolved.audio!.drives.includes(band.id) && 'layer-mod__band-toggle--active',
                        )}
                      >
                        <button
                          type="button"
                          className={appBtn('layer-param-mod-band')}
                          onClick={() => toggleBand(band.id)}
                        >
                          {band.name}
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="layer-mod__section">
                <ModField label="Change amount">
                  <RangeWithTooltip
                    value={resolved.audio!.amount}
                    min={0}
                    max={2}
                    step={0.05}
                    format={formatModAmount}
                    onChange={(amount) => emitMod({ audio: { ...resolved.audio!, amount } })}
                  />
                </ModField>

                <ModField label="Frequency">
                  <RangeWithTooltip
                    value={resolved.audio!.frequency}
                    min={0.1}
                    max={8}
                    step={0.1}
                    format={formatModFrequency}
                    onChange={(frequency) => emitMod({ audio: { ...resolved.audio!, frequency } })}
                  />
                </ModField>
              </div>

              <Label className="layer-checkbox-row__label">
                <Checkbox
                  checked={resolved.audio!.reverse}
                  onCheckedChange={(checked) =>
                    emitMod({ audio: { ...resolved.audio!, reverse: checked === true } })
                  }
                />
                Reverse (up and down)
              </Label>

              <EasingSelect
                value={resolved.audio!.easing}
                onChange={setAudioEasing}
              />

              {resolved.audio!.easing === 'customBezier' && (
                <ModField label="Bezier (x1, y1, x2, y2)">
                  <Input
                    type="text"
                    className="design-input--sm design-input--mono"
                    value={bezierString(resolved.audio!.bezier)}
                    placeholder="0, 0, 0.58, 1"
                    onChange={(e) =>
                      emitMod({
                        audio: {
                          ...resolved.audio!,
                          easing: 'customBezier',
                          bezier: parseBezier(e.target.value) ?? resolved.audio!.bezier,
                        },
                      })
                    }
                  />
                </ModField>
              )}
            </section>

            <section className="layer-mod__section">
              <Label className="layer-checkbox-row__label">
                <Checkbox
                  checked={resolved.timeline!.enabled}
                  onCheckedChange={(checked) => setTimelineEnabled(checked === true)}
                />
                Timed animation (no audio)
              </Label>
              <p className="studio-section-label">
                Loops over time — useful for motion without music or alongside audio.
              </p>

              <div className="layer-mod__section">
                <ModField label="Change amount">
                  <RangeWithTooltip
                    value={resolved.timeline!.amount}
                    min={0}
                    max={2}
                    step={0.05}
                    format={formatModAmount}
                    onChange={(amount) => emitMod({ timeline: { ...resolved.timeline!, amount } })}
                  />
                </ModField>

                <ModField label="Frequency">
                  <RangeWithTooltip
                    value={resolved.timeline!.frequency}
                    min={0.1}
                    max={8}
                    step={0.1}
                    format={formatModFrequency}
                    onChange={(frequency) =>
                      emitMod({ timeline: { ...resolved.timeline!, frequency } })
                    }
                  />
                </ModField>
              </div>

              <Label className="layer-checkbox-row__label">
                <Checkbox
                  checked={resolved.timeline!.reverse}
                  onCheckedChange={(checked) =>
                    emitMod({ timeline: { ...resolved.timeline!, reverse: checked === true } })
                  }
                />
                Reverse (up and down)
              </Label>

              <div className="layer-mod__grid">
                <ModField label="Duration (s)">
                  <Input
                    type="number"
                    min={0.1}
                    max={60}
                    step={0.1}
                    className="design-input--sm"
                    value={resolved.timeline!.duration}
                    onChange={(e) =>
                      emitMod({
                        timeline: {
                          ...resolved.timeline!,
                          duration: Math.max(0.1, Number(e.target.value)),
                        },
                      })
                    }
                  />
                </ModField>

                <ModField label="Delay (s)">
                  <Input
                    type="number"
                    min={0}
                    max={60}
                    step={0.1}
                    className="design-input--sm"
                    value={resolved.timeline!.delay}
                    onChange={(e) =>
                      emitMod({
                        timeline: {
                          ...resolved.timeline!,
                          delay: Math.max(0, Number(e.target.value)),
                        },
                      })
                    }
                  />
                </ModField>
              </div>

              <EasingSelect
                value={resolved.timeline!.easing}
                onChange={setTimelineEasing}
              />

              {resolved.timeline!.easing === 'customBezier' && (
                <ModField label="Bezier (x1, y1, x2, y2)">
                  <Input
                    type="text"
                    className="design-input--sm design-input--mono"
                    value={bezierString(resolved.timeline!.bezier)}
                    placeholder="0.42, 0, 0.58, 1"
                    onChange={(e) =>
                      emitMod({
                        timeline: {
                          ...resolved.timeline!,
                          easing: 'customBezier',
                          bezier: parseBezier(e.target.value) ?? resolved.timeline!.bezier,
                        },
                      })
                    }
                  />
                </ModField>
              )}

              <div className="layer-mod__row">
                <Label className="layer-checkbox-row__label">
                  <Checkbox
                    checked={resolved.timeline!.loop}
                    onCheckedChange={(checked) =>
                      emitMod({ timeline: { ...resolved.timeline!, loop: checked === true } })
                    }
                  />
                  Loop
                </Label>
                <Label className="layer-checkbox-row__label">
                  <Checkbox
                    checked={resolved.timeline!.alternate}
                    onCheckedChange={(checked) =>
                      emitMod({ timeline: { ...resolved.timeline!, alternate: checked === true } })
                    }
                  />
                  Alternate
                </Label>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
