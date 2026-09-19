'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_BAND_SENSITIVITY,
  formatSpectrumHz,
  hzFromLogDragOffset,
  hzRangeFromLogCenter,
  hzToLogX,
  logXToHz,
  MAX_BAND_SENSITIVITY,
  MAX_SPECTRUM_BAND_HALF_WIDTH_LOG,
  MIN_BAND_SENSITIVITY,
  MIN_SPECTRUM_BAND_HALF_WIDTH_LOG,
  normalizeBandSensitivity,
  sampleSpectrumBars,
  shapeSpectrumBarHeight,
  snapSpectrumDragHz,
  spectrumBandHitHalfWidthLog,
  spectrumBandWidthPercent,
  SPECTRUM_HZ_LABELS,
} from '@/utils/frequencySpectrum'
import type { FrequencySpectrumFrame, SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { SpectrumBandHitTrackerStore } from '@/utils/spectrumBandHits'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

export interface AudioFrequencyGraphProps {
  getFrame: () => FrequencySpectrumFrame | null | undefined
  frequencyBands: SpectrumFrequencyBand[]
  onFrequencyBandsChange: (bands: SpectrumFrequencyBand[]) => void
  spectrumBandHalfWidthLog: number
  onSpectrumBandHalfWidthLogChange: (value: number) => void
  className?: string
  theme?: 'light' | 'dark'
}

const PLOT_BOTTOM_PAD_RATIO = 0.14
const PLOT_TOP_RATIO = 0.1
const BAR_COUNT = 72
const MIN_HZ = 20
const MAX_HZ = 16_000
const BAND_DRAG_THRESHOLD_PX = 4
/** Sidebar spectrum graph — 30fps is enough and cuts idle CPU use. */
const GRAPH_TARGET_FPS = 30
/** CSS px reserved at top of graph for band label pills. */
const BAND_PILL_STRIP_HEIGHT_PX = 28

function isBandPointerSessionActive(dragState: { pointerId: number }) {
  return dragState.pointerId >= 0
}

function isBandRenameInputFocused() {
  if (typeof document === 'undefined') return false
  return document.activeElement?.closest('[data-band-rename-input]') != null
}

function isBandHzInputFocused() {
  if (typeof document === 'undefined') return false
  return document.activeElement?.closest('[data-band-hz-input]') != null
}

function isBandNameInputFocused() {
  return isBandRenameInputFocused() || isBandHzInputFocused()
}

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

interface BandOverlayStyle {
  mask: string
  fill: string
  stroke: string
  edge: string
  isHit: boolean
}

function readThemeColor(variable: string, el: Element | null | undefined): string {
  const target = el ?? document.documentElement
  const value = getComputedStyle(target).getPropertyValue(variable).trim()
  if (value) return value
  return getComputedStyle(document.documentElement).getPropertyValue(variable).trim()
}

function colorWithAlpha(color: string, alpha: number): string {
  if (!color) return `rgba(128, 128, 128, ${alpha})`
  const a = Math.max(0, Math.min(1, alpha))
  if (color.startsWith('oklch(')) {
    if (color.includes('/')) {
      return color.replace(/\/\s*[\d.]+%?\)/, `/ ${a})`)
    }
    return color.replace(/\)$/, ` / ${a})`)
  }
  return color
}

function resolveBandOverlayStyle(
  level: number,
  selectedBandId: string | null,
  bandId: string,
  primary: string,
  dark: boolean,
  cardBg = '',
): BandOverlayStyle {
  const isHit = level >= 0.95
  const isSelected = selectedBandId === bandId
  const isActive = level > 0.12
  const plotBg = dark ? '#0e0e14' : (cardBg || '#fffaf0')

  let borderColor = colorWithAlpha(primary, dark ? 0.38 : 0.32)
  if (isHit || isSelected) {
    borderColor = primary
  } else if (isActive) {
    borderColor = colorWithAlpha(primary, 0.65)
  }

  if (isHit) {
    return {
      mask: plotBg,
      fill: colorWithAlpha(primary, dark ? 0.42 : 0.28),
      stroke: borderColor,
      edge: borderColor,
      isHit: true,
    }
  }

  if (isSelected) {
    return {
      mask: plotBg,
      fill: colorWithAlpha(primary, dark ? 0.18 : 0.12),
      stroke: borderColor,
      edge: borderColor,
      isHit: false,
    }
  }

  if (isActive) {
    return {
      mask: plotBg,
      fill: colorWithAlpha(primary, dark ? 0.1 : 0.07),
      stroke: borderColor,
      edge: borderColor,
      isHit: false,
    }
  }

  return {
    mask: plotBg,
    fill: 'transparent',
    stroke: borderColor,
    edge: borderColor,
    isHit: false,
  }
}

function dprLine() {
  return (window.devicePixelRatio || 1) * 0.75
}

function newBandId() {
  return globalThis.crypto?.randomUUID?.() ?? `band-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function safeSetPointerCapture(element: HTMLElement | null | undefined, pointerId: number) {
  if (!element || pointerId < 0) return
  try {
    element.setPointerCapture(pointerId)
  } catch {
    // Pointer may already be captured or inactive.
  }
}

function safeReleasePointerCapture(element: HTMLElement | null | undefined, pointerId: number) {
  if (!element || pointerId < 0) return
  try {
    if (element.hasPointerCapture(pointerId)) {
      element.releasePointerCapture(pointerId)
    }
  } catch {
    // Browser may reject release when the pointer is no longer active.
  }
}

function clampHz(hz: number) {
  return Math.max(MIN_HZ, Math.min(MAX_HZ, hz))
}

export function AudioFrequencyGraph({
  getFrame,
  frequencyBands,
  onFrequencyBandsChange,
  spectrumBandHalfWidthLog,
  onSpectrumBandHalfWidthLogChange,
  className,
  theme = 'light',
}: AudioFrequencyGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const bandHitStoreRef = useRef(new SpectrumBandHitTrackerStore())
  const dragStateRef = useRef({
    dragBandId: null as string | null,
    dragBandName: '',
    pointerDownHz: null as number | null,
    pointerDownClientX: 0,
    startCenterHz: 0,
    dragOffsetLog: 0,
    didDrag: false,
    fineSnap: false,
    pointerId: -1,
    captureElement: null as HTMLElement | null,
  })
  const dragPreviewHzRef = useRef<number | null>(null)
  const dragPointerXRef = useRef(0)
  const removeWindowPointerListenersRef = useRef<(() => void) | null>(null)

  const [hoverHz, setHoverHz] = useState<number | null>(null)
  const [hoverXCss, setHoverXCss] = useState(0)
  const hoverCanvasXRef = useRef<number | null>(null)
  const [dragPreviewHz, setDragPreviewHz] = useState<number | null>(null)
  const [dragHz, setDragHz] = useState<number | null>(null)
  const [dragXCss, setDragXCss] = useState(0)
  const [canvasLayoutTick, setCanvasLayoutTick] = useState(0)
  const [selectedBandId, setSelectedBandId] = useState<string | null>(null)
  const [draftBandName, setDraftBandName] = useState('')
  const [draftBandHz, setDraftBandHz] = useState('')
  const [isDraggingBand, setIsDraggingBand] = useState(false)
  const [bandHitLevels, setBandHitLevels] = useState<Record<string, number>>({})

  const frequencyBandsRef = useRef(frequencyBands)
  frequencyBandsRef.current = frequencyBands

  const spectrumBandHalfWidthLogRef = useRef(spectrumBandHalfWidthLog)
  spectrumBandHalfWidthLogRef.current = spectrumBandHalfWidthLog

  const isDraggingBandRef = useRef(isDraggingBand)
  isDraggingBandRef.current = isDraggingBand

  const selectedBandIdRef = useRef(selectedBandId)
  selectedBandIdRef.current = selectedBandId

  const bandHitLevelsRef = useRef(bandHitLevels)
  bandHitLevelsRef.current = bandHitLevels

  const primaryColorRef = useRef('')
  const cardColorRef = useRef('')
  const ringColorRef = useRef('')
  useEffect(() => {
    primaryColorRef.current = readThemeColor('--primary', wrapRef.current)
    cardColorRef.current = readThemeColor('--card', wrapRef.current)
    ringColorRef.current = readThemeColor('--ring', wrapRef.current)
  }, [theme, canvasLayoutTick])

  useEffect(() => {
    if (!selectedBandId) {
      setDraftBandName('')
      setDraftBandHz('')
      return
    }
    const band = frequencyBands.find((entry) => entry.id === selectedBandId)
    if (band) {
      if (!isBandRenameInputFocused()) setDraftBandName(band.name)
      if (!isBandHzInputFocused()) setDraftBandHz(String(band.centerHz))
    }
  }, [selectedBandId, frequencyBands])

  useEffect(() => {
    if (!selectedBandId || isBandHzInputFocused() || !isDraggingBand) return
    const hz = dragPreviewHz ?? dragHz
    if (hz != null) setDraftBandHz(String(hz))
  }, [dragPreviewHz, dragHz, isDraggingBand, selectedBandId])

  const syncBandHitLevelsState = useCallback(() => {
    const next = bandHitLevelsRef.current
    setBandHitLevels((prev) => {
      const ids = Object.keys(next)
      if (
        ids.length === Object.keys(prev).length &&
        ids.every((id) => prev[id] === next[id])
      ) {
        return prev
      }
      return { ...next }
    })
  }, [])

  const setBands = useCallback(
    (next: SpectrumFrequencyBand[]) => {
      onFrequencyBandsChange(next)
    },
    [onFrequencyBandsChange],
  )

  const patchBand = useCallback(
    (id: string, patch: Partial<SpectrumFrequencyBand>) => {
      setBands(frequencyBandsRef.current.map((b) => (b.id === id ? { ...b, ...patch } : b)))
    },
    [setBands],
  )

  const bandCenterHz = useCallback((band: SpectrumFrequencyBand) => {
    if (
      dragStateRef.current.dragBandId === band.id &&
      dragPreviewHzRef.current != null
    ) {
      return dragPreviewHzRef.current
    }
    return band.centerHz
  }, [])

  const bandRange = useCallback((band: SpectrumFrequencyBand) => {
    return hzRangeFromLogCenter(
      bandCenterHz(band),
      spectrumBandHalfWidthLogRef.current,
      MIN_HZ,
      MAX_HZ,
    )
  }, [bandCenterHz])

  const bandHitRange = useCallback((band: SpectrumFrequencyBand) => {
    return hzRangeFromLogCenter(
      bandCenterHz(band),
      spectrumBandHitHalfWidthLog(spectrumBandHalfWidthLogRef.current),
      MIN_HZ,
      MAX_HZ,
    )
  }, [bandCenterHz])

  const customBandAtHz = useCallback(
    (hz: number): SpectrumFrequencyBand | null => {
      return (
        frequencyBandsRef.current.find((band) => {
          const { lowHz, highHz } = bandHitRange(band)
          return hz >= lowHz && hz <= highHz
        }) ?? null
      )
    },
    [bandHitRange],
  )

  const clientXToHz = useCallback((clientX: number) => {
    const canvas = canvasRef.current
    if (!canvas) return MIN_HZ
    const rect = canvas.getBoundingClientRect()
    const xCss = clientX - rect.left
    return logXToHz(xCss, rect.width, MIN_HZ, MAX_HZ)
  }, [])

  const resolveDragHz = useCallback((clientX: number, _bandName: string) => {
    const pointerHz = clampHz(clientXToHz(clientX))
    const raw = hzFromLogDragOffset(pointerHz, dragStateRef.current.dragOffsetLog, MIN_HZ, MAX_HZ)
    const snapped = snapSpectrumDragHz(raw, {
      fine: dragStateRef.current.fineSnap,
      minHz: MIN_HZ,
      maxHz: MAX_HZ,
    })
    return Math.round(snapped)
  }, [clientXToHz])

  const applyDragPreview = useCallback((clientX: number, bandName: string) => {
    const hz = resolveDragHz(clientX, bandName)
    dragPreviewHzRef.current = hz
    dragPointerXRef.current = clientX
    setDragPreviewHz(hz)
    setDragHz(hz)
    const canvas = canvasRef.current
    if (canvas) {
      const rect = canvas.getBoundingClientRect()
      setDragXCss(clientX - rect.left)
    }
  }, [resolveDragHz])

  const addCustomBand = useCallback(
    (centerHz: number) => {
      const band: SpectrumFrequencyBand = {
        id: newBandId(),
        name: `Band ${frequencyBandsRef.current.length + 1}`,
        centerHz: Math.round(clampHz(centerHz)),
        sensitivity: DEFAULT_BAND_SENSITIVITY,
      }
      setBands([...frequencyBandsRef.current, band])
      setSelectedBandId(band.id)
    },
    [setBands],
  )

  const removeCustomBand = useCallback(
    (id: string) => {
      setBands(frequencyBandsRef.current.filter((b) => b.id !== id))
      bandHitStoreRef.current.removeBand(id)
      setBandHitLevels((prev) => {
        const next = { ...prev }
        delete next[id]
        return next
      })
      if (selectedBandIdRef.current === id) setSelectedBandId(null)
    },
    [setBands],
  )

  const customBandOverlayStyle = useCallback((bandId: string, dark: boolean): BandOverlayStyle => {
    const level = bandHitLevelsRef.current[bandId] ?? 0
    return resolveBandOverlayStyle(
      level,
      selectedBandIdRef.current,
      bandId,
      primaryColorRef.current,
      dark,
      cardColorRef.current,
    )
  }, [])

  const customBandLabelClass = useCallback((bandId: string) => {
    const level = bandHitLevelsRef.current[bandId] ?? 0
    const isHit = level >= 0.95
    const isSelected = selectedBandIdRef.current === bandId

    if (isHit) {
      return 'border-primary bg-popover text-primary-foreground shadow-lg shadow-primary/50 ring-1 ring-primary/70 transition-[box-shadow] duration-75'
    }
    if (isSelected) {
      return 'border-primary bg-popover text-primary'
    }
    if (level > 0.12) {
      return 'border-primary/65 bg-popover text-primary'
    }
    return 'border-primary/40 bg-popover text-muted-foreground'
  }, [])

  const customBandLabelStyle = useCallback(
    (band: SpectrumFrequencyBand) => {
      const canvas = canvasRef.current
      if (!canvas) return { display: 'none' } as const
      const rect = canvas.getBoundingClientRect()
      const centerHz = bandCenterHz(band)
      const x = hzToLogX(centerHz, rect.width, MIN_HZ, MAX_HZ)
      return {
        left: `${x}px`,
        top: '4px',
      }
    },
    [bandCenterHz],
  )

  const customBandDragZoneStyle = useCallback(
    (band: SpectrumFrequencyBand) => {
      const canvas = canvasRef.current
      if (!canvas) return { display: 'none' } as const
      const rect = canvas.getBoundingClientRect()
      const { lowHz, highHz } = bandHitRange(band)
      const xLo = hzToLogX(lowHz, rect.width, MIN_HZ, MAX_HZ)
      const xHi = hzToLogX(highHz, rect.width, MIN_HZ, MAX_HZ)
      const top = BAND_PILL_STRIP_HEIGHT_PX
      const height = Math.max(
        10,
        rect.height * (1 - PLOT_BOTTOM_PAD_RATIO) - top,
      )
      return {
        left: `${xLo}px`,
        width: `${Math.max(10, xHi - xLo)}px`,
        top: `${top}px`,
        height: `${height}px`,
      }
    },
    [bandHitRange],
  )

  const removeWindowPointerListeners = useCallback(() => {
    removeWindowPointerListenersRef.current?.()
    removeWindowPointerListenersRef.current = null
  }, [])

  const releasePointerCapture = useCallback((pointerId: number) => {
    safeReleasePointerCapture(dragStateRef.current.captureElement ?? wrapRef.current, pointerId)
    dragStateRef.current.captureElement = null
  }, [])

  const endPointerDrag = useCallback(
    (commit = true, finalClientX?: number) => {
      const { dragBandId, dragBandName, pointerId } = dragStateRef.current
      removeWindowPointerListeners()
      if (pointerId >= 0) {
        releasePointerCapture(pointerId)
      }

      if (commit && dragBandId) {
        const committedHz =
          finalClientX != null
            ? resolveDragHz(finalClientX, dragBandName)
            : dragPreviewHzRef.current
        if (committedHz != null) {
          patchBand(dragBandId, { centerHz: committedHz })
        }
      }

      dragStateRef.current.dragBandId = null
      dragStateRef.current.dragBandName = ''
      dragStateRef.current.dragOffsetLog = 0
      dragStateRef.current.pointerDownClientX = 0
      dragStateRef.current.startCenterHz = 0
      dragStateRef.current.pointerId = -1
      dragStateRef.current.didDrag = false
      dragPreviewHzRef.current = null
      setDragPreviewHz(null)
      setIsDraggingBand(false)
      setDragHz(null)
    },
    [patchBand, releasePointerCapture, removeWindowPointerListeners, resolveDragHz],
  )

  const beginBandDrag = useCallback(
    (event: React.PointerEvent, band: SpectrumFrequencyBand) => {
      const pointerHz = clampHz(clientXToHz(event.clientX))
      const centerHz = band.centerHz
      const centerLog = Math.log10(Math.max(MIN_HZ, Math.min(MAX_HZ, centerHz)))
      const pointerLog = Math.log10(Math.max(MIN_HZ, Math.min(MAX_HZ, pointerHz)))

      setSelectedBandId(band.id)
      dragStateRef.current.pointerDownHz = pointerHz
      dragStateRef.current.pointerDownClientX = event.clientX
      dragStateRef.current.startCenterHz = centerHz
      dragStateRef.current.didDrag = false
      dragStateRef.current.fineSnap = event.shiftKey
      dragStateRef.current.dragBandId = band.id
      dragStateRef.current.dragBandName = band.name
      dragStateRef.current.dragOffsetLog = centerLog - pointerLog
      dragStateRef.current.pointerId = event.pointerId
      dragPreviewHzRef.current = null
      setDragPreviewHz(null)
      setIsDraggingBand(false)

      const captureElement =
        event.currentTarget instanceof HTMLElement ? event.currentTarget : wrapRef.current
      dragStateRef.current.captureElement = captureElement
      safeSetPointerCapture(captureElement, event.pointerId)
      safeSetPointerCapture(wrapRef.current, event.pointerId)
      event.preventDefault()
    },
    [clientXToHz],
  )

  const handleWindowPointerMoveRef = useRef<(event: PointerEvent) => void>(() => { })
  const handleWindowPointerUpRef = useRef<(event: PointerEvent) => void>(() => { })

  handleWindowPointerMoveRef.current = (event: PointerEvent) => {
    if (event.pointerId !== dragStateRef.current.pointerId) return
    const { dragBandId, dragBandName } = dragStateRef.current
    if (!dragBandId) return

    event.preventDefault()

    const dx = Math.abs(event.clientX - dragStateRef.current.pointerDownClientX)
    if (dx <= BAND_DRAG_THRESHOLD_PX && !dragStateRef.current.didDrag) return

    dragStateRef.current.didDrag = true
    dragStateRef.current.fineSnap = event.shiftKey
    setIsDraggingBand(true)
    applyDragPreview(event.clientX, dragBandName)
  }

  handleWindowPointerUpRef.current = (event: PointerEvent) => {
    if (event.pointerId !== dragStateRef.current.pointerId) return

    const wasDragging = dragStateRef.current.didDrag
    const dragBandId = dragStateRef.current.dragBandId
    const isCancel = event.type === 'pointercancel'
    const dx = Math.abs(event.clientX - dragStateRef.current.pointerDownClientX)
    const moved = wasDragging || dx > BAND_DRAG_THRESHOLD_PX

    if (dragBandId && moved) {
      endPointerDrag(true, event.clientX)
    } else if (dragBandId && !moved && !isCancel) {
      setSelectedBandId(dragBandId)
      endPointerDrag(false)
    } else {
      endPointerDrag(false)
    }

    dragStateRef.current.pointerDownHz = null
    dragStateRef.current.didDrag = false
  }

  const attachWindowPointerListeners = useCallback(() => {
    removeWindowPointerListeners()
    const listenerOpts = { passive: false, capture: true } as const
    const onMove = (event: PointerEvent) => handleWindowPointerMoveRef.current(event)
    const onUp = (event: PointerEvent) => handleWindowPointerUpRef.current(event)
    window.addEventListener('pointermove', onMove, listenerOpts)
    window.addEventListener('pointerup', onUp, listenerOpts)
    window.addEventListener('pointercancel', onUp, listenerOpts)
    removeWindowPointerListenersRef.current = () => {
      window.removeEventListener('pointermove', onMove, listenerOpts)
      window.removeEventListener('pointerup', onUp, listenerOpts)
      window.removeEventListener('pointercancel', onUp, listenerOpts)
    }
  }, [removeWindowPointerListeners])

  const onWrapPointerMove = useCallback((event: React.PointerEvent) => {
    handleWindowPointerMoveRef.current(event.nativeEvent)
  }, [])

  const onWrapPointerUp = useCallback((event: React.PointerEvent) => {
    handleWindowPointerUpRef.current(event.nativeEvent)
  }, [])

  const onBandPointerDown = useCallback(
    (event: React.PointerEvent, band: SpectrumFrequencyBand) => {
      if (event.button !== 0) return
      if (isBandNameInputFocused()) return
      if ((event.target as HTMLElement).closest('button')) return
      if (dragStateRef.current.pointerId >= 0) return

      event.preventDefault()
      event.stopPropagation()
      beginBandDrag(event, band)
      attachWindowPointerListeners()
    },
    [attachWindowPointerListeners, beginBandDrag],
  )

  const onWrapPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (event.button !== 0) return
      if (isBandNameInputFocused()) return
      if ((event.target as HTMLElement).closest('[data-band-rename-input], [data-band-hz-input]')) return
      if ((event.target as HTMLElement).closest('button')) return
      if ((event.target as HTMLElement).closest('[data-band-chip]')) return
      if ((event.target as HTMLElement).closest('[data-band-drag-zone]')) return
      if (dragStateRef.current.pointerId >= 0) return

      const hz = clientXToHz(event.clientX)
      const hit = customBandAtHz(hz)
      dragStateRef.current.pointerDownHz = hz
      dragStateRef.current.pointerDownClientX = event.clientX
      dragStateRef.current.didDrag = false
      dragStateRef.current.fineSnap = event.shiftKey
      dragStateRef.current.pointerId = event.pointerId

      if (hit) {
        beginBandDrag(event, hit)
        attachWindowPointerListeners()
        return
      }

      setSelectedBandId(null)
      dragStateRef.current.dragBandId = null
      safeSetPointerCapture(wrapRef.current, event.pointerId)
      attachWindowPointerListeners()
    },
    [attachWindowPointerListeners, beginBandDrag, clientXToHz, customBandAtHz],
  )

  const onWrapDoubleClick = useCallback(
    (event: React.MouseEvent) => {
      if (isBandNameInputFocused()) return
      if ((event.target as HTMLElement).closest('[data-band-rename-input], [data-band-hz-input]')) return
      if ((event.target as HTMLElement).closest('button')) return
      if ((event.target as HTMLElement).closest('[data-band-chip]')) return
      if ((event.target as HTMLElement).closest('[data-band-drag-zone]')) return

      const hz = clientXToHz(event.clientX)
      const hit = customBandAtHz(hz)
      if (hit) return

      event.preventDefault()
      addCustomBand(hz)
    },
    [addCustomBand, clientXToHz, customBandAtHz],
  )

  const commitBandName = useCallback(() => {
    const id = selectedBandIdRef.current
    if (!id) return
    const name = draftBandName.trim()
    if (name) {
      patchBand(id, { name })
      return
    }
    const band = frequencyBandsRef.current.find((entry) => entry.id === id)
    if (band) setDraftBandName(band.name)
  }, [draftBandName, patchBand])

  const resetBandNameDraft = useCallback(() => {
    const id = selectedBandIdRef.current
    if (!id) {
      setDraftBandName('')
      return
    }
    const band = frequencyBandsRef.current.find((entry) => entry.id === id)
    setDraftBandName(band?.name ?? '')
  }, [])

  const resetBandHzDraft = useCallback(() => {
    const id = selectedBandIdRef.current
    if (!id) {
      setDraftBandHz('')
      return
    }
    const band = frequencyBandsRef.current.find((entry) => entry.id === id)
    setDraftBandHz(band ? String(band.centerHz) : '')
  }, [])

  const commitBandHz = useCallback(() => {
    const id = selectedBandIdRef.current
    if (!id) return
    const parsed = parseBandHzInput(draftBandHz)
    if (parsed == null) {
      resetBandHzDraft()
      return
    }
    const snapped = snapSpectrumDragHz(clampHz(parsed), { minHz: MIN_HZ, maxHz: MAX_HZ })
    patchBand(id, { centerHz: snapped })
    setDraftBandHz(String(snapped))
  }, [draftBandHz, patchBand, resetBandHzDraft])

  const focusBandNameInput = useCallback((bandId: string) => {
    requestAnimationFrame(() => {
      const input = document.querySelector<HTMLInputElement>(`#band-rename-header-${bandId}`)
      input?.focus()
      input?.select()
    })
  }, [])

  const onKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (isBandNameInputFocused()) return
      if ((event.key === 'Delete' || event.key === 'Backspace') && selectedBandIdRef.current) {
        event.preventDefault()
        removeCustomBand(selectedBandIdRef.current)
      }
    },
    [removeCustomBand],
  )

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = Math.max(1, Math.floor(wrap.clientWidth * dpr))
    const h = Math.max(1, Math.floor(wrap.clientHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      setCanvasLayoutTick((t) => t + 1)
    }
  }, [])

  const drawIsolatedBand = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      w: number,
      plotTop: number,
      plotBottom: number,
      plotH: number,
      lowHz: number,
      highHz: number,
      style: BandOverlayStyle,
    ) => {
      const xLo = hzToLogX(lowHz, w, MIN_HZ, MAX_HZ)
      const xHi = hzToLogX(highHz, w, MIN_HZ, MAX_HZ)
      const bandW = Math.max(1, xHi - xLo)

      ctx.fillStyle = style.mask
      ctx.fillRect(xLo, plotTop, bandW, plotH)

      if (style.fill !== 'transparent') {
        ctx.fillStyle = style.fill
        ctx.fillRect(xLo, plotTop, bandW, plotH)
      }

      const edgeWidth = style.isHit
        ? Math.max(3, dprLine() * 2.25)
        : Math.max(2, dprLine() * 1.5)
      ctx.strokeStyle = style.edge
      ctx.lineWidth = edgeWidth
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.moveTo(xLo + 0.5, plotTop)
      ctx.lineTo(xLo + 0.5, plotBottom)
      ctx.moveTo(xHi - 0.5, plotTop)
      ctx.lineTo(xHi - 0.5, plotBottom)
      ctx.stroke()

      ctx.strokeStyle = style.stroke
      ctx.lineWidth = style.isHit
        ? Math.max(2.5, dprLine() * 1.85)
        : Math.max(1.5, dprLine())
      ctx.strokeRect(xLo + 0.5, plotTop + 0.5, bandW - 1, plotH - 1)
    },
    [],
  )

  const isDark = theme === 'dark'
  const themeRef = useRef(theme)
  themeRef.current = theme

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = canvas.width
    const h = canvas.height
    const padBottom = Math.floor(h * 0.14)
    const padTop = Math.max(Math.floor(22 * (window.devicePixelRatio || 1)), Math.floor(h * 0.1))
    const plotTop = padTop
    const plotBottom = h - padBottom
    const plotH = Math.max(8, plotBottom - plotTop)
    const maxBarH = plotH

    const dark = themeRef.current === 'dark'
    const cardBg = cardColorRef.current || (dark ? '#0e0e14' : '#fffaf0')
    const primary = primaryColorRef.current || (dark ? '#8dba13' : '#4f8f0e')
    const ring = ringColorRef.current || (dark ? '#6ef65c' : '#7ab81f')

    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = dark ? '#0e0e14' : cardBg
    ctx.fillRect(0, 0, w, h)

    const frame = getFrame?.()
    if (!frame?.data?.length) {
      ctx.fillStyle = dark ? 'rgba(255,255,255,0.35)' : 'rgba(28,36,18,0.45)'
      ctx.font = `${Math.floor(h * 0.12)}px Manrope, Inter, system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.fillText('Load audio to see spectrum', w / 2, h / 2)
      return
    }

    for (const hz of SPECTRUM_HZ_LABELS) {
      const x = hzToLogX(hz, w, MIN_HZ, MAX_HZ)
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(79,143,14,0.16)'
      ctx.beginPath()
      ctx.moveTo(x, plotTop)
      ctx.lineTo(x, plotBottom)
      ctx.stroke()
    }

    const bars = sampleSpectrumBars(
      frame.data,
      frame.sampleRate,
      frame.fftSize,
      BAR_COUNT,
      MIN_HZ,
      MAX_HZ,
    )
    const barW = w / BAR_COUNT
    const gap = Math.max(1, Math.floor(barW * 0.12))
    const barHeights = shapeSpectrumBarHeight(bars, maxBarH, 0.58)

    for (let i = 0; i < barHeights.length; i++) {
      const v = bars[i] ?? 0
      const barH = barHeights[i] ?? 2
      const x = i * barW + gap / 2
      const y = plotBottom - barH
      const t = i / Math.max(1, barHeights.length - 1)

      const grad = ctx.createLinearGradient(0, y, 0, plotBottom)
      if (dark) {
        grad.addColorStop(0, t < 0.5 ? '#a855f7' : '#38bdf8')
        grad.addColorStop(1, t < 0.5 ? '#7c3aed' : '#2563eb')
      } else {
        if (t < 0.42) {
          grad.addColorStop(0, '#c8ef5a')
          grad.addColorStop(0.45, ring)
          grad.addColorStop(1, '#2f5c0a')
        } else if (t < 0.72) {
          grad.addColorStop(0, '#9ad42a')
          grad.addColorStop(0.5, primary)
          grad.addColorStop(1, '#3d7a0c')
        } else {
          grad.addColorStop(0, '#f0c14a')
          grad.addColorStop(0.5, '#d4921a')
          grad.addColorStop(1, '#a65a10')
        }
      }
      ctx.fillStyle = grad
      ctx.globalAlpha = dark ? 0.45 + Math.min(1, v) * 0.55 : 0.58 + Math.min(1, v) * 0.42
      ctx.fillRect(x, y, barW - gap, barH)
    }
    ctx.globalAlpha = 1

    for (const band of frequencyBandsRef.current) {
      const { lowHz, highHz } = bandRange(band)
      drawIsolatedBand(
        ctx,
        w,
        plotTop,
        plotBottom,
        plotH,
        lowHz,
        highHz,
        customBandOverlayStyle(band.id, dark),
      )
    }

    ctx.fillStyle = dark ? 'rgba(255,255,255,0.45)' : 'rgba(28,36,18,0.62)'
    ctx.font = `${Math.max(9, Math.floor(h * 0.1))}px Manrope, Inter, system-ui, sans-serif`
    ctx.textAlign = 'center'
    for (const hz of SPECTRUM_HZ_LABELS) {
      const label = hz >= 1000 ? `${hz / 1000}k` : String(hz)
      const x = hzToLogX(hz, w, MIN_HZ, MAX_HZ)
      ctx.fillText(label, x, h - Math.floor(padBottom * 0.35))
    }

    const hx = hoverCanvasXRef.current
    if (hx != null) {
      ctx.strokeStyle = dark ? 'rgba(255, 255, 255, 0.4)' : 'rgba(79, 143, 14, 0.55)'
      ctx.lineWidth = Math.max(1, dprLine())
      ctx.beginPath()
      ctx.moveTo(hx, plotTop)
      ctx.lineTo(hx, plotBottom)
      ctx.stroke()
    }
  }, [
    bandRange,
    customBandOverlayStyle,
    drawIsolatedBand,
    getFrame,
  ])

  const drawRef = useRef(draw)
  drawRef.current = draw
  const getFrameRef = useRef(getFrame)
  getFrameRef.current = getFrame
  const bandCenterHzRef = useRef(bandCenterHz)
  bandCenterHzRef.current = bandCenterHz
  const onKeyDownRef = useRef(onKeyDown)
  onKeyDownRef.current = onKeyDown
  const endPointerDragRef = useRef(endPointerDrag)
  endPointerDragRef.current = endPointerDrag
  const syncBandHitLevelsStateRef = useRef(syncBandHitLevelsState)
  syncBandHitLevelsStateRef.current = syncBandHitLevelsState

  const onPointerMove = useCallback(
    (event: React.MouseEvent) => {
      const canvas = canvasRef.current
      if (!canvas || isDraggingBandRef.current) return
      if (isBandPointerSessionActive(dragStateRef.current)) return
      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0) return
      const xCss = event.clientX - rect.left
      const scale = canvas.width / rect.width
      setHoverXCss(xCss)
      hoverCanvasXRef.current = xCss * scale
      setHoverHz(logXToHz(xCss, rect.width, MIN_HZ, MAX_HZ))
      drawRef.current()
    },
    [],
  )

  const onPointerLeave = useCallback(() => {
    if (isDraggingBandRef.current) return
    if (isBandPointerSessionActive(dragStateRef.current)) return
    setHoverHz(null)
    hoverCanvasXRef.current = null
  }, [])

  useEffect(() => {
    const ro = new ResizeObserver(() => resizeCanvas())
    if (wrapRef.current) ro.observe(wrapRef.current)

    let rafId = 0
    let pollId = 0
    let frameCount = 0
    let lastDrawMs = 0
    const minFrameMs = 1000 / GRAPH_TARGET_FPS
    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0
        return
      }

      const audioFrame = getFrameRef.current?.()
      const live = Boolean(audioFrame?.data?.length && audioFrame.isActive)

      if (live && frequencyBandsRef.current.length) {
        frameCount += 1
        const bandsForHits = frequencyBandsRef.current.map((band) => ({
          ...band,
          centerHz: bandCenterHzRef.current(band),
        }))
        bandHitStoreRef.current.update(bandsForHits, {
          data: audioFrame!.data,
          sampleRate: audioFrame!.sampleRate,
          fftSize: audioFrame!.fftSize,
        }, performance.now(), spectrumBandHalfWidthLogRef.current)
        if (frameCount % 3 === 0) {
          const next: Record<string, number> = {}
          for (const band of frequencyBandsRef.current) {
            const raw = bandHitStoreRef.current.getDisplayLevel(band.id)
            next[band.id] = Math.round(raw * 20) / 20
          }
          bandHitLevelsRef.current = next
          syncBandHitLevelsStateRef.current()
        }
      }

      if (live && now - lastDrawMs >= minFrameMs) {
        lastDrawMs = now
        drawRef.current()
      }

      if (live) {
        if (pollId) {
          window.clearInterval(pollId)
          pollId = 0
        }
        rafId = requestAnimationFrame(tick)
        return
      }

      rafId = 0
      if (!pollId) {
        drawRef.current()
        pollId = window.setInterval(startTick, 200)
      }
    }
    const startTick = () => {
      if (rafId || document.hidden) return
      rafId = requestAnimationFrame(tick)
    }
    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) cancelAnimationFrame(rafId)
        rafId = 0
        return
      }
      startTick()
    }
    resizeCanvas()
    startTick()

    const onKeyDownHandler = (event: KeyboardEvent) => onKeyDownRef.current(event)
    window.addEventListener('keydown', onKeyDownHandler)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      ro.disconnect()
      cancelAnimationFrame(rafId)
      if (pollId) window.clearInterval(pollId)
      window.removeEventListener('keydown', onKeyDownHandler)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [resizeCanvas])

  useEffect(() => {
    return () => {
      removeWindowPointerListenersRef.current?.()
      endPointerDragRef.current(false)
    }
  }, [])

  const selectedBand = selectedBandId
    ? frequencyBands.find((band) => band.id === selectedBandId) ?? null
    : null

  const bandNameInputWidthCh = Math.max(5, Math.min(14, draftBandName.length + 1))
  const bandHzInputWidthCh = Math.max(5, Math.min(12, draftBandHz.length + 1))

  const selectedBandTooltipXCss = (() => {
    canvasLayoutTick
    dragPreviewHz
    if (!selectedBand) return 0
    const canvas = canvasRef.current
    if (!canvas) return 0
    const rect = canvas.getBoundingClientRect()
    return hzToLogX(bandCenterHz(selectedBand), rect.width, MIN_HZ, MAX_HZ)
  })()

  const tooltipHz =
    isDraggingBand && (dragPreviewHz ?? dragHz) != null
      ? (dragPreviewHz ?? dragHz)
      : selectedBand
        ? bandCenterHz(selectedBand)
        : hoverHz != null
          ? hoverHz
          : null

  const tooltipXCss = isDraggingBand
    ? dragXCss
    : selectedBand
      ? selectedBandTooltipXCss
      : hoverXCss

  const tooltipTopCss = (() => {
    canvasLayoutTick
    const canvas = canvasRef.current
    if (!canvas) return 0
    const rect = canvas.getBoundingClientRect()
    return rect.height * (1 - PLOT_BOTTOM_PAD_RATIO)
  })()

  return (
    <Card
      className={cn(
        'shrink-0 gap-0 py-0',
        isDark ? 'border-white/[0.08] bg-[#121218]/90 text-white' : '',
        className,
      )}
    >
      <CardContent className="px-3 py-2.5">
        <div
          ref={wrapRef}
          className={cn(
            'freq-graph-canvas-wrap relative rounded-lg border overflow-hidden touch-none select-none',
            isDark ? 'dark border-white/[0.08]' : 'border-border bg-card',
          )}
          onPointerDown={onWrapPointerDown}
          onDoubleClick={onWrapDoubleClick}
          onPointerMove={onWrapPointerMove}
          onPointerUp={onWrapPointerUp}
          onPointerCancel={onWrapPointerUp}
        >
          <canvas
            ref={canvasRef}
            className="block w-full h-[128px] sm:h-[148px] cursor-crosshair relative z-0"
            aria-label="Real-time audio frequency spectrum"
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
          />
          {frequencyBands.map((band) => (
            <div key={band.id} className="contents">
              <div
                data-band-chip
                data-band-id={band.id}
                className={cn(
                  'absolute z-20 -translate-x-1/2 touch-none pointer-events-auto cursor-grab active:cursor-grabbing',
                  selectedBandId === band.id && !isDraggingBand && 'z-30',
                  isDraggingBand && dragStateRef.current.dragBandId === band.id && 'z-40',
                )}
                style={customBandLabelStyle(band)}
                onPointerDown={(event) => onBandPointerDown(event, band)}
                onDoubleClick={(event) => {
                  event.stopPropagation()
                  setSelectedBandId(band.id)
                  focusBandNameInput(band.id)
                }}
              >
                <span
                  data-band-label
                  draggable={false}
                  className={cn(
                    'inline-block px-2 py-1 min-w-[2.75rem] rounded border text-[10px] font-semibold tabular-nums select-none text-center touch-none cursor-grab active:cursor-grabbing',
                    customBandLabelClass(band.id),
                  )}
                >
                  {band.name}
                </span>
              </div>
              <div
                data-band-drag-zone
                data-band-id={band.id}
                className={cn(
                  'absolute z-10 touch-none rounded-sm pointer-events-auto cursor-grab active:cursor-grabbing',
                  isDraggingBand && dragStateRef.current.dragBandId === band.id
                    ? 'z-40 bg-primary/20'
                    : 'hover:bg-primary/10',
                  selectedBandId === band.id && !isDraggingBand && 'z-30',
                )}
                style={customBandDragZoneStyle(band)}
                aria-hidden="true"
                onPointerDown={(event) => onBandPointerDown(event, band)}
              />
            </div>
          ))}
          {tooltipHz != null && (
            <div
              className="freq-graph-tooltip pointer-events-none absolute z-10 px-2 py-0.5 rounded-md border border-border bg-popover text-[10px] font-medium text-popover-foreground tabular-nums shadow-lg -translate-x-1/2 -translate-y-full"
              style={{ left: `${tooltipXCss}px`, top: `${tooltipTopCss}px` }}
            >
              {formatSpectrumHz(tooltipHz)}
            </div>
          )}
        </div>

        {selectedBand ? (
          <div className="mt-2 flex flex-col gap-2">
            <div
              className={cn(
                'flex items-center gap-3 rounded-md border px-2.5 py-2',
                isDark ? 'border-white/10 bg-white/[0.04]' : 'border-border bg-muted/50',
              )}
            >
              <Label
                htmlFor="spectrum-band-width"
                className={cn(
                  'text-[11px] font-medium shrink-0',
                  isDark ? 'text-white/55' : 'text-muted-foreground',
                )}
              >
                Band width
              </Label>
              <Slider
                id="spectrum-band-width"
                className="flex-1 min-w-0"
                min={0}
                max={100}
                step={1}
                value={[Math.round(
                  ((spectrumBandHalfWidthLog - MIN_SPECTRUM_BAND_HALF_WIDTH_LOG) /
                    (MAX_SPECTRUM_BAND_HALF_WIDTH_LOG - MIN_SPECTRUM_BAND_HALF_WIDTH_LOG)) *
                  100,
                )]}
                onValueChange={(value) => {
                  const t = (value[0] ?? 0) / 100
                  onSpectrumBandHalfWidthLogChange(
                    MIN_SPECTRUM_BAND_HALF_WIDTH_LOG +
                    t * (MAX_SPECTRUM_BAND_HALF_WIDTH_LOG - MIN_SPECTRUM_BAND_HALF_WIDTH_LOG),
                  )
                }}
                aria-label="Spectrum band width"
              />
              <span
                className={cn(
                  'text-[11px] tabular-nums shrink-0 w-10 text-right',
                  isDark ? 'text-white/45' : 'text-muted-foreground',
                )}
              >
                {spectrumBandWidthPercent(spectrumBandHalfWidthLog, MIN_HZ, MAX_HZ).toFixed(1)}%
              </span>
            </div>

            <div
              className={cn(
                'flex items-center gap-3 rounded-md border px-2.5 py-2',
                isDark ? 'border-white/10 bg-white/[0.04]' : 'border-border bg-muted/50',
              )}
            >
              <Label
                htmlFor="spectrum-band-sensitivity"
                className={cn(
                  'text-[11px] font-medium shrink-0',
                  isDark ? 'text-white/55' : 'text-muted-foreground',
                )}
              >
                Band sensitivity
              </Label>
              <Slider
                id="spectrum-band-sensitivity"
                className="flex-1 min-w-0"
                min={0}
                max={100}
                step={1}
                value={[Math.round(
                  ((normalizeBandSensitivity(selectedBand.sensitivity) - MIN_BAND_SENSITIVITY) /
                    (MAX_BAND_SENSITIVITY - MIN_BAND_SENSITIVITY)) *
                  100,
                )]}
                onValueChange={(value) => {
                  const t = (value[0] ?? 0) / 100
                  patchBand(selectedBand.id, {
                    sensitivity:
                      MIN_BAND_SENSITIVITY +
                      t * (MAX_BAND_SENSITIVITY - MIN_BAND_SENSITIVITY),
                  })
                }}
                aria-label="Band sensitivity"
              />
              <span
                className={cn(
                  'text-[11px] tabular-nums shrink-0 w-10 text-right',
                  isDark ? 'text-white/45' : 'text-muted-foreground',
                )}
              >
                {`${normalizeBandSensitivity(selectedBand.sensitivity).toFixed(2)}×`}
              </span>
            </div>

            <div
              className={cn(
                'min-h-[2.75rem] flex items-center rounded-md border px-2.5 py-1.5',
                isDark ? 'border-white/10 bg-white/[0.04]' : 'border-border bg-muted/50',
              )}
            >
              <div className="flex items-center gap-2 min-w-0">
                <input
                  id={`band-rename-header-${selectedBand.id}`}
                  name={`band-rename-header-${selectedBand.id}`}
                  data-band-rename-input
                  type="text"
                  value={draftBandName}
                  style={{ width: `${bandNameInputWidthCh}ch` }}
                  className={cn(
                    'h-7 px-2 rounded-md border text-xs font-semibold outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 shrink-0',
                    isDark
                      ? 'border-white/15 text-white'
                      : 'border-input bg-background text-foreground',
                  )}
                  onChange={(e) => setDraftBandName(e.target.value)}
                  onBlur={commitBandName}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      commitBandName()
                        ; (e.target as HTMLInputElement).blur()
                    } else if (e.key === 'Escape') {
                      e.preventDefault()
                      resetBandNameDraft()
                        ; (e.target as HTMLInputElement).blur()
                    }
                  }}
                />

                <input
                  id={`band-hz-header-${selectedBand.id}`}
                  name={`band-hz-header-${selectedBand.id}`}
                  data-band-hz-input
                  type="text"
                  inputMode="decimal"
                  aria-label="Band center frequency"
                  value={draftBandHz}
                  style={{ width: `${bandHzInputWidthCh}ch` }}
                  className={cn(
                    'h-7 px-2 rounded-md border text-xs font-semibold tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 shrink-0',
                    isDark
                      ? 'border-white/15 text-white'
                      : 'border-input bg-background text-foreground',
                  )}
                  onChange={(e) => setDraftBandHz(e.target.value)}
                  onBlur={commitBandHz}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      commitBandHz()
                        ; (e.target as HTMLInputElement).blur()
                    } else if (e.key === 'Escape') {
                      e.preventDefault()
                      resetBandHzDraft()
                        ; (e.target as HTMLInputElement).blur()
                    }
                  }}
                />

                <Button
                  type="button"
                  variant="destructive"
                  size="xs"
                  appButton="spectrum-band-delete"
                  className="shrink-0 ml-auto"
                  onClick={() => removeCustomBand(selectedBand.id)}
                >
                  Delete
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        <p
          className={cn(
            'text-[9px] mt-2 pb-0.5 leading-snug',
            isDark ? 'text-white/35' : 'text-muted-foreground',
          )}
        >
          Log scale · hover for frequency · double-click empty area to add band · click band to select · drag
          to move · edit name and Hz inline · Shift for fine tuning · double-click band label to edit name
        </p>
      </CardContent>
    </Card>
  )
}
