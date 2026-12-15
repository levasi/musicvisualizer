'use client'

import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_BAND_THRESHOLD,
  DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG,
  FULL_SPECTRUM_VIEW,
  curveSourceFromBytes,
  curveSourceFromDb,
  formatSpectrumHz,
  formatSpectrumTick,
  hzFromLogDragOffset,
  hzRangeFromLogCenter,
  hzToViewX,
  isFullSpectrumView,
  logXToHz,
  normalizeSpectrumBand,
  clampSpectrumHz,
  panSpectrumView,
  sampleSpectrumCurve,
  snapSpectrumDragHz,
  spectrumBandHitHalfWidthLog,
  spectrumViewTicks,
  zoomSpectrumView,
  SPECTRUM_MAX_HZ,
  SPECTRUM_MIN_HZ,
  type SpectrumView,
} from '@/features/audio/frequencySpectrum'
import type {
  DetailSpectrumFrame,
  FrequencySpectrumFrame,
  SpectrumFrequencyBand,
} from '@/types/frequencySpectrum'
import {
  bandEnergyForSpectrumBand,
  isSpectrumBandLive,
  SpectrumBandHitTrackerStore,
} from '@/features/audio/spectrumBandHits'
import { Card, CardContent } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  readThemeColor,
  resolveBandOverlayStyle,
  type BandOverlayStyle,
} from '@/components/visualizer/audioFrequencyGraphTheme'
import { cn } from '@/lib/utils'
import styles from './AudioFrequencyGraph.module.scss'

export interface AudioFrequencyGraphProps {
  getFrame: () => FrequencySpectrumFrame | null | undefined
  frequencyBands: SpectrumFrequencyBand[]
  onFrequencyBandsChange: (bands: SpectrumFrequencyBand[]) => void
  selectedBandId: string | null
  onSelectedBandIdChange: (id: string | null) => void
  /** Double-clicking a band pill calls this (e.g. to open band settings). */
  onBandOpen?: (id: string) => void
  className?: string
  theme?: 'light' | 'dark'
}

const PLOT_BOTTOM_PAD_RATIO = 0.14
/** One curve sample every 2 CSS px. */
const CURVE_STEP_CSS_PX = 2
/** Full-scale spectrum reaches the plot top — the same 0–1 scale as the threshold line and energy fill. */
const CURVE_FILL_RATIO = 1
/** Peak-hold line falls this much of the plot height per second while playing. */
const PEAK_DECAY_PER_SEC = 0.35
const TICK_MIN_SPACING_CSS_PX = 40
const WHEEL_ZOOM_SPEED = 0.0025
const BUTTON_ZOOM_FACTOR = 0.5
/** Below one decade on screen, drags snap to whole Hz instead of 5/10/25 Hz steps. */
const FINE_SNAP_VIEW_LOG_SPAN = 1
const MIN_HZ = SPECTRUM_MIN_HZ
const MAX_HZ = SPECTRUM_MAX_HZ
const BAND_DRAG_THRESHOLD_PX = 4
/** Sidebar spectrum graph — 30fps is enough and cuts idle CPU use. */
const GRAPH_TARGET_FPS = 30
/** CSS px reserved at top of graph for band label pills. */
const BAND_PILL_STRIP_HEIGHT_PX = 28

function isBandPointerSessionActive(dragState: { pointerId: number }) {
  return dragState.pointerId >= 0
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

function viewLogSpan(view: SpectrumView) {
  return Math.log10(view.maxHz) - Math.log10(view.minHz)
}

/** Hz readout; whole Hz when zoomed in, so kHz values don't hide the detail. */
function formatGraphHz(hz: number, view: SpectrumView) {
  if (viewLogSpan(view) < FINE_SNAP_VIEW_LOG_SPAN) return `${Math.round(hz)} Hz`
  return formatSpectrumHz(hz)
}

function bandHalfWidthLog(band: SpectrumFrequencyBand) {
  return band.halfWidthLog ?? DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG
}

/** Scopes `--primary` to the band's own colour so pill and zone styles follow it. */
function bandColorVar(band: SpectrumFrequencyBand): React.CSSProperties {
  return band.color ? ({ '--primary': band.color } as React.CSSProperties) : {}
}


export function AudioFrequencyGraph({
  getFrame,
  frequencyBands,
  onFrequencyBandsChange,
  selectedBandId,
  onSelectedBandIdChange,
  onBandOpen,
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
    /** View at pointer-down on empty space; dragging pans from here when zoomed. */
    panStartView: null as SpectrumView | null,
  })
  const dragPreviewHzRef = useRef<number | null>(null)
  const dragPointerXRef = useRef(0)
  const removeWindowPointerListenersRef = useRef<(() => void) | null>(null)

  const [hoverHz, setHoverHz] = useState<number | null>(null)
  const [hoverXCss, setHoverXCss] = useState(0)
  const hoverCanvasXRef = useRef<number | null>(null)
  const [dragPreviewHz, setDragPreviewHz] = useState<number | null>(null)
  const [dragXCss, setDragXCss] = useState(0)
  const [canvasLayoutTick, setCanvasLayoutTick] = useState(0)
  // Stable setter so pointer callbacks don't re-create when the parent's handler changes.
  const onSelectedBandIdChangeRef = useRef(onSelectedBandIdChange)
  onSelectedBandIdChangeRef.current = onSelectedBandIdChange
  const setSelectedBandId = useCallback((id: string | null) => {
    onSelectedBandIdChangeRef.current(id)
  }, [])
  const [isDraggingBand, setIsDraggingBand] = useState(false)
  const [bandHitLevels, setBandHitLevels] = useState<Record<string, number>>({})
  const [view, setViewState] = useState<SpectrumView>(FULL_SPECTRUM_VIEW)
  const viewRef = useRef(view)
  const setView = useCallback((next: SpectrumView) => {
    viewRef.current = next
    setViewState(next)
  }, [])

  // Curve buffers reused across frames; peak hold is kept per FFT bin so it survives zooming.
  const curveRef = useRef(new Float32Array(0))
  /** Copy of the last detail spectrum read while playing; drawn while paused. */
  const heldDetailRef = useRef<DetailSpectrumFrame | null>(null)
  const peakCurveRef = useRef(new Float32Array(0))
  const peakBinsRef = useRef(new Float32Array(0))
  const lastCurveDrawMsRef = useRef(0)

  const frequencyBandsRef = useRef(frequencyBands)
  frequencyBandsRef.current = frequencyBands

  const isDraggingBandRef = useRef(isDraggingBand)
  isDraggingBandRef.current = isDraggingBand

  const selectedBandIdRef = useRef(selectedBandId)
  selectedBandIdRef.current = selectedBandId

  const bandHitLevelsRef = useRef(bandHitLevels)
  bandHitLevelsRef.current = bandHitLevels

  const primaryColorRef = useRef('')
  const cardColorRef = useRef('')
  useEffect(() => {
    primaryColorRef.current = readThemeColor('--primary', wrapRef.current)
    cardColorRef.current = readThemeColor('--card', wrapRef.current)
  }, [theme, canvasLayoutTick])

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
      bandHalfWidthLog(band),
      MIN_HZ,
      MAX_HZ,
    )
  }, [bandCenterHz])

  const customBandAtHz = useCallback(
    (hz: number): SpectrumFrequencyBand | null => {
      return (
        frequencyBandsRef.current.find((band) => {
          const { lowHz, highHz } = hzRangeFromLogCenter(
            bandCenterHz(band),
            spectrumBandHitHalfWidthLog(bandHalfWidthLog(band)),
            MIN_HZ,
            MAX_HZ,
          )
          return hz >= lowHz && hz <= highHz
        }) ?? null
      )
    },
    [bandCenterHz],
  )

  const clientXToHz = useCallback((clientX: number) => {
    const canvas = canvasRef.current
    if (!canvas) return MIN_HZ
    const rect = canvas.getBoundingClientRect()
    const xCss = clientX - rect.left
    return logXToHz(xCss, rect.width, viewRef.current.minHz, viewRef.current.maxHz)
  }, [])

  const resolveDragHz = useCallback((clientX: number, _bandName: string) => {
    const pointerHz = clampSpectrumHz(clientXToHz(clientX))
    const raw = hzFromLogDragOffset(pointerHz, dragStateRef.current.dragOffsetLog, MIN_HZ, MAX_HZ)
    const snapped = snapSpectrumDragHz(raw, {
      fine: dragStateRef.current.fineSnap || viewLogSpan(viewRef.current) < FINE_SNAP_VIEW_LOG_SPAN,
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
    const canvas = canvasRef.current
    if (canvas) {
      const rect = canvas.getBoundingClientRect()
      setDragXCss(clientX - rect.left)
    }
  }, [resolveDragHz])

  const addCustomBand = useCallback(
    (centerHz: number) => {
      const band = normalizeSpectrumBand({
        id: newBandId(),
        name: `Band ${frequencyBandsRef.current.length + 1}`,
        centerHz: Math.round(clampSpectrumHz(centerHz)),
      })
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

  const customBandOverlayStyle = useCallback((band: SpectrumFrequencyBand, dark: boolean): BandOverlayStyle => {
    const level = bandHitLevelsRef.current[band.id] ?? 0
    return resolveBandOverlayStyle(
      level,
      selectedBandIdRef.current,
      band.id,
      band.color || primaryColorRef.current,
      dark,
      cardColorRef.current,
    )
  }, [])

  const customBandLabelClass = useCallback((bandId: string) => {
    const level = bandHitLevelsRef.current[bandId] ?? 0
    const isHit = level >= 0.95
    const isSelected = selectedBandIdRef.current === bandId

    if (isHit) {
      return cn(styles.bandLabel, styles.bandLabelHit)
    }
    if (isSelected) {
      return cn(styles.bandLabel, styles.bandLabelSelected)
    }
    if (level > 0.12) {
      return cn(styles.bandLabel, styles.bandLabelActive)
    }
    return cn(styles.bandLabel, styles.bandLabelIdle)
  }, [])

  const customBandLabelStyle = useCallback(
    (band: SpectrumFrequencyBand) => {
      const canvas = canvasRef.current
      if (!canvas) return { display: 'none' } as const
      const rect = canvas.getBoundingClientRect()
      const centerHz = bandCenterHz(band)
      const x = hzToViewX(centerHz, rect.width, viewRef.current)
      if (x < 0 || x > rect.width) return { display: 'none' } as const
      return {
        left: `${x}px`,
        top: '4px',
        ...bandColorVar(band),
      }
    },
    [bandCenterHz],
  )

  const customBandDragZoneStyle = useCallback(
    (band: SpectrumFrequencyBand) => {
      const canvas = canvasRef.current
      if (!canvas) return { display: 'none' } as const
      const rect = canvas.getBoundingClientRect()
      const { lowHz, highHz } = bandRange(band)
      const xLo = Math.max(0, hzToViewX(lowHz, rect.width, viewRef.current))
      const xHi = Math.min(rect.width, hzToViewX(highHz, rect.width, viewRef.current))
      if (xHi <= 0 || xLo >= rect.width) return { display: 'none' } as const
      const top = BAND_PILL_STRIP_HEIGHT_PX
      const height = Math.max(
        10,
        rect.height * (1 - PLOT_BOTTOM_PAD_RATIO) - top,
      )
      return {
        ...bandColorVar(band),
        left: `${xLo}px`,
        width: `${Math.max(10, xHi - xLo)}px`,
        top: `${top}px`,
        height: `${height}px`,
      }
    },
    [bandRange],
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
      dragStateRef.current.panStartView = null
      dragStateRef.current.pointerDownClientX = 0
      dragStateRef.current.startCenterHz = 0
      dragStateRef.current.pointerId = -1
      dragStateRef.current.didDrag = false
      dragPreviewHzRef.current = null
      setDragPreviewHz(null)
      setIsDraggingBand(false)
    },
    [patchBand, releasePointerCapture, removeWindowPointerListeners, resolveDragHz],
  )

  const beginBandDrag = useCallback(
    (event: React.PointerEvent, band: SpectrumFrequencyBand) => {
      const pointerHz = clampSpectrumHz(clientXToHz(event.clientX))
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
    const { dragBandId, dragBandName, panStartView } = dragStateRef.current
    if (!dragBandId) {
      // Drag on empty space pans the zoomed view.
      if (!panStartView || isFullSpectrumView(panStartView)) return
      const rect = canvasRef.current?.getBoundingClientRect()
      if (!rect || rect.width <= 0) return
      const dx = event.clientX - dragStateRef.current.pointerDownClientX
      if (Math.abs(dx) <= BAND_DRAG_THRESHOLD_PX && !dragStateRef.current.didDrag) return
      event.preventDefault()
      dragStateRef.current.didDrag = true
      setView(panSpectrumView(panStartView, -dx / rect.width))
      return
    }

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
      dragStateRef.current.panStartView = viewRef.current
      safeSetPointerCapture(wrapRef.current, event.pointerId)
      attachWindowPointerListeners()
    },
    [attachWindowPointerListeners, beginBandDrag, clientXToHz, customBandAtHz, setSelectedBandId],
  )

  const onBandOpenRef = useRef(onBandOpen)
  onBandOpenRef.current = onBandOpen

  const onWrapDoubleClick = useCallback(
    (event: React.MouseEvent) => {
      const chip = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>('[data-band-chip]')
      if (chip?.dataset.bandId) {
        setSelectedBandId(chip.dataset.bandId)
        onBandOpenRef.current?.(chip.dataset.bandId)
        return
      }
      if ((event.target as HTMLElement).closest('button')) return
      if ((event.target as HTMLElement).closest('[data-band-drag-zone]')) return

      const hz = clientXToHz(event.clientX)
      const hit = customBandAtHz(hz)
      if (hit) return

      event.preventDefault()
      addCustomBand(hz)
    },
    [addCustomBand, clientXToHz, customBandAtHz, setSelectedBandId],
  )

  const onKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      const active = document.activeElement
      if (active && active !== document.body && !wrapRef.current?.contains(active)) return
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
      thresholdY: number,
      energyY: number,
    ) => {
      const xLo = hzToViewX(lowHz, w, viewRef.current)
      const xHi = hzToViewX(highHz, w, viewRef.current)
      if (xHi < 0 || xLo > w) return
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

      // Band energy level (same scale as the threshold marker).
      ctx.fillStyle = style.edge
      ctx.globalAlpha = 0.35
      ctx.fillRect(xLo, energyY, bandW, plotBottom - energyY)
      ctx.globalAlpha = 1

      // Hit threshold marker.
      ctx.strokeStyle = style.edge
      ctx.lineWidth = Math.max(1.5, dprLine() * 1.5)
      ctx.beginPath()
      ctx.moveTo(xLo, thresholdY)
      ctx.lineTo(xHi, thresholdY)
      ctx.stroke()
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

    const dark = themeRef.current === 'dark'
    const cardBg = cardColorRef.current || (dark ? '#0e0e14' : '#fffaf0')
    const primary = primaryColorRef.current || (dark ? '#8dba13' : '#4f8f0e')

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

    const view = viewRef.current
    const dpr = window.devicePixelRatio || 1
    const ticks = spectrumViewTicks(view, w, TICK_MIN_SPACING_CSS_PX * dpr)
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(79,143,14,0.16)'
    ctx.lineWidth = 1
    for (const hz of ticks) {
      const x = hzToViewX(hz, w, view)
      ctx.beginPath()
      ctx.moveTo(x, plotTop)
      ctx.lineTo(x, plotBottom)
      ctx.stroke()
    }

    // Prefer the high-resolution analyser; fall back to the hit-detection bytes.
    // While paused the detail analyser keeps taking in silence, so redraw the copy
    // kept from the last playing frame (it matches the frozen hit-detection bytes).
    let detail: DetailSpectrumFrame | null = null
    if (frame.isActive) {
      const live = frame.getDetail?.() ?? null
      if (live) {
        const held = heldDetailRef.current
        const db = held?.db.length === live.db.length ? held.db : new Float32Array(live.db.length)
        db.set(live.db)
        heldDetailRef.current = { ...live, db }
        detail = heldDetailRef.current
      }
    } else {
      detail = heldDetailRef.current
    }
    const source = detail
      ? curveSourceFromDb(detail.db, detail.sampleRate, detail.fftSize, detail.minDb, detail.maxDb)
      : curveSourceFromBytes(frame.data, frame.sampleRate, frame.fftSize)

    const columns = Math.max(16, Math.ceil(w / Math.max(1, CURVE_STEP_CSS_PX * dpr)))
    if (curveRef.current.length !== columns) {
      curveRef.current = new Float32Array(columns)
      peakCurveRef.current = new Float32Array(columns)
    }
    const curve = sampleSpectrumCurve(source, view, curveRef.current)

    // Peak hold per bin: falls while playing, freezes while paused so peaks can be inspected.
    const nowMs = performance.now()
    const dt = Math.min(0.1, Math.max(0, (nowMs - lastCurveDrawMsRef.current) / 1000))
    lastCurveDrawMsRef.current = nowMs
    if (peakBinsRef.current.length !== source.values.length) {
      peakBinsRef.current = new Float32Array(source.values.length).fill(-Infinity)
    }
    const peakBins = peakBinsRef.current
    const decay = frame.isActive ? (PEAK_DECAY_PER_SEC * dt) / source.scale : 0
    for (let b = 0; b < peakBins.length; b++) {
      const v = source.values[b]!
      const held = peakBins[b]! - decay
      peakBins[b] = v > held ? v : held
    }
    const peakCurve = sampleSpectrumCurve({ ...source, values: peakBins }, view, peakCurveRef.current)

    const colW = w / columns
    const fillH = plotH * CURVE_FILL_RATIO
    const yAt = (v: number) => plotBottom - v * fillH

    ctx.beginPath()
    ctx.moveTo(0, plotBottom)
    ctx.lineTo(0, yAt(curve[0] ?? 0))
    for (let i = 0; i < columns; i++) ctx.lineTo((i + 0.5) * colW, yAt(curve[i]!))
    ctx.lineTo(w, yAt(curve[columns - 1] ?? 0))
    ctx.lineTo(w, plotBottom)
    ctx.closePath()
    ctx.fillStyle = primary
    ctx.globalAlpha = dark ? 0.3 : 0.24
    ctx.fill()

    ctx.beginPath()
    ctx.moveTo(0, yAt(curve[0] ?? 0))
    for (let i = 0; i < columns; i++) ctx.lineTo((i + 0.5) * colW, yAt(curve[i]!))
    ctx.strokeStyle = primary
    ctx.globalAlpha = 0.95
    ctx.lineWidth = Math.max(1, 1.5 * dpr)
    ctx.lineJoin = 'round'
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(0, yAt(peakCurve[0] ?? 0))
    for (let i = 0; i < columns; i++) ctx.lineTo((i + 0.5) * colW, yAt(peakCurve[i]!))
    ctx.globalAlpha = dark ? 0.5 : 0.45
    ctx.lineWidth = Math.max(1, dpr)
    ctx.stroke()
    ctx.globalAlpha = 1

    for (const band of frequencyBandsRef.current) {
      const { lowHz, highHz } = bandRange(band)
      const threshold = Math.min(1, band.threshold ?? DEFAULT_BAND_THRESHOLD)
      drawIsolatedBand(
        ctx,
        w,
        plotTop,
        plotBottom,
        plotH,
        lowHz,
        highHz,
        customBandOverlayStyle(band, dark),
        // Threshold and band energy share a fixed scale: 0 at the plot bottom, 1 at the top.
        plotBottom - threshold * plotH,
        plotBottom - bandEnergyForSpectrumBand(band, frame) * plotH,
      )
    }

    ctx.fillStyle = dark ? 'rgba(255,255,255,0.45)' : 'rgba(28,36,18,0.62)'
    ctx.font = `${Math.max(9, Math.floor(h * 0.1))}px Manrope, Inter, system-ui, sans-serif`
    ctx.textAlign = 'center'
    for (const hz of ticks) {
      const x = hzToViewX(hz, w, view)
      ctx.fillText(formatSpectrumTick(hz), x, h - Math.floor(padBottom * 0.35))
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

  /** True while the rAF loop is drawing live audio frames. */
  const liveRef = useRef(false)

  // Redraw on band edits and drag moves when the live loop isn't already drawing.
  useEffect(() => {
    if (!liveRef.current) drawRef.current()
  }, [frequencyBands, dragPreviewHz, view])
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
      setHoverHz(logXToHz(xCss, rect.width, viewRef.current.minHz, viewRef.current.maxHz))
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
      liveRef.current = live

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
        }, performance.now())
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

  // Wheel zooms around the cursor; horizontal scroll (or Shift + wheel) pans.
  // Fully zoomed out, scrolling down falls through to the page.
  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const onWheel = (event: WheelEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect()
      if (!rect || rect.width <= 0) return
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.width : 1
      const dx = (event.shiftKey ? event.deltaY : event.deltaX) * unit
      const dy = event.shiftKey ? 0 : event.deltaY * unit
      const current = viewRef.current
      const zoomedOut = isFullSpectrumView(current)

      if (Math.abs(dx) > Math.abs(dy)) {
        if (zoomedOut) return
        event.preventDefault()
        setView(panSpectrumView(current, dx / rect.width))
        return
      }
      if (!dy || (dy > 0 && zoomedOut)) return
      event.preventDefault()
      const anchorHz = logXToHz(event.clientX - rect.left, rect.width, current.minHz, current.maxHz)
      setView(zoomSpectrumView(current, anchorHz, Math.exp(dy * WHEEL_ZOOM_SPEED)))
    }
    wrap.addEventListener('wheel', onWheel, { passive: false })
    return () => wrap.removeEventListener('wheel', onWheel)
  }, [setView])

  /** Zoom buttons anchor on the selected band when it's on screen, else the view centre. */
  const zoomBy = useCallback((factor: number) => {
    const current = viewRef.current
    const selected = frequencyBandsRef.current.find((b) => b.id === selectedBandIdRef.current)
    const anchorHz =
      selected && selected.centerHz >= current.minHz && selected.centerHz <= current.maxHz
        ? selected.centerHz
        : Math.sqrt(current.minHz * current.maxHz)
    setView(zoomSpectrumView(current, anchorHz, factor))
  }, [setView])

  useEffect(() => {
    return () => {
      removeWindowPointerListenersRef.current?.()
      endPointerDragRef.current(false)
    }
  }, [])

  const anySolo = frequencyBands.some((band) => band.solo)
  const selectedBand = selectedBandId
    ? frequencyBands.find((band) => band.id === selectedBandId) ?? null
    : null


  const selectedBandTooltipXCss = (() => {
    canvasLayoutTick
    dragPreviewHz
    if (!selectedBand) return 0
    const canvas = canvasRef.current
    if (!canvas) return 0
    const rect = canvas.getBoundingClientRect()
    view
    return hzToViewX(bandCenterHz(selectedBand), rect.width, viewRef.current)
  })()

  const tooltipHz =
    isDraggingBand && dragPreviewHz != null
      ? dragPreviewHz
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
        styles.graph,
        isDark && styles.dark,
        className,
      )}
    >
      <CardContent className={styles.content}>
        <div
          ref={wrapRef}
          className={cn(
            styles.canvasWrap,
            isDark && styles.canvasWrapDark,
          )}
          onPointerDown={onWrapPointerDown}
          onDoubleClick={onWrapDoubleClick}
          onPointerMove={onWrapPointerMove}
          onPointerUp={onWrapPointerUp}
          onPointerCancel={onWrapPointerUp}
        >
          <canvas
            ref={canvasRef}
            className={styles.canvas}
            aria-label="Real-time audio frequency spectrum"
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
          />
          {frequencyBands.map((band) => (
            <div key={band.id} className="contents">
              <Tooltip open={isDraggingBand ? false : undefined}>
                <TooltipTrigger asChild>
                  <div
                    data-band-chip
                    data-band-id={band.id}
                    className={cn(
                      styles.bandChip,
                      selectedBandId === band.id && !isDraggingBand && styles.bandChipSelected,
                      isDraggingBand && dragStateRef.current.dragBandId === band.id && styles.bandChipDragging,
                      !isSpectrumBandLive(band, anySolo) && styles.bandChipMuted,
                    )}
                    style={customBandLabelStyle(band)}
                    onPointerDown={(event) => onBandPointerDown(event, band)}
                  >
                    <span
                      data-band-label
                      draggable={false}
                      className={customBandLabelClass(band.id)}
                    >
                      {band.name}
                    </span>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={6} className="layer-tooltip">
                  Double-click to open
                </TooltipContent>
              </Tooltip>
              <div
                data-band-drag-zone
                data-band-id={band.id}
                className={cn(
                  styles.bandZone,
                  isDraggingBand && dragStateRef.current.dragBandId === band.id && styles.bandZoneDragging,
                  selectedBandId === band.id && !isDraggingBand && styles.bandZoneSelected,
                )}
                style={customBandDragZoneStyle(band)}
                aria-hidden="true"
                onPointerDown={(event) => onBandPointerDown(event, band)}
              />
            </div>
          ))}
          <div className={styles.zoomBar}>
            {!isFullSpectrumView(view) && (
              <span className={styles.zoomRange}>
                {formatGraphHz(view.minHz, view)} – {formatGraphHz(view.maxHz, view)}
              </span>
            )}
            <button
              type="button"
              className={styles.zoomButton}
              onClick={() => zoomBy(1 / BUTTON_ZOOM_FACTOR)}
              disabled={isFullSpectrumView(view)}
              aria-label="Zoom out"
              title="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              className={styles.zoomButton}
              onClick={() => zoomBy(BUTTON_ZOOM_FACTOR)}
              aria-label="Zoom in (or scroll on the graph)"
              title="Zoom in — or scroll on the graph; drag empty space to pan"
            >
              +
            </button>
            {!isFullSpectrumView(view) && (
              <button
                type="button"
                className={styles.zoomButton}
                onClick={() => setView(FULL_SPECTRUM_VIEW)}
                title="Show 20 Hz – 16 kHz"
              >
                Reset
              </button>
            )}
          </div>
          {tooltipHz != null && (
            <div
              className={styles.tooltip}
              style={{ left: `${tooltipXCss}px`, top: `${tooltipTopCss}px` }}
            >
              {formatGraphHz(tooltipHz, view)}
            </div>
          )}
        </div>

      </CardContent>
    </Card>
  )
}
