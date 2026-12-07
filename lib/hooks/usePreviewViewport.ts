'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { aspectRatioToSize } from '@/utils/frequencyBands'
import { aspectRatioToParts } from '@/utils/aspectRatio'
import type { AspectRatio } from '@/types/visualizer'

type AspectRatioSource = AspectRatio | (() => AspectRatio)

const MIN_ZOOM = 0.25
const MAX_ZOOM = 8
const ZOOM_WHEEL_GAIN = 0.00175
const MIDDLE_BUTTON = 1

function resolveAspectRatio(source: AspectRatioSource): AspectRatio {
  return typeof source === 'function' ? source() : source
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

/**
 * Letterboxes the preview canvas to fit the viewport while preserving output aspect ratio.
 * Ctrl/Cmd + wheel zooms toward the pointer.
 * Middle-mouse drag pans the view (does not move layers).
 */
export function usePreviewViewport(aspectRatio: AspectRatioSource) {
  const viewportNodeRef = useRef<HTMLDivElement | null>(null)
  const boxRef = useRef<HTMLDivElement | null>(null)
  const canvasBoxNodeRef = useRef<HTMLDivElement | null>(null)
  const interactionsCleanupRef = useRef<(() => void) | null>(null)
  const resizeObserverRef = useRef<ResizeObserver | null>(null)

  const [boxSize, setBoxSize] = useState({ width: 0, height: 0 })
  const [aspect, setAspect] = useState<AspectRatio>(() => resolveAspectRatio(aspectRatio))
  const [zoom, setZoom] = useState(1)
  const [isPanning, setIsPanning] = useState(false)

  const zoomRef = useRef(1)
  const panRef = useRef({ x: 0, y: 0 })

  const applyViewTransform = useCallback(() => {
    const el = canvasBoxNodeRef.current
    if (!el) return
    const { x, y } = panRef.current
    const z = zoomRef.current
    el.style.transform = `translate(${x}px, ${y}px) scale(${z})`
    el.style.transformOrigin = 'center center'
  }, [])

  const resetView = useCallback(() => {
    zoomRef.current = 1
    panRef.current = { x: 0, y: 0 }
    setZoom(1)
    setIsPanning(false)
    applyViewTransform()
  }, [applyViewTransform])

  const applyLayout = useCallback(() => {
    const viewport = viewportNodeRef.current
    const box = boxRef.current
    if (!viewport || !box) return { width: 0, height: 0 }

    const viewportStyle = getComputedStyle(viewport)
    const boxStyle = getComputedStyle(box)
    const padX =
      parseFloat(viewportStyle.paddingLeft) + parseFloat(viewportStyle.paddingRight)
    const padY =
      parseFloat(viewportStyle.paddingTop) + parseFloat(viewportStyle.paddingBottom)
    const borderX =
      parseFloat(boxStyle.borderLeftWidth) + parseFloat(boxStyle.borderRightWidth)
    const borderY =
      parseFloat(boxStyle.borderTopWidth) + parseFloat(boxStyle.borderBottomWidth)

    let maxWidth = Math.max(0, viewport.clientWidth - padX - borderX)
    let maxHeight = Math.max(0, viewport.clientHeight - padY - borderY)

    // First mobile layout can report 0 client box while aspect-ratio stage is resolving.
    if (maxWidth <= 0 || maxHeight <= 0) {
      const rect = viewport.getBoundingClientRect()
      if (maxWidth <= 0) maxWidth = Math.max(0, Math.round(rect.width) - padX - borderX)
      if (maxHeight <= 0) maxHeight = Math.max(0, Math.round(rect.height) - padY - borderY)
    }
    if (maxWidth <= 0 || maxHeight <= 0) {
      const stage = viewport.closest('.studio-canvas-frame__stage')
      if (stage instanceof HTMLElement) {
        const stageRect = stage.getBoundingClientRect()
        if (maxWidth <= 0) maxWidth = Math.max(0, Math.round(stageRect.width) - padX - borderX)
        if (maxHeight <= 0) maxHeight = Math.max(0, Math.round(stageRect.height) - padY - borderY)
      }
    }

    const next = aspectRatioToSize(aspect, maxWidth, maxHeight)

    if (next.width > 0 && next.height > 0) {
      box.style.width = `${next.width}px`
      box.style.height = `${next.height}px`
      void box.offsetWidth
    }

    setBoxSize((prev) =>
      prev.width === next.width && prev.height === next.height ? prev : next,
    )
    return next
  }, [aspect])

  useEffect(() => {
    setAspect(resolveAspectRatio(aspectRatio))
  }, [aspectRatio])

  useEffect(() => {
    resetView()
  }, [aspect, resetView])

  useEffect(() => {
    const onFullscreenChange = () => {
      requestAnimationFrame(() => {
        applyLayout()
        requestAnimationFrame(() => applyLayout())
      })
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    window.addEventListener('resize', onFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      window.removeEventListener('resize', onFullscreenChange)
    }
  }, [applyLayout])

  const bindViewportInteractions = useCallback((viewport: HTMLDivElement) => {
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()

      const rect = viewport.getBoundingClientRect()
      const mx = event.clientX - rect.left - rect.width / 2
      const my = event.clientY - rect.top - rect.height / 2

      const prevZoom = zoomRef.current
      const prevPan = panRef.current
      const factor = Math.exp(-event.deltaY * ZOOM_WHEEL_GAIN)
      const nextZoom = clamp(prevZoom * factor, MIN_ZOOM, MAX_ZOOM)
      if (Math.abs(nextZoom - prevZoom) < 1e-6) return

      const ratio = nextZoom / prevZoom
      let nextPan = {
        x: mx - (mx - prevPan.x) * ratio,
        y: my - (my - prevPan.y) * ratio,
      }

      if (Math.abs(nextZoom - 1) < 0.001) {
        nextPan = { x: 0, y: 0 }
        zoomRef.current = 1
        panRef.current = nextPan
        applyViewTransform()
        setZoom(1)
        return
      }

      zoomRef.current = nextZoom
      panRef.current = nextPan
      applyViewTransform()
      setZoom(nextZoom)
    }

    let panning = false
    let panOriginX = 0
    let panOriginY = 0
    let panStartX = 0
    let panStartY = 0

    const onMouseMove = (event: MouseEvent) => {
      if (!panning) return
      event.preventDefault()
      panRef.current = {
        x: panStartX + (event.clientX - panOriginX),
        y: panStartY + (event.clientY - panOriginY),
      }
      applyViewTransform()
    }

    const endPan = () => {
      if (!panning) return
      panning = false
      setIsPanning(false)
      window.removeEventListener('mousemove', onMouseMove, true)
      window.removeEventListener('mouseup', onMouseUp, true)
    }

    const onMouseUp = (event: MouseEvent) => {
      if (event.button !== MIDDLE_BUTTON && event.buttons !== 0) return
      endPan()
    }

    const startPan = (clientX: number, clientY: number) => {
      if (panning) return
      panning = true
      panOriginX = clientX
      panOriginY = clientY
      panStartX = panRef.current.x
      panStartY = panRef.current.y
      setIsPanning(true)
      window.addEventListener('mousemove', onMouseMove, true)
      window.addEventListener('mouseup', onMouseUp, true)
    }

    // Prefer mouse events for middle-button pan — most reliable across browsers.
    const onMouseDown = (event: MouseEvent) => {
      if (event.button !== MIDDLE_BUTTON) return
      event.preventDefault()
      event.stopImmediatePropagation()
      startPan(event.clientX, event.clientY)
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== MIDDLE_BUTTON) return
      event.preventDefault()
      event.stopImmediatePropagation()
      startPan(event.clientX, event.clientY)
    }

    const onAuxClick = (event: MouseEvent) => {
      if (event.button !== MIDDLE_BUTTON) return
      event.preventDefault()
      event.stopImmediatePropagation()
    }

    viewport.addEventListener('wheel', onWheel, { passive: false })
    viewport.addEventListener('mousedown', onMouseDown, true)
    viewport.addEventListener('pointerdown', onPointerDown, true)
    viewport.addEventListener('auxclick', onAuxClick, true)

    return () => {
      endPan()
      viewport.removeEventListener('wheel', onWheel)
      viewport.removeEventListener('mousedown', onMouseDown, true)
      viewport.removeEventListener('pointerdown', onPointerDown, true)
      viewport.removeEventListener('auxclick', onAuxClick, true)
    }
  }, [applyViewTransform])

  const setViewportNode = useCallback((node: HTMLDivElement | null) => {
    interactionsCleanupRef.current?.()
    interactionsCleanupRef.current = null
    resizeObserverRef.current?.disconnect()
    resizeObserverRef.current = null
    viewportNodeRef.current = node
    if (!node) return

    applyLayout()
    // Double-rAF matches fullscreen handling — catches post-aspect-ratio layout.
    requestAnimationFrame(() => {
      applyLayout()
      requestAnimationFrame(() => applyLayout())
    })
    const resizeObserver = new ResizeObserver(() => applyLayout())
    resizeObserver.observe(node)
    const stage = node.closest('.studio-canvas-frame__stage')
    if (stage instanceof Element) resizeObserver.observe(stage)
    resizeObserverRef.current = resizeObserver
    interactionsCleanupRef.current = bindViewportInteractions(node)
  }, [applyLayout, bindViewportInteractions])

  const setCanvasBoxNode = useCallback((node: HTMLDivElement | null) => {
    canvasBoxNodeRef.current = node
    if (node) applyViewTransform()
  }, [applyViewTransform])

  useEffect(() => {
    return () => {
      interactionsCleanupRef.current?.()
      interactionsCleanupRef.current = null
      resizeObserverRef.current?.disconnect()
      resizeObserverRef.current = null
    }
  }, [])

  // Re-run layout when aspect-driven applyLayout identity changes.
  useEffect(() => {
    applyLayout()
  }, [applyLayout])

  const parts = useMemo(() => aspectRatioToParts(aspect), [aspect])

  const boxStyle = useMemo(
    () =>
      ({
        '--preview-ar-w': parts.w,
        '--preview-ar-h': parts.h,
      }) as CSSProperties,
    [parts.h, parts.w],
  )

  // Transform is applied imperatively so parent re-renders can't reset pan mid-drag.
  const viewTransformStyle = useMemo(
    () =>
      ({
        transformOrigin: 'center center',
        willChange: zoom === 1 ? undefined : 'transform',
      }) as CSSProperties,
    [zoom],
  )

  const isReady = boxSize.width > 0 && boxSize.height > 0

  return {
    viewportRef: setViewportNode,
    outerRef: viewportNodeRef,
    boxRef,
    canvasBoxRef: setCanvasBoxNode,
    boxStyle,
    viewTransformStyle,
    boxSize,
    aspect,
    zoom,
    isPanning,
    isReady,
    resetView,
    updateSize: applyLayout,
  }
}
