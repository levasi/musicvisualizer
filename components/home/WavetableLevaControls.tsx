'use client'

import { LevaPanel, button, useControls, useCreateStore } from 'leva'
import { useEffect, useRef } from 'react'
import {
  buildLevaStoreValues,
  clearWavetableStoredSettings,
  getDefaultWavetableSettings,
  loadHeroBackgroundMode,
  saveHeroBackgroundMode,
  saveWavetableParams,
  type HeroBackgroundMode,
  type WavetableParams,
} from '@/components/home/wavetableBackgroundTypes'

export type { HeroBackgroundMode }

const COLLAPSED_FOLDER = { collapsed: true } as const

/** Matches `HomeHeader` (`h-16`) plus a small gap below the bar. */
const HOME_HEADER_HEIGHT_PX = 64
const HERO_LEVA_TOP_GAP_PX = 12
const LEVA_DEFAULT_TOP_PX = 10

const DEFAULT_LEVA_PANEL_POSITION = {
  x: 0,
  y: HOME_HEADER_HEIGHT_PX + HERO_LEVA_TOP_GAP_PX - LEVA_DEFAULT_TOP_PX,
}

interface WavetableLevaControlsProps {
  initialParams: WavetableParams
  onParamsChange: (params: WavetableParams) => void
  onBackgroundModeChange: (mode: HeroBackgroundMode) => void
}

export function WavetableLevaControls({
  initialParams,
  onParamsChange,
  onBackgroundModeChange,
}: WavetableLevaControlsProps) {
  const store = useCreateStore()
  const paramsRef = useRef(initialParams)
  const backgroundRef = useRef<HeroBackgroundMode>(loadHeroBackgroundMode())
  const skipParamsSyncRef = useRef(true)
  const savedBackgroundMode = backgroundRef.current

  const { background } = useControls(
    'Hero Banner',
    {
      background: {
        value: savedBackgroundMode,
        options: {
          Wavetable: 'wavetable',
          'Musical Notes': 'musical-notes',
        },
        label: 'Background',
      },
      'Save as default': button(() => {
        void (async () => {
          const params = paramsRef.current
          const backgroundMode = backgroundRef.current

          saveWavetableParams(params)
          saveHeroBackgroundMode(backgroundMode)

          if (process.env.NODE_ENV !== 'development') {
            return
          }

          try {
            const res = await fetch('/api/dev/wavetable-defaults', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ params, backgroundMode }),
            })

            const data = (await res.json()) as { error?: string; file?: string }
            if (!res.ok) {
              throw new Error(data.error ?? 'Failed to save defaults to source file')
            }

            console.info(`Saved wavetable defaults to ${data.file ?? 'wavetableBackgroundTypes.ts'}`)
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to save defaults'
            console.error(message)
            window.alert(`Saved to browser storage only.\n\n${message}`)
          }
        })()
      }),
      'Reset to default': button(() => {
        clearWavetableStoredSettings()

        const { params, backgroundMode } = getDefaultWavetableSettings()
        store.set(buildLevaStoreValues(params, backgroundMode), true)

        backgroundRef.current = backgroundMode
        paramsRef.current = params
        skipParamsSyncRef.current = false
      }),
    },
    COLLAPSED_FOLDER,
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
    COLLAPSED_FOLDER,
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
    COLLAPSED_FOLDER,
    { store },
  )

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
    <div className="hero-leva-shell pointer-events-none fixed inset-0 z-50">
      <div className="hero-leva-panel pointer-events-auto">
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
      </div>
    </div>
  )
}
