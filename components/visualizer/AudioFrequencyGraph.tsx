'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  formatSpectrumHz,
  hzFromLogDragOffset,
  hzRangeFromLogCenter,
  hzToLogX,
  logXToHz,
  sampleSpectrumBars,
  shapeSpectrumBarHeight,
  snapSpectrumDragHz,
  SPECTRUM_BAND_HALF_WIDTH_LOG,
  SPECTRUM_HZ_LABELS,
} from '@/utils/frequencySpectrum'
import type { FrequencySpectrumFrame, SpectrumFrequencyBand } from '@/types/frequencySpectrum'
import { SpectrumBandHitTrackerStore } from '@/utils/spectrumBandHits'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export interface AudioFrequencyGraphProps {
  getFrame: () => FrequencySpectrumFrame | null | undefined
  frequencyBands: SpectrumFrequencyBand[]
  onFrequencyBandsChange: (bands: SpectrumFrequencyBand[]) => void
  className?: string
  theme?: 'light' | 'dark'
}

const PLOT_BOTTOM_PAD_RATIO = 0.14
const PLOT_TOP_RATIO = 0.1
const BAR_COUNT = 72
const MIN_HZ = 20
const MAX_HZ = 16_000
/** Wider hit target than the drawn band overlay for easier grab/drag. */
const SPECTRUM_BAND_HIT_HALF_WIDTH_LOG = 0.022

interface BandOverlayStyle {
  fill: string
  stroke: string
  edge: string
}

const CUSTOM_STYLE: BandOverlayStyle = {
  fill: 'rgba(0, 0, 0, 0.06)',
  stroke: 'rgba(0, 0, 0, 0.22)',
  edge: 'rgba(0, 0, 0, 0.12)',
}

const CUSTOM_STYLE_SELECTED: BandOverlayStyle = {
  fill: 'rgba(0, 0, 0, 0.1)',
  stroke: 'rgba(0, 0, 0, 0.45)',
  edge: 'rgba(0, 0, 0, 0.2)',
}

const CUSTOM_STYLE_HIT: BandOverlayStyle = {
  fill: 'rgba(0, 0, 0, 0.16)',
  stroke: 'rgba(0, 0, 0, 0.65)',
  edge: 'rgba(0, 0, 0, 0.28)',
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
  })
  const dragPreviewHzRef = useRef<number | null>(null)
  const dragPointerXRef = useRef(0)
  const removeWindowPointerListenersRef = useRef<(() => void) | null>(null)

  const [hoverHz, setHoverHz] = useState<number | null>(null)
  const [hoverXCss, setHoverXCss] = useState(0)
  const [hoverCanvasX, setHoverCanvasX] = useState<number | null>(null)
  const [dragPreviewHz, setDragPreviewHz] = useState<number | null>(null)
  const [dragHz, setDragHz] = useState<number | null>(null)
  const [dragXCss, setDragXCss] = useState(0)
  const [canvasLayoutTick, setCanvasLayoutTick] = useState(0)
  const [selectedBandId, setSelectedBandId] = useState<string | null>(null)
  const [editingBandId, setEditingBandId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [isDraggingBand, setIsDraggingBand] = useState(false)
  const [bandHitLevels, setBandHitLevels] = useState<Record<string, number>>({})

  const frequencyBandsRef = useRef(frequencyBands)
  frequencyBandsRef.current = frequencyBands

  const isDraggingBandRef = useRef(isDraggingBand)
  isDraggingBandRef.current = isDraggingBand

  const selectedBandIdRef = useRef(selectedBandId)
  selectedBandIdRef.current = selectedBandId

  const editingBandIdRef = useRef(editingBandId)
  editingBandIdRef.current = editingBandId

  const bandHitLevelsRef = useRef(bandHitLevels)
  bandHitLevelsRef.current = bandHitLevels

  useEffect(() => {
    const syncLabelHits = () => {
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
    }
    const id = window.setInterval(syncLabelHits, 150)
    return () => window.clearInterval(id)
  }, [])

  const tooltipHz =
    isDraggingBand && (dragPreviewHz ?? dragHz) != null
      ? (dragPreviewHz ?? dragHz)
      : !isDraggingBand && hoverHz != null
        ? hoverHz
        : null

  const tooltipXCss = isDraggingBand ? dragXCss : hoverXCss

  const tooltipTopCss = (() => {
    canvasLayoutTick
    const canvas = canvasRef.current
    if (!canvas) return 0
    const rect = canvas.getBoundingClientRect()
    return rect.height * (1 - PLOT_BOTTOM_PAD_RATIO)
  })()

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
    return hzRangeFromLogCenter(bandCenterHz(band), SPECTRUM_BAND_HALF_WIDTH_LOG, MIN_HZ, MAX_HZ)
  }, [bandCenterHz])

  const bandHitRange = useCallback((band: SpectrumFrequencyBand) => {
    return hzRangeFromLogCenter(
      bandCenterHz(band),
      SPECTRUM_BAND_HIT_HALF_WIDTH_LOG,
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
      if (editingBandIdRef.current === id) setEditingBandId(null)
    },
    [setBands],
  )

  const customBandOverlayStyle = useCallback((bandId: string): BandOverlayStyle => {
    const level = bandHitLevelsRef.current[bandId] ?? 0
    if (level >= 0.95) return CUSTOM_STYLE_HIT
    if (selectedBandIdRef.current === bandId) return CUSTOM_STYLE_SELECTED
    return CUSTOM_STYLE
  }, [])

  const customBandLabelClass = useCallback((bandId: string) => {
    const level = bandHitLevelsRef.current[bandId] ?? 0
    const isHit = level >= 0.95
    const isSelected = selectedBandIdRef.current === bandId

    if (isHit) {
      return 'border-primary bg-primary/10 text-primary-foreground shadow-sm transition-[box-shadow,color,background-color,border-color] duration-75'
    }
    if (isSelected) {
      return 'border-primary bg-popover text-primary'
    }
    if (level > 0.12) {
      return 'border-primary/50 bg-popover text-foreground'
    }
    return 'border-border bg-popover text-muted-foreground'
  }, [])

  const customBandLabelStyle = useCallback(
    (band: SpectrumFrequencyBand) => {
      const canvas = canvasRef.current
      if (!canvas) return {}
      const rect = canvas.getBoundingClientRect()
      const centerHz = bandCenterHz(band)
      const { lowHz, highHz } = hzRangeFromLogCenter(
        centerHz,
        SPECTRUM_BAND_HALF_WIDTH_LOG,
        MIN_HZ,
        MAX_HZ,
      )
      const xLo = hzToLogX(lowHz, rect.width, MIN_HZ, MAX_HZ)
      const xHi = hzToLogX(highHz, rect.width, MIN_HZ, MAX_HZ)
      return {
        left: `${(xLo + xHi) / 2}px`,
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
      const top = rect.height * PLOT_TOP_RATIO
      const height = rect.height * (1 - PLOT_BOTTOM_PAD_RATIO) - top
      return {
        left: `${xLo}px`,
        width: `${Math.max(10, xHi - xLo)}px`,
        top: `${top}px`,
        height: `${Math.max(10, height)}px`,
      }
    },
    [bandHitRange],
  )

  const removeWindowPointerListeners = useCallback(() => {
    removeWindowPointerListenersRef.current?.()
    removeWindowPointerListenersRef.current = null
  }, [])

  const releasePointerCapture = useCallback((pointerId: number) => {
    safeReleasePointerCapture(wrapRef.current, pointerId)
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
      dragPreviewHzRef.current = centerHz
      setDragPreviewHz(centerHz)
      setIsDraggingBand(true)
      applyDragPreview(event.clientX, band.name)

      safeSetPointerCapture(wrapRef.current, event.pointerId)
      event.preventDefault()
    },
    [clientXToHz, applyDragPreview],
  )

  const handleWindowPointerMoveRef = useRef<(event: PointerEvent) => void>(() => {})
  const handleWindowPointerUpRef = useRef<(event: PointerEvent) => void>(() => {})

  handleWindowPointerMoveRef.current = (event: PointerEvent) => {
    if (event.pointerId !== dragStateRef.current.pointerId) return
    const { dragBandId, dragBandName } = dragStateRef.current
    if (!dragBandId) return

    event.preventDefault()
    dragStateRef.current.fineSnap = event.shiftKey
    if (Math.abs(event.clientX - dragStateRef.current.pointerDownClientX) > 1) {
      dragStateRef.current.didDrag = true
    }
    setIsDraggingBand(true)
    applyDragPreview(event.clientX, dragBandName)
  }

  handleWindowPointerUpRef.current = (event: PointerEvent) => {
    if (event.pointerId !== dragStateRef.current.pointerId) return

    const wasDragging = dragStateRef.current.didDrag
    const pointerDownHz = dragStateRef.current.pointerDownHz
    const dragBandId = dragStateRef.current.dragBandId
    const moved =
      wasDragging ||
      Math.abs(event.clientX - dragStateRef.current.pointerDownClientX) > 1

    if (dragBandId && moved) {
      endPointerDrag(true, event.clientX)
    } else {
      endPointerDrag(false)
    }

    if (!wasDragging && pointerDownHz != null && !dragBandId) {
      const hit = customBandAtHz(pointerDownHz)
      if (!hit) addCustomBand(pointerDownHz)
    }

    dragStateRef.current.pointerDownHz = null
    dragStateRef.current.didDrag = false
  }

  const attachWindowPointerListeners = useCallback(() => {
    removeWindowPointerListeners()
    const onMove = (event: PointerEvent) => handleWindowPointerMoveRef.current(event)
    const onUp = (event: PointerEvent) => handleWindowPointerUpRef.current(event)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    removeWindowPointerListenersRef.current = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [removeWindowPointerListeners])

  const onBandPointerDown = useCallback(
    (event: React.PointerEvent, band: SpectrumFrequencyBand) => {
      if (event.button !== 0) return
      if (editingBandIdRef.current) return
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
      if (editingBandIdRef.current) return
      if ((event.target as HTMLElement).closest('input[data-band-rename]')) return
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

  const startRename = useCallback((band: SpectrumFrequencyBand) => {
    setEditingBandId(band.id)
    setEditingName(band.name)
    setSelectedBandId(band.id)
    requestAnimationFrame(() => {
      const input = document.querySelector<HTMLInputElement>(`[data-band-rename="${band.id}"]`)
      input?.focus()
      input?.select()
    })
  }, [])

  const commitRename = useCallback(() => {
    const id = editingBandIdRef.current
    if (!id) return
    const name = editingName.trim()
    if (name) {
      patchBand(id, { name })
    }
    setEditingBandId(null)
    setEditingName('')
  }, [editingName, patchBand])

  const cancelRename = useCallback(() => {
    setEditingBandId(null)
    setEditingName('')
  }, [])

  const onKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (editingBandIdRef.current) return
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

      ctx.fillStyle = style.fill
      ctx.fillRect(xLo, plotTop, xHi - xLo, plotH)
      ctx.strokeStyle = style.stroke
      ctx.lineWidth = Math.max(1, dprLine())
      ctx.strokeRect(xLo, plotTop, xHi - xLo, plotH)

      ctx.strokeStyle = style.edge
      ctx.setLineDash([4 * (window.devicePixelRatio || 1), 4 * (window.devicePixelRatio || 1)])
      ctx.beginPath()
      ctx.moveTo(xLo, plotTop)
      ctx.lineTo(xLo, plotBottom)
      ctx.moveTo(xHi, plotTop)
      ctx.lineTo(xHi, plotBottom)
      ctx.stroke()
      ctx.setLineDash([])
    },
    [],
  )

  const isDark = theme === 'dark'
  const themeRef = useRef(theme)
  themeRef.current = theme

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    resizeCanvas()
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

    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = dark ? '#0e0e14' : '#fafafa'
    ctx.fillRect(0, 0, w, h)

    const frame = getFrame?.()
    if (!frame?.data?.length || !frame.isActive) {
      ctx.fillStyle = dark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)'
      ctx.font = `${Math.floor(h * 0.12)}px Inter, system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.fillText('Load audio to see spectrum', w / 2, h / 2)
      return
    }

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
        customBandOverlayStyle(band.id),
      )
    }

    for (const hz of SPECTRUM_HZ_LABELS) {
      const x = hzToLogX(hz, w, MIN_HZ, MAX_HZ)
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'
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

      const grad = ctx.createLinearGradient(0, y, 0, plotBottom)
      if (dark) {
        const t = i / Math.max(1, barHeights.length - 1)
        grad.addColorStop(0, t < 0.5 ? '#a855f7' : '#38bdf8')
        grad.addColorStop(1, t < 0.5 ? '#7c3aed' : '#2563eb')
      } else {
        grad.addColorStop(0, '#525252')
        grad.addColorStop(0.5, '#737373')
        grad.addColorStop(1, '#a3a3a3')
      }
      ctx.fillStyle = grad
      ctx.globalAlpha = dark ? 0.45 + Math.min(1, v) * 0.55 : 0.3 + Math.min(1, v) * 0.55
      ctx.fillRect(x, y, barW - gap, barH)
    }
    ctx.globalAlpha = 1

    ctx.fillStyle = dark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)'
    ctx.font = `${Math.max(9, Math.floor(h * 0.1))}px Inter, system-ui, sans-serif`
    ctx.textAlign = 'center'
    for (const hz of SPECTRUM_HZ_LABELS) {
      const label = hz >= 1000 ? `${hz / 1000}k` : String(hz)
      const x = hzToLogX(hz, w, MIN_HZ, MAX_HZ)
      ctx.fillText(label, x, h - Math.floor(padBottom * 0.35))
    }

    const hx = hoverCanvasX
    if (hx != null) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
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
    hoverCanvasX,
    resizeCanvas,
  ])

  const onPointerMove = useCallback(
    (event: React.MouseEvent) => {
      const canvas = canvasRef.current
      if (!canvas || isDraggingBandRef.current) return
      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0) return
      const xCss = event.clientX - rect.left
      const scale = canvas.width / rect.width
      setHoverXCss(xCss)
      setHoverCanvasX(xCss * scale)
      setHoverHz(logXToHz(xCss, rect.width, MIN_HZ, MAX_HZ))
    },
    [],
  )

  const onPointerLeave = useCallback(() => {
    if (isDraggingBandRef.current) return
    setHoverHz(null)
    setHoverCanvasX(null)
  }, [])

  useEffect(() => {
    const ro = new ResizeObserver(() => resizeCanvas())
    if (wrapRef.current) ro.observe(wrapRef.current)

    let rafId = 0
    const tick = () => {
      const frame = getFrame?.()
      if (frame?.data?.length && frame.isActive && frequencyBandsRef.current.length) {
        const bandsForHits = frequencyBandsRef.current.map((band) => ({
          ...band,
          centerHz: bandCenterHz(band),
        }))
        bandHitStoreRef.current.update(bandsForHits, {
          data: frame.data,
          sampleRate: frame.sampleRate,
          fftSize: frame.fftSize,
        })
        const next: Record<string, number> = {}
        for (const band of frequencyBandsRef.current) {
          const raw = bandHitStoreRef.current.getDisplayLevel(band.id)
          next[band.id] = Math.round(raw * 20) / 20
        }
        bandHitLevelsRef.current = next
      } else {
        bandHitLevelsRef.current = {}
      }

      draw()
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)

    window.addEventListener('keydown', onKeyDown)

    return () => {
      ro.disconnect()
      cancelAnimationFrame(rafId)
      removeWindowPointerListeners()
      endPointerDrag(false)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [bandCenterHz, draw, endPointerDrag, getFrame, onKeyDown, removeWindowPointerListeners, resizeCanvas])

  return (
    <Card
      className={cn(
        'shrink-0 gap-0 py-0',
        isDark ? 'border-white/[0.08] bg-[#121218]/90 text-white' : '',
        className,
      )}
    >
      <CardHeader
        className={cn('px-4 py-2.5 border-b shrink-0', isDark ? 'border-white/[0.08]' : '')}
      >
        <CardTitle
          className={cn(
            'text-[11px] font-semibold uppercase tracking-widest',
            isDark ? 'text-white/55' : 'text-sm font-medium normal-case tracking-normal',
          )}
        >
          Frequency spectrum
        </CardTitle>
      </CardHeader>
      <CardContent className="px-3 py-2.5">
      <div
        ref={wrapRef}
        className={cn(
          'freq-graph-canvas-wrap relative rounded-lg border overflow-hidden touch-none select-none',
          isDark ? 'border-white/[0.08] bg-[#0e0e14]' : 'border-border bg-muted',
        )}
        onPointerDown={onWrapPointerDown}
      >
        <canvas
          ref={canvasRef}
          className="block w-full h-[128px] sm:h-[148px] cursor-crosshair relative z-0"
          aria-label="Real-time audio frequency spectrum"
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        />
        {frequencyBands.map((band) => (
          <div
            key={`drag-${band.id}`}
            data-band-drag-zone
            data-band-id={band.id}
            className={[
              'absolute z-10 touch-none rounded-sm pointer-events-auto',
              isDraggingBand && dragStateRef.current.dragBandId === band.id
                ? 'cursor-grabbing pointer-events-none'
                : 'cursor-grab hover:bg-accent',
            ].join(' ')}
            style={customBandDragZoneStyle(band)}
            aria-hidden="true"
            onPointerDown={(event) => onBandPointerDown(event, band)}
          />
        ))}
        {frequencyBands.map((band) => (
          <div
            key={band.id}
            data-band-chip
            data-band-id={band.id}
            className={[
              'absolute z-20 -translate-x-1/2 flex items-center gap-0.5 pointer-events-auto touch-none',
              selectedBandId === band.id ? 'z-30' : '',
              isDraggingBand && dragStateRef.current.dragBandId === band.id
                ? 'cursor-grabbing pointer-events-none'
                : '',
            ].join(' ')}
            style={customBandLabelStyle(band)}
            onPointerDown={(event) => onBandPointerDown(event, band)}
          >
            {editingBandId === band.id ? (
              <input
                data-band-rename={band.id}
                type="text"
                value={editingName}
                className="w-24 max-w-[40vw] px-1.5 py-0.5 rounded border border-input bg-background text-[10px] font-semibold text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setEditingName(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    commitRename()
                  } else if (e.key === 'Escape') {
                    e.preventDefault()
                    cancelRename()
                  }
                }}
              />
            ) : (
              <span
                data-band-label
                draggable={false}
                className={[
                  'px-2 py-1 min-w-[2.75rem] rounded border text-[10px] font-semibold tabular-nums cursor-grab active:cursor-grabbing select-none text-center touch-none',
                  customBandLabelClass(band.id),
                ].join(' ')}
                onDoubleClick={(e) => {
                  e.stopPropagation()
                  startRename(band)
                }}
              >
                {band.name}
              </span>
            )}
            {selectedBandId === band.id && editingBandId !== band.id && (
              <button
                type="button"
                className="w-4 h-4 flex items-center justify-center rounded text-[10px] leading-none text-muted-foreground hover:text-foreground hover:bg-muted"
                title="Remove band"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation()
                  removeCustomBand(band.id)
                }}
              >
                ×
              </button>
            )}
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
      <p
        className={cn(
          'text-[9px] mt-2 pb-0.5 leading-snug',
          isDark ? 'text-white/35' : 'text-muted-foreground/80',
        )}
      >
        Log scale · hover for frequency · click empty area to add band · drag bands to move · Shift for fine
        tuning · double-click label to rename
      </p>
      </CardContent>
    </Card>
  )
}
