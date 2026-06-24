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
        className={[
          'w-full flex items-center justify-between gap-2 px-1 py-1 rounded-md border border-white/5 bg-white/[0.02] transition-colors',
          expanded ? 'rounded-b-none border-b-0 bg-white/[0.04]' : '',
          isActive ? 'border-[#ff2d95]/25' : '',
        ].join(' ')}
      >
        <button
          type="button"
          className="flex-1 flex items-center gap-1.5 min-w-0 px-1 py-0.5 rounded text-left hover:bg-white/5 transition-colors"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <svg
            className={[
              'layer-mod-chevron shrink-0 w-3 h-3 text-gray-500 transition-transform duration-150',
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
          <span className="text-[10px] uppercase tracking-wider text-gray-500 truncate">
            {LAYER_PARAM_LABELS[paramKey]} animation
          </span>
          {isActive && (
            <span
              className="shrink-0 w-1.5 h-1.5 rounded-full bg-[#ff2d95]"
              aria-hidden="true"
            />
          )}
        </button>
        <button
          type="button"
          className="shrink-0 w-6 h-6 flex items-center justify-center rounded text-sm leading-none text-gray-500 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-25 disabled:pointer-events-none"
          title="Reset animation"
          disabled={!isActive}
          onClick={(e) => {
            e.stopPropagation()
            resetModulation()
          }}
        >
          ↺
        </button>
      </div>

      {expanded && (
        <div className="px-2 py-3 space-y-3 rounded-b-md border border-t-0 border-white/10 bg-[#0e0e14]">
          <section className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                className="accent-[#ff2d95] w-3.5 h-3.5"
                checked={resolved.audio!.enabled}
                onChange={(e) => setAudioEnabled(e.target.checked)}
              />
              React to audio
            </label>

            <p className="text-[10px] text-gray-600">Audio triggers</p>
            {frequencyBands.length === 0 ? (
              <p className="text-[10px] text-gray-500 leading-snug">
                Add bands on the frequency spectrum graph first.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1">
                {frequencyBands.map((band) => (
                  <button
                    key={band.id}
                    type="button"
                    className={[
                      'px-2 py-0.5 rounded text-[10px] text-gray-500 border border-white/10 bg-white/5 hover:text-gray-200 hover:border-white/20 transition-colors',
                      resolved.audio!.drives.includes(band.id)
                        ? 'text-[#ff9ed4] border-[#ff2d95]/40 bg-[#ff2d95]/15'
                        : '',
                    ].join(' ')}
                    onClick={() => toggleBand(band.id)}
                  >
                    {band.name}
                  </button>
                ))}
              </div>
            )}

            <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-gray-500">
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

            <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-gray-500">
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

            <label className="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                className="accent-[#ff2d95] w-3.5 h-3.5"
                checked={resolved.audio!.reverse}
                onChange={(e) =>
                  emitMod({ audio: { ...resolved.audio!, reverse: e.target.checked } })
                }
              />
              Reverse (up and down)
            </label>

            <div className="space-y-1">
              <p className="text-[10px] text-gray-600">Easing curve</p>
              <div className="flex flex-wrap gap-1">
                {LAYER_EASING_OPTIONS.map((easing) => (
                  <button
                    key={`audio-ease-${easing}`}
                    type="button"
                    className={[
                      'px-2 py-0.5 rounded text-[10px] text-gray-500 border border-white/10 bg-white/5 hover:text-gray-200 hover:border-white/20 transition-colors',
                      resolved.audio!.easing === easing
                        ? 'text-[#ff9ed4] border-[#ff2d95]/40 bg-[#ff2d95]/15'
                        : '',
                    ].join(' ')}
                    onClick={() => setAudioEasing(easing)}
                  >
                    {LAYER_EASING_LABELS[easing]}
                  </button>
                ))}
              </div>
            </div>

            {resolved.audio!.easing === 'customBezier' && (
              <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-gray-500">
                <span>Bezier (x1, y1, x2, y2)</span>
                <input
                  type="text"
                  className="input-field font-mono text-xs normal-case tracking-normal"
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

          <section className="flex flex-col gap-2 pt-3 border-t border-white/5">
            <label className="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                className="accent-[#ff2d95] w-3.5 h-3.5"
                checked={resolved.timeline!.enabled}
                onChange={(e) => setTimelineEnabled(e.target.checked)}
              />
              Timed animation (no audio)
            </label>
            <p className="text-[10px] text-gray-600 leading-snug">
              Loops over time — useful for motion without music or alongside audio.
            </p>

            <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-gray-500">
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

            <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-gray-500">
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

            <label className="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                className="accent-[#ff2d95] w-3.5 h-3.5"
                checked={resolved.timeline!.reverse}
                onChange={(e) =>
                  emitMod({ timeline: { ...resolved.timeline!, reverse: e.target.checked } })
                }
              />
              Reverse (up and down)
            </label>

            <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-gray-500">
              <span>Duration (s)</span>
              <input
                type="number"
                min={0.1}
                max={60}
                step={0.1}
                className="input-field normal-case tracking-normal text-xs"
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

            <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-gray-500">
              <span>Delay (s)</span>
              <input
                type="number"
                min={0}
                max={60}
                step={0.1}
                className="input-field normal-case tracking-normal text-xs"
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
              <p className="text-[10px] text-gray-600">Easing curve</p>
              <div className="flex flex-wrap gap-1">
                {LAYER_EASING_OPTIONS.map((easing) => (
                  <button
                    key={`timeline-ease-${easing}`}
                    type="button"
                    className={[
                      'px-2 py-0.5 rounded text-[10px] text-gray-500 border border-white/10 bg-white/5 hover:text-gray-200 hover:border-white/20 transition-colors',
                      resolved.timeline!.easing === easing
                        ? 'text-[#ff9ed4] border-[#ff2d95]/40 bg-[#ff2d95]/15'
                        : '',
                    ].join(' ')}
                    onClick={() => setTimelineEasing(easing)}
                  >
                    {LAYER_EASING_LABELS[easing]}
                  </button>
                ))}
              </div>
            </div>

            {resolved.timeline!.easing === 'customBezier' && (
              <label className="flex flex-col gap-0.5 text-[10px] uppercase tracking-wider text-gray-500">
                <span>Bezier (x1, y1, x2, y2)</span>
                <input
                  type="text"
                  className="input-field font-mono text-xs normal-case tracking-normal"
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
              <label className="flex items-center gap-1.5 text-[10px] text-gray-400 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-[#ff2d95] w-3 h-3"
                  checked={resolved.timeline!.loop}
                  onChange={(e) =>
                    emitMod({ timeline: { ...resolved.timeline!, loop: e.target.checked } })
                  }
                />
                Loop
              </label>
              <label className="flex items-center gap-1.5 text-[10px] text-gray-400 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-[#ff2d95] w-3 h-3"
                  checked={resolved.timeline!.alternate}
                  onChange={(e) =>
                    emitMod({ timeline: { ...resolved.timeline!, alternate: e.target.checked } })
                  }
                />
                Alternate
              </label>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
