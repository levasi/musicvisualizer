'use client'

import { button, useControls } from 'leva'
import { useEffect, useRef } from 'react'
import {
  loadHeroBackgroundMode,
  saveHeroBackgroundMode,
  saveWavetableParams,
  type HeroBackgroundMode,
  type WavetableParams,
} from '@/components/home/wavetableBackgroundTypes'

export type { HeroBackgroundMode }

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
  const paramsRef = useRef(initialParams)
  const backgroundRef = useRef<HeroBackgroundMode>(loadHeroBackgroundMode())
  const savedBackgroundMode = backgroundRef.current

  const { background } = useControls('Hero Banner', {
    background: {
      value: savedBackgroundMode,
      options: {
        Wavetable: 'wavetable',
        'Musical Notes': 'musical-notes',
      },
      label: 'Background',
    },
    'Save as default': button(() => {
      saveWavetableParams(paramsRef.current)
      saveHeroBackgroundMode(backgroundRef.current)
    }),
  })

  backgroundRef.current = background as HeroBackgroundMode

  const wavetableParams = useControls('Wavetable', {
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
  })

  const fieldTransform = useControls('Field Transform', {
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
  })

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
    onParamsChange(merged)
  }, [wavetableParams, fieldTransform, onParamsChange])

  return null
}
