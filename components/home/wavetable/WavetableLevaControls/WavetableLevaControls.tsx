'use client'

import { LevaPanel, button, useControls, useCreateStore } from 'leva'
import { useEffect, useRef, useState } from 'react'
import {
  buildLevaStoreValues,
  type HeroBackgroundMode,
  type WavetableParams,
} from '@/components/home/wavetable/wavetableBackgroundTypes'
import {
  MAX_ZOOM,
  MIN_ZOOM,
  type SpectrogramParams,
} from '@/components/home/spectrogram/spectrogramBackgroundTypes'
import {
  DEFAULT_HERO_SETTINGS,
  HERO_SETTINGS_API,
  type HeroSettings,
} from '@/components/home/heroSettings'
import styles from './WavetableLevaControls.module.scss'

export type { HeroBackgroundMode }

const OPEN_FOLDER = { collapsed: false } as const

type SaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; at: Date }
  | { kind: 'error'; message: string }

const WAVETABLE_FOLDER = {
  collapsed: true,
  render: (get: (path: string) => unknown) => get('Hero Banner.background') === 'wavetable',
}

const SPECTROGRAM_LEVA_FOLDER = 'Spectrogram Transform'

/** Leva control key (unique across the store) → spectrogram param. */
const SPECTROGRAM_LEVA_KEYS = {
  spectrogramPositionX: 'positionX',
  spectrogramPositionY: 'positionY',
  spectrogramPositionZ: 'positionZ',
  spectrogramRotationX: 'rotationX',
  spectrogramRotationY: 'rotationY',
  spectrogramRotationZ: 'rotationZ',
  spectrogramZoom: 'zoom',
} as const satisfies Record<string, keyof SpectrogramParams>

function spectrogramLevaValues(params: SpectrogramParams) {
  return Object.fromEntries(
    Object.entries(SPECTROGRAM_LEVA_KEYS).map(([levaKey, key]) => [
      `${SPECTROGRAM_LEVA_FOLDER}.${levaKey}`,
      params[key],
    ]),
  )
}

/** Matches `HomeHeader` (`h-16`) plus a small gap below the bar. */
const HOME_HEADER_HEIGHT_PX = 64
const HERO_LEVA_TOP_GAP_PX = 12
const LEVA_DEFAULT_TOP_PX = 10

const DEFAULT_LEVA_PANEL_POSITION = {
  x: 0,
  y: HOME_HEADER_HEIGHT_PX + HERO_LEVA_TOP_GAP_PX - LEVA_DEFAULT_TOP_PX,
}

interface WavetableLevaControlsProps {
  /** The published config the panel starts from. */
  initialSettings: HeroSettings
  onParamsChange: (params: WavetableParams) => void
  onBackgroundModeChange: (mode: HeroBackgroundMode) => void
  onSpectrogramParamsChange: (params: SpectrogramParams) => void
  /** A change made directly on the spectrogram (drag, pan, zoom); written into the sliders. */
  spectrogramViewChange?: Partial<SpectrogramParams> | null
}

/** Admin-only tuning panel for the homepage hero; "Save for everyone" publishes it. */
export function WavetableLevaControls({
  initialSettings,
  onParamsChange,
  onBackgroundModeChange,
  onSpectrogramParamsChange,
  spectrogramViewChange,
}: WavetableLevaControlsProps) {
  const store = useCreateStore()
  const initialParams = initialSettings.wavetable
  const initialSpectrogramParams = initialSettings.spectrogram
  const paramsRef = useRef(initialParams)
  const spectrogramParamsRef = useRef(initialSpectrogramParams)
  const skipSpectrogramSyncRef = useRef(true)
  const backgroundRef = useRef<HeroBackgroundMode>(initialSettings.backgroundMode)
  const skipParamsSyncRef = useRef(true)
  const savedBackgroundMode = backgroundRef.current
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ kind: 'idle' })

  const { background } = useControls(
    'Hero Banner',
    {
      background: {
        value: savedBackgroundMode,
        options: {
          Spectrogram: 'spectrogram',
          Wavetable: 'wavetable',
          'Musical Notes': 'musical-notes',
        },
        label: 'Background',
      },
      'Save for everyone': button(() => {
        void (async () => {
          const settings: HeroSettings = {
            backgroundMode: backgroundRef.current,
            wavetable: paramsRef.current,
            spectrogram: spectrogramParamsRef.current,
          }

          setSaveStatus({ kind: 'saving' })
          try {
            const res = await fetch(HERO_SETTINGS_API, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(settings),
            })
            if (!res.ok) {
              const data = (await res.json().catch(() => ({}))) as { statusMessage?: string }
              throw new Error(data.statusMessage ?? `Save failed (${res.status})`)
            }
            setSaveStatus({ kind: 'saved', at: new Date() })
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Save failed'
            setSaveStatus({ kind: 'error', message })
          }
        })()
      }),
      'Reset to default': button(() => {
        // Only resets the panel; nothing is published until "Save for everyone".
        const { wavetable: params, backgroundMode, spectrogram } = DEFAULT_HERO_SETTINGS
        store.set(
          {
            ...buildLevaStoreValues(params, backgroundMode),
            ...spectrogramLevaValues(spectrogram),
          },
          true,
        )

        spectrogramParamsRef.current = spectrogram
        skipSpectrogramSyncRef.current = false

        backgroundRef.current = backgroundMode
        paramsRef.current = params
        skipParamsSyncRef.current = false
      }),
    },
    OPEN_FOLDER,
    { store },
  )

  backgroundRef.current = background as HeroBackgroundMode

  const wavetableParams = useControls(
    'Wavetable',
    {
      amplitude: {
        value: initialParams.amplitude,
        min: 0.2,
        max: 6,
        step: 0.1,
      },
      frequency: {
        value: initialParams.frequency,
        min: 0.5,
        max: 8,
        step: 0.1,
      },
      lineCount: {
        value: initialParams.lineCount,
        min: 12,
        max: 96,
        step: 1,
      },
      samplesPerLine: {
        value: initialParams.samplesPerLine,
        min: 32,
        max: 256,
        step: 8,
      },
      scrollSpeed: {
        value: initialParams.scrollSpeed,
        min: 0,
        max: 2,
        step: 0.01,
      },
      morphSpeed: {
        value: initialParams.morphSpeed,
        min: 0,
        max: 1,
        step: 0.01,
      },
      noiseStrength: {
        value: initialParams.noiseStrength,
        min: 0,
        max: 1,
        step: 0.01,
      },
      rippleIntensity: {
        value: initialParams.rippleIntensity,
        min: 0,
        max: 4,
        step: 0.05,
        label: 'Ripple Intensity',
      },
      color: {
        value: initialParams.color,
      },
      opacity: {
        value: initialParams.opacity,
        min: 0.1,
        max: 1,
        step: 0.01,
      },
      fieldWidth: {
        value: initialParams.fieldWidth,
        min: 8,
        max: 200,
        step: 0.5,
      },
      fieldDepth: {
        value: initialParams.fieldDepth,
        min: 6,
        max: 200,
        step: 0.5,
      },
      cameraTilt: {
        value: initialParams.cameraTilt,
        min: -1.2,
        max: 1.2,
        step: 0.01,
      },
      cameraYaw: {
        value: initialParams.cameraYaw,
        min: -1.2,
        max: 1.2,
        step: 0.01,
      },
      cameraDistance: {
        value: initialParams.cameraDistance,
        min: 6,
        max: 150,
        step: 0.1,
      },
    },
    WAVETABLE_FOLDER,
    { store },
  )

  const fieldTransform = useControls(
    'Field Transform',
    {
      fieldPositionX: {
        value: initialParams.fieldPositionX,
        min: -20,
        max: 20,
        step: 0.1,
        label: 'Position X',
      },
      fieldPositionY: {
        value: initialParams.fieldPositionY,
        min: -20,
        max: 20,
        step: 0.1,
        label: 'Position Y',
      },
      fieldPositionZ: {
        value: initialParams.fieldPositionZ,
        min: -20,
        max: 20,
        step: 0.1,
        label: 'Position Z',
      },
      fieldRotationX: {
        value: initialParams.fieldRotationX,
        min: -90,
        max: 90,
        step: 1,
        label: 'Rotation X',
      },
      fieldRotationY: {
        value: initialParams.fieldRotationY,
        min: -180,
        max: 180,
        step: 1,
        label: 'Rotation Y',
      },
      fieldRotationZ: {
        value: initialParams.fieldRotationZ,
        min: -90,
        max: 90,
        step: 1,
        label: 'Rotation Z',
      },
    },
    WAVETABLE_FOLDER,
    { store },
  )

  const spectrogramTransform = useControls(
    SPECTROGRAM_LEVA_FOLDER,
    {
      spectrogramPositionX: {
        value: initialSpectrogramParams.positionX,
        min: -20,
        max: 20,
        step: 0.1,
        label: 'Position X',
      },
      spectrogramPositionY: {
        value: initialSpectrogramParams.positionY,
        min: -20,
        max: 20,
        step: 0.1,
        label: 'Position Y',
      },
      spectrogramPositionZ: {
        value: initialSpectrogramParams.positionZ,
        min: -20,
        max: 20,
        step: 0.1,
        label: 'Position Z',
      },
      spectrogramRotationX: {
        value: initialSpectrogramParams.rotationX,
        min: -90,
        max: 90,
        step: 1,
        label: 'Rotation X',
      },
      spectrogramRotationY: {
        value: initialSpectrogramParams.rotationY,
        min: -180,
        max: 180,
        step: 1,
        label: 'Rotation Y',
      },
      spectrogramRotationZ: {
        value: initialSpectrogramParams.rotationZ,
        min: -90,
        max: 90,
        step: 1,
        label: 'Rotation Z',
      },
      spectrogramZoom: {
        value: initialSpectrogramParams.zoom,
        min: MIN_ZOOM,
        max: MAX_ZOOM,
        step: 0.01,
        label: 'Zoom',
      },
    },
    {
      collapsed: false,
      render: (get) => get('Hero Banner.background') === 'spectrogram',
    },
    { store },
  )

  useEffect(() => {
    const next = Object.fromEntries(
      Object.entries(SPECTROGRAM_LEVA_KEYS).map(([levaKey, key]) => [
        key,
        spectrogramTransform[levaKey as keyof typeof SPECTROGRAM_LEVA_KEYS],
      ]),
    ) as unknown as SpectrogramParams

    spectrogramParamsRef.current = next
    if (skipSpectrogramSyncRef.current) {
      skipSpectrogramSyncRef.current = false
      return
    }
    onSpectrogramParamsChange(next)
  }, [spectrogramTransform, onSpectrogramParamsChange])

  // Dragging, panning and zooming the field set the same values as the sliders: show them
  // there, so the panel stays the single source of what "Save for everyone" publishes.
  useEffect(() => {
    if (!spectrogramViewChange) return
    const values: Record<string, number> = {}
    for (const [levaKey, key] of Object.entries(SPECTROGRAM_LEVA_KEYS)) {
      const value = spectrogramViewChange[key]
      if (value !== undefined) values[`${SPECTROGRAM_LEVA_FOLDER}.${levaKey}`] = value
    }
    store.set(values, true)
  }, [spectrogramViewChange, store])

  useEffect(() => {
    onBackgroundModeChange(background as HeroBackgroundMode)
  }, [background, onBackgroundModeChange])

  useEffect(() => {
    const merged = {
      ...wavetableParams,
      fieldPositionX: fieldTransform.fieldPositionX,
      fieldPositionY: fieldTransform.fieldPositionY,
      fieldPositionZ: fieldTransform.fieldPositionZ,
      fieldRotationX: fieldTransform.fieldRotationX,
      fieldRotationY: fieldTransform.fieldRotationY,
      fieldRotationZ: fieldTransform.fieldRotationZ,
    } as WavetableParams

    paramsRef.current = merged
    if (skipParamsSyncRef.current) {
      skipParamsSyncRef.current = false
      return
    }
    onParamsChange(merged)
  }, [wavetableParams, fieldTransform, onParamsChange])

  return (
    <div className={styles.shell}>
      <div className={styles.panel}>
        <LevaPanel
          store={store}
          flat
          oneLineLabels
          titleBar={{
            drag: true,
            filter: false,
            position: DEFAULT_LEVA_PANEL_POSITION,
          }}
        />
        {saveStatus.kind !== 'idle' && (
          <p
            className={styles.status}
            data-state={saveStatus.kind}
            role="status"
          >
            {saveStatus.kind === 'saving' && 'Saving…'}
            {saveStatus.kind === 'saved' &&
              `Saved for everyone at ${saveStatus.at.toLocaleTimeString()}`}
            {saveStatus.kind === 'error' && saveStatus.message}
          </p>
        )}
      </div>
    </div>
  )
}
