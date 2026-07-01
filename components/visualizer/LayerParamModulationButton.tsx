'use client'

import { useMemo, useState } from 'react'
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
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

export interface LayerParamModulationButtonProps {
  layer: VisualizerLayer
  layerType: LayerType
  paramKey: LayerParamKey
  frequencyBands: SpectrumFrequencyBand[]
  onPatch: (paramModulations: LayerParamModulations) => void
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

export function LayerParamModulationButton({
  layer,
  paramKey,
  frequencyBands,
  onPatch,
}: LayerParamModulationButtonProps) {
  const [expanded, setExpanded] = useState(false)

  const resolved = useMemo(() => resolveParamModulation(layer, paramKey), [layer, paramKey])
  const isActive = !paramModulationIsDefault(resolved)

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
    emitMod({
      audio: { ...DEFAULT_PARAM_AUDIO, drives: [] },
      timeline: { ...DEFAULT_PARAM_TIMELINE },
    })
  }

  return (
    <div className="w-full">
      <div
        className={cn(
          'w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md border border-border bg-muted/30 transition-colors',
          expanded ? 'rounded-b-none border-b-0 bg-muted/50' : '',
          isActive ? 'border-primary/25' : '',
        )}
      >
        <Button
          type="button"
          variant="ghost"
          appButton="layer-param-mod-toggle"
          className="flex-1 flex items-center gap-1.5 min-w-0 h-auto px-1 py-0.5 justify-start font-normal"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <svg
            className={[
              'layer-mod-chevron shrink-0 w-3 h-3 text-muted-foreground transition-transform duration-150',
              expanded ? 'rotate-90' : '',
            ].join(' ')}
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
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground truncate">
            {LAYER_PARAM_LABELS[paramKey]} animation
          </span>
          {isActive && (
            <Badge className="shrink-0 h-1.5 w-1.5 rounded-full p-0 bg-primary" aria-hidden="true" />
          )}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          appButton="layer-param-mod-reset"
          className="shrink-0 text-muted-foreground"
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
        <div className="px-2 py-3 space-y-3 rounded-b-md border border-t-0 border-border bg-popover">
          <section className="flex flex-col gap-2">
            <Label className="flex items-center gap-2 text-[11px] text-foreground font-normal cursor-pointer">
              <Checkbox
                checked={resolved.audio!.enabled}
                onCheckedChange={(checked) => setAudioEnabled(checked === true)}
              />
              React to audio
            </Label>

            <p className="text-[10px] text-muted-foreground/80">Audio triggers</p>
            {frequencyBands.length === 0 ? (
              <p className="text-[10px] text-muted-foreground leading-snug">
                Add bands on the frequency spectrum graph first.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1">
                {frequencyBands.map((band) => (
                  <Badge
                    key={band.id}
                    asChild
                    variant={resolved.audio!.drives.includes(band.id) ? 'default' : 'outline'}
                    className={cn(
                      'cursor-pointer text-[10px] text-muted-foreground border-border bg-accent hover:text-foreground hover:border-border/80',
                      resolved.audio!.drives.includes(band.id) &&
                        'text-[#ff9ed4] border-primary/40 bg-primary/15',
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

            <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
              <span>Change amount</span>
              <RangeWithTooltip
                value={resolved.audio!.amount}
                min={0}
                max={2}
                step={0.05}
                format={formatModAmount}
                onChange={(amount) => emitMod({ audio: { ...resolved.audio!, amount } })}
              />
            </label>

            <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
              <span>Frequency</span>
              <RangeWithTooltip
                value={resolved.audio!.frequency}
                min={0.1}
                max={8}
                step={0.1}
                format={formatModFrequency}
                onChange={(frequency) => emitMod({ audio: { ...resolved.audio!, frequency } })}
              />
            </label>

            <Label className="flex items-center gap-2 text-[11px] text-foreground font-normal cursor-pointer">
              <Checkbox
                checked={resolved.audio!.reverse}
                onCheckedChange={(checked) =>
                  emitMod({ audio: { ...resolved.audio!, reverse: checked === true } })
                }
              />
              Reverse (up and down)
            </Label>

            <div className="space-y-1">
              <p className="text-[10px] text-muted-foreground/80">Easing curve</p>
              <div className="flex flex-wrap gap-1">
                {LAYER_EASING_OPTIONS.map((easing) => (
                  <Badge
                    key={`audio-ease-${easing}`}
                    asChild
                    variant={resolved.audio!.easing === easing ? 'default' : 'outline'}
                    className={cn(
                      'cursor-pointer text-[10px] text-muted-foreground border-border bg-accent hover:text-foreground hover:border-border/80',
                      resolved.audio!.easing === easing &&
                        'text-[#ff9ed4] border-primary/40 bg-primary/15',
                    )}
                  >
                    <button
                      type="button"
                      className={appBtn('layer-param-mod-audio-easing')}
                      onClick={() => setAudioEasing(easing)}
                    >
                      {LAYER_EASING_LABELS[easing]}
                    </button>
                  </Badge>
                ))}
              </div>
            </div>

            {resolved.audio!.easing === 'customBezier' && (
              <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                <span>Bezier (x1, y1, x2, y2)</span>
                <Input
                  type="text"
                  className="font-mono text-xs normal-case tracking-normal"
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
              </label>
            )}
          </section>

          <section className="flex flex-col gap-2 pt-3 border-t border-border">
            <Label className="flex items-center gap-2 text-[11px] text-foreground font-normal cursor-pointer">
              <Checkbox
                checked={resolved.timeline!.enabled}
                onCheckedChange={(checked) => setTimelineEnabled(checked === true)}
              />
              Timed animation (no audio)
            </Label>
            <p className="text-[10px] text-muted-foreground/80 leading-snug">
              Loops over time — useful for motion without music or alongside audio.
            </p>

            <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
              <span>Change amount</span>
              <RangeWithTooltip
                value={resolved.timeline!.amount}
                min={0}
                max={2}
                step={0.05}
                format={formatModAmount}
                onChange={(amount) => emitMod({ timeline: { ...resolved.timeline!, amount } })}
              />
            </label>

            <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
              <span>Frequency</span>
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
            </label>

            <Label className="flex items-center gap-2 text-[11px] text-foreground font-normal cursor-pointer">
              <Checkbox
                checked={resolved.timeline!.reverse}
                onCheckedChange={(checked) =>
                  emitMod({ timeline: { ...resolved.timeline!, reverse: checked === true } })
                }
              />
              Reverse (up and down)
            </Label>

            <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
              <span>Duration (s)</span>
              <Input
                type="number"
                min={0.1}
                max={60}
                step={0.1}
                className="normal-case tracking-normal text-xs"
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
            </label>

            <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
              <span>Delay (s)</span>
              <Input
                type="number"
                min={0}
                max={60}
                step={0.1}
                className="normal-case tracking-normal text-xs"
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
            </label>

            <div className="space-y-1">
              <p className="text-[10px] text-muted-foreground/80">Easing curve</p>
              <div className="flex flex-wrap gap-1">
                {LAYER_EASING_OPTIONS.map((easing) => (
                  <Badge
                    key={`timeline-ease-${easing}`}
                    asChild
                    variant={resolved.timeline!.easing === easing ? 'default' : 'outline'}
                    className={cn(
                      'cursor-pointer text-[10px] text-muted-foreground border-border bg-accent hover:text-foreground hover:border-border/80',
                      resolved.timeline!.easing === easing &&
                        'text-[#ff9ed4] border-primary/40 bg-primary/15',
                    )}
                  >
                    <button
                      type="button"
                      className={appBtn('layer-param-mod-timeline-easing')}
                      onClick={() => setTimelineEasing(easing)}
                    >
                      {LAYER_EASING_LABELS[easing]}
                    </button>
                  </Badge>
                ))}
              </div>
            </div>

            {resolved.timeline!.easing === 'customBezier' && (
              <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                <span>Bezier (x1, y1, x2, y2)</span>
                <Input
                  type="text"
                  className="font-mono text-xs normal-case tracking-normal"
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
              </label>
            )}

            <div className="flex flex-col gap-2">
              <Label className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-normal cursor-pointer">
                <Checkbox
                  checked={resolved.timeline!.loop}
                  onCheckedChange={(checked) =>
                    emitMod({ timeline: { ...resolved.timeline!, loop: checked === true } })
                  }
                />
                Loop
              </Label>
              <Label className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-normal cursor-pointer">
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
  )
}
