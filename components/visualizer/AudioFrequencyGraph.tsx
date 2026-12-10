'use client'

import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_BAND_THRESHOLD,
  DEFAULT_SPECTRUM_BAND_HALF_WIDTH_LOG,
  formatSpectrumHz,
  hzFromLogDragOffset,
  hzRangeFromLogCenter,
  hzToLogX,
  logXToHz,
  normalizeSpectrumBand,
  clampSpectrumHz,
  sampleSpectrumBars,
  shapeSpectrumBarHeight,
  snapSpectrumDragHz,
  spectrumBandHitHalfWidthLog,
  SPECTRUM_HZ_LABELS,
  SPECTRUM_MAX_HZ,
  SPECTRUM_MIN_HZ,
} from '@/utils/frequencySpectrum'
import type { FrequencySpectrumFrame, SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import {
  bandEnergyForSpectrumBand,
  isSpectrumBandLive,
  SpectrumBandHitTrackerStore,
} from '@/utils/spectrumBandHits'
import { Card, CardContent } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  readThemeColor,
  resolveBandOverlayStyle,
  type BandOverlayStyle,
} from '@/components/visualizer/audioFrequencyGraphTheme'
import { cn } from '@/lib/utils'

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
const BAR_COUNT = 72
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
  const ringColorRef = useRef('')
  useEffect(() => {
    primaryColorRef.current = readThemeColor('--primary', wrapRef.current)
    cardColorRef.current = readThemeColor('--card', wrapRef.current)
    ringColorRef.current = readThemeColor('--ring', wrapRef.current)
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
    return logXToHz(xCss, rect.width, MIN_HZ, MAX_HZ)
  }, [])

  const resolveDragHz = useCallback((clientX: number, _bandName: string) => {
    const pointerHz = clampSpectrumHz(clientXToHz(clientX))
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
      return 'freq-graph-band-label freq-graph-band-label-hit'
    }
    if (isSelected) {
      return 'freq-graph-band-label freq-graph-band-label-selected'
    }
    if (level > 0.12) {
      return 'freq-graph-band-label freq-graph-band-label-active'
    }
    return 'freq-graph-band-label freq-graph-band-label-idle'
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
      const xLo = hzToLogX(lowHz, rect.width, MIN_HZ, MAX_HZ)
      const xHi = hzToLogX(highHz, rect.width, MIN_HZ, MAX_HZ)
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

  /** True while the rAF loop is drawing live audio frames. */
  const liveRef = useRef(false)

  // Redraw on band edits and drag moves when the live loop isn't already drawing.
  useEffect(() => {
    if (!liveRef.current) drawRef.current()
  }, [frequencyBands, dragPreviewHz])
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
    return hzToLogX(bandCenterHz(selectedBand), rect.width, MIN_HZ, MAX_HZ)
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
        'freq-graph',
        isDark && 'freq-graph-dark',
        className,
      )}
    >
      <CardContent className="freq-graph-content">
        <div
          ref={wrapRef}
          className={cn(
            'freq-graph-canvas-wrap',
            isDark && 'freq-graph-canvas-wrap-dark',
          )}
          onPointerDown={onWrapPointerDown}
          onDoubleClick={onWrapDoubleClick}
          onPointerMove={onWrapPointerMove}
          onPointerUp={onWrapPointerUp}
          onPointerCancel={onWrapPointerUp}
        >
          <canvas
            ref={canvasRef}
            className="freq-graph-canvas"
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
                      'freq-graph-band-chip',
                      selectedBandId === band.id && !isDraggingBand && 'freq-graph-band-chip-selected',
                      isDraggingBand && dragStateRef.current.dragBandId === band.id && 'freq-graph-band-chip-dragging',
                      !isSpectrumBandLive(band, anySolo) && 'freq-graph-band-chip-muted',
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
                  'freq-graph-band-zone',
                  isDraggingBand && dragStateRef.current.dragBandId === band.id && 'freq-graph-band-zone-dragging',
                  selectedBandId === band.id && !isDraggingBand && 'freq-graph-band-zone-selected',
                )}
                style={customBandDragZoneStyle(band)}
                aria-hidden="true"
                onPointerDown={(event) => onBandPointerDown(event, band)}
              />
            </div>
          ))}
          {tooltipHz != null && (
            <div
              className="freq-graph-tooltip"
              style={{ left: `${tooltipXCss}px`, top: `${tooltipTopCss}px` }}
            >
              {formatSpectrumHz(tooltipHz)}
            </div>
          )}
        </div>

      </CardContent>
    </Card>
  )
}
