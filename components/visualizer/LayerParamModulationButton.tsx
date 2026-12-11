'use client'

import { useContext, useMemo, useState, type ReactNode } from 'react'
import type { LayerType, VisualizerLayer } from '@/types/layers'
import type { SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import {
  BPM_AUDIO_DRIVE,
  BPM_DIVISION_OPTIONS,
  DEFAULT_PARAM_AUDIO,
  DEFAULT_PARAM_TIMELINE,
  LAYER_EASING_LABELS,
  LAYER_EASING_OPTIONS,
  LAYER_PARAM_DRIVER_LABELS,
  layerParamSupportsSpin,
  type LayerEasingId,
  type LayerParamDriver,
  type LayerParamKey,
  type LayerParamModulation,
  type LayerParamModulations,
  type LayerParamTimelineMode,
} from '@/types/layerParamModulation'
import {
  paramModulationDriver,
  paramModulationIsDefault,
  patchSharedParamFields,
  resolveParamModulation,
  setParamModulationDriver,
  updateParamModulation,
} from '@/utils/layerParamModulation'
import { Info } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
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
import { LayerFieldLabel } from '@/components/visualizer/layerOptionsLayout'
import { ProjectBpmContext } from '@/components/visualizer/projectBpmContext'
import { EditorNavigationContext } from '@/components/editor/editorNavigationContext'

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

function formatSpinSpeed(value: number) {
  return `${value.toFixed(0)}°/s`
}

function ModField({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="layer-mod-field studio-section-label">
      <LayerFieldLabel>{label}</LayerFieldLabel>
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
        <SelectTrigger className="layer-mod-select">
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

/** Legacy full-spectrum level drive, resolved by `getAudioDriveValue`. */
const OVERALL_DRIVE_ID = 'volume'

const DRIVER_OPTIONS: LayerParamDriver[] = ['off', 'audio', 'timeline']

export function LayerParamModulationButton({
  layer,
  paramKey,
  frequencyBands,
  onPatch,
}: LayerParamModulationButtonProps) {
  const supportsSpin = layerParamSupportsSpin(paramKey)
  const projectBpm = useContext(ProjectBpmContext)
  const bpmValue = projectBpm?.value ?? 0
  const hasBpm = bpmValue > 0
  const editorNavigation = useContext(EditorNavigationContext)

  const resolved = useMemo(() => resolveParamModulation(layer, paramKey), [layer, paramKey])
  // Reset always turns animation off, so "active" means anything other than Off/defaults.
  const isActive = !paramModulationIsDefault(resolved)

  const driver = paramModulationDriver(resolved)
  const timelineSpin = supportsSpin && resolved.timeline!.mode === 'spin'
  const showShared = driver === 'audio' || (driver === 'timeline' && !timelineSpin)
  const shared = driver === 'timeline' ? resolved.timeline! : resolved.audio!

  function emitMod(patch: Partial<LayerParamModulation>) {
    onPatch(updateParamModulation(layer, paramKey, patch))
  }

  function emitFull(next: LayerParamModulation) {
    onPatch(updateParamModulation(layer, paramKey, next))
  }

  function setDriver(next: LayerParamDriver) {
    emitFull(setParamModulationDriver(resolved, next))
  }

  function setTimelineMode(mode: LayerParamTimelineMode) {
    const timeline = resolved.timeline!
    emitMod({
      timeline: {
        ...timeline,
        mode,
        enabled: true,
        spinSpeed:
          mode === 'spin' && timeline.spinSpeed === 0
            ? DEFAULT_PARAM_TIMELINE.spinSpeed
            : timeline.spinSpeed,
      },
      audio: { ...resolved.audio!, enabled: false },
    })
  }

  const drives = resolved.audio!.drives
  const bandSelected = drives.some((id) => frequencyBands.some((band) => band.id === id))
  const [bandsPicked, setBandsPicked] = useState(false)
  const bandsActive = bandSelected || bandsPicked
  const hasBands = frequencyBands.length > 0

  /** Bands trigger: reveals the band list and picks the first band (click again to clear). */
  function selectBandsTrigger() {
    if (bandsActive) {
      setBandsPicked(false)
      setDrives([])
      return
    }
    setBandsPicked(true)
    setDrives(frequencyBands[0] ? [frequencyBands[0].id] : [])
  }

  function renderPillInfo(
    label: string,
    message: string,
    action?: { label: string; onClick: () => void },
  ) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="layer-mod-info" aria-label={label}>
            <Info aria-hidden />
          </span>
        </TooltipTrigger>
        <TooltipContent side="top" className="layer-tooltip layer-mod-info-tooltip">
          <span>{message}</span>
          {action && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              appButton="layer-param-mod-open-tab"
              className="layer-mod-info-action"
              onClick={action.onClick}
            >
              {action.label}
            </Button>
          )}
        </TooltipContent>
      </Tooltip>
    )
  }

  function renderTriggerPill(
    label: string,
    active: boolean,
    onClick: () => void,
    key = label,
    adornment?: ReactNode,
    disabled = false,
  ) {
    return (
      <Badge
        key={key}
        asChild
        variant={active ? 'default' : 'outline'}
        className={cn(
          'layer-mod-band-toggle',
          active && 'layer-mod-band-toggle-active',
          disabled && 'layer-mod-band-toggle-disabled',
        )}
      >
        <button
          type="button"
          role="radio"
          aria-checked={active}
          aria-disabled={disabled || undefined}
          className={appBtn('layer-param-mod-band')}
          onClick={disabled ? undefined : onClick}
        >
          {label}
          {adornment}
        </button>
      </Badge>
    )
  }

  function setDrives(list: string[]) {
    emitMod({
      audio: { ...resolved.audio!, enabled: true, drives: list },
      timeline: { ...resolved.timeline!, enabled: false },
    })
  }

  function toggleBand(bandId: string) {
    const audio = resolved.audio!
    setBandsPicked(frequencyBands.some((band) => band.id === bandId))
    const list = audio.drives.includes(bandId) ? [] : [bandId]
    emitMod({
      audio: {
        ...audio,
        enabled: true,
        drives: list,
      },
      timeline: { ...resolved.timeline!, enabled: false },
    })
  }

  function setShared(fields: Parameters<typeof patchSharedParamFields>[1]) {
    emitFull(patchSharedParamFields(resolved, fields))
  }

  function setSharedEasing(easing: LayerEasingId) {
    setShared({
      easing,
      bezier:
        easing === 'customBezier'
          ? shared.bezier ?? DEFAULT_PARAM_AUDIO.bezier
          : undefined,
    })
  }

  function resetModulation() {
    emitFull({
      audio: { ...DEFAULT_PARAM_AUDIO, drives: [] },
      timeline: { ...DEFAULT_PARAM_TIMELINE },
    })
  }

  return (
    <div className={cn('layer-mod', isActive && 'is-active')}>
      <div className="layer-mod-driver-row">
        <div className="layer-mod-field studio-section-label">
          <LayerFieldLabel>Animation</LayerFieldLabel>
          <div className="layer-mod-bands-list" role="radiogroup" aria-label="Animation">
            {DRIVER_OPTIONS.map((option) => (
              <Badge
                key={option}
                asChild
                variant={driver === option ? 'default' : 'outline'}
                className={cn(
                  'layer-mod-band-toggle',
                  driver === option && 'layer-mod-band-toggle-active',
                )}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={driver === option}
                  className={appBtn('layer-param-mod-driver')}
                  onClick={() => setDriver(option)}
                >
                  {LAYER_PARAM_DRIVER_LABELS[option]}
                </button>
              </Badge>
            ))}
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          appButton="layer-param-mod-reset"
          className="layer-mod-reset"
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

      {driver !== 'off' && (
        <div className="layer-mod-details">
          <section className="layer-mod-section">
            {driver === 'audio' && (
              <div className="layer-mod-bands">
                <span className="studio-section-label">Audio triggers</span>
                <div className="layer-mod-bands-list" role="radiogroup" aria-label="Audio triggers">
                  {renderTriggerPill('Overall', drives.includes(OVERALL_DRIVE_ID), () => toggleBand(OVERALL_DRIVE_ID))}
                  {renderTriggerPill(
                    hasBpm ? `BPM (${bpmValue})` : 'BPM',
                    hasBpm && drives.includes(BPM_AUDIO_DRIVE),
                    () => toggleBand(BPM_AUDIO_DRIVE),
                    'BPM',
                    hasBpm
                      ? undefined
                      : renderPillInfo(
                          'BPM not set',
                          'BPM is not set. Set the project BPM in the Audio tab.',
                          editorNavigation
                            ? { label: 'Open Audio tab', onClick: editorNavigation.openAudioTab }
                            : undefined,
                        ),
                    !hasBpm,
                  )}
                  {renderTriggerPill(
                    'Bands',
                    hasBands && bandsActive,
                    selectBandsTrigger,
                    'Bands',
                    hasBands
                      ? undefined
                      : renderPillInfo(
                          'No bands set',
                          'No bands set. Add bands on the frequency spectrum graph first.',
                          editorNavigation
                            ? { label: 'Open Frequency bands', onClick: editorNavigation.openBandsTab }
                            : undefined,
                        ),
                    !hasBands,
                  )}
                </div>
                {hasBands && bandsActive && (
                  <div className="layer-mod-bands-list" role="radiogroup" aria-label="Bands">
                    {frequencyBands.map((band) =>
                      renderTriggerPill(band.name, drives.includes(band.id), () => toggleBand(band.id), band.id),
                    )}
                  </div>
                )}
                {hasBpm && resolved.audio!.drives.includes(BPM_AUDIO_DRIVE) && (
                  <div className="layer-mod-field studio-section-label">
                    <LayerFieldLabel>Time division</LayerFieldLabel>
                    <div className="layer-mod-bands-list" role="radiogroup" aria-label="Time division">
                      {BPM_DIVISION_OPTIONS.map(({ label, beats }) => {
                        const active = resolved.audio!.bpmDivision === beats
                        return (
                          <Badge
                            key={label}
                            asChild
                            variant={active ? 'default' : 'outline'}
                            className={cn('layer-mod-band-toggle', active && 'layer-mod-band-toggle-active')}
                          >
                            <button
                              type="button"
                              role="radio"
                              aria-checked={active}
                              className={appBtn('layer-param-mod-bpm-division')}
                              onClick={() =>
                                emitMod({ audio: { ...resolved.audio!, bpmDivision: beats } })
                              }
                            >
                              {label}
                            </button>
                          </Badge>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {driver === 'timeline' && supportsSpin && (
              <Label className="layer-checkbox-row-label">
                <Checkbox
                  checked={timelineSpin}
                  onCheckedChange={(checked) =>
                    setTimelineMode(checked === true ? 'spin' : 'modulate')
                  }
                />
                Continuous spin (one direction)
              </Label>
            )}

            {driver === 'timeline' && timelineSpin && (
              <div className="layer-mod-section">
                <ModField label="Spin speed">
                  <RangeWithTooltip
                    value={resolved.timeline!.spinSpeed}
                    min={-360}
                    max={360}
                    step={5}
                    format={formatSpinSpeed}
                    onChange={(spinSpeed) =>
                      emitMod({ timeline: { ...resolved.timeline!, spinSpeed } })
                    }
                  />
                </ModField>
                <p className="layer-hint">
                  Negative spins counter-clockwise. 360°/s = one full turn per second.
                </p>

                <ModField label="Delay (s)">
                  <Input
                    type="number"
                    min={0}
                    max={60}
                    step={0.1}
                    className="design-input-sm"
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
            )}

            {showShared && (
              <>
                <div className="layer-mod-section">
                  <ModField label="Change amount">
                    <RangeWithTooltip
                      value={shared.amount}
                      min={0}
                      max={2}
                      step={0.05}
                      format={formatModAmount}
                      onChange={(amount) => setShared({ amount })}
                    />
                  </ModField>

                  {driver === 'audio' && resolved.audio!.drives.includes(BPM_AUDIO_DRIVE) ? (
                    <ModField label="Offset">
                      <RangeWithTooltip
                        value={resolved.audio!.bpmOffset}
                        min={-1}
                        max={1}
                        step={0.01}
                        format={(value) => `${value > 0 ? '+' : ''}${Math.round(value * 100)}%`}
                        onChange={(bpmOffset) =>
                          emitMod({ audio: { ...resolved.audio!, bpmOffset } })
                        }
                      />
                    </ModField>
                  ) : (
                    <ModField label="Frequency">
                      <RangeWithTooltip
                        value={shared.frequency}
                        min={0.1}
                        max={8}
                        step={0.1}
                        format={formatModFrequency}
                        onChange={(frequency) => setShared({ frequency })}
                      />
                    </ModField>
                  )}
                </div>

                {!(driver === 'audio' && resolved.audio!.drives.includes(BPM_AUDIO_DRIVE)) && (
                  <Label className="layer-checkbox-row-label">
                    <Checkbox
                      checked={shared.reverse}
                      onCheckedChange={(checked) =>
                        setShared({ reverse: checked === true })
                      }
                    />
                    Reverse (up and down)
                  </Label>
                )}

                <EasingSelect
                  value={shared.easing}
                  onChange={setSharedEasing}
                />

                {shared.easing === 'customBezier' && (
                  <ModField label="Bezier (x1, y1, x2, y2)">
                    <Input
                      type="text"
                      className="design-input-sm design-input-mono"
                      value={bezierString(shared.bezier)}
                      placeholder="0.42, 0, 0.58, 1"
                      onChange={(e) =>
                        setShared({
                          easing: 'customBezier',
                          bezier: parseBezier(e.target.value) ?? shared.bezier,
                        })
                      }
                    />
                  </ModField>
                )}
              </>
            )}

            {driver === 'timeline' && !timelineSpin && (
              <>
                <div className="layer-mod-grid">
                  <ModField label="Duration (s)">
                    <Input
                      type="number"
                      min={0.1}
                      max={60}
                      step={0.1}
                      className="design-input-sm"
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
                      className="design-input-sm"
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

                <div className="layer-mod-row">
                  <Label className="layer-checkbox-row-label">
                    <Checkbox
                      checked={resolved.timeline!.loop}
                      onCheckedChange={(checked) =>
                        emitMod({ timeline: { ...resolved.timeline!, loop: checked === true } })
                      }
                    />
                    Loop
                  </Label>
                  <Label className="layer-checkbox-row-label">
                    <Checkbox
                      checked={resolved.timeline!.alternate}
                      onCheckedChange={(checked) =>
                        emitMod({
                          timeline: {
                            ...resolved.timeline!,
                            alternate: checked === true,
                          },
                        })
                      }
                    />
                    Alternate
                  </Label>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
