'use client'

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import type { EditorSidebarTab } from '@/components/editor/EditorSidebar'
import {
  EDITOR_TOUR_STEPS,
  type EditorTourPlacement,
} from '@/components/editor/tour/editorTourSteps'
import { copy } from '@/content/copy'

const HIGHLIGHT_PAD = 8
const CARD_GAP = 12
const VIEW_PAD = 16
const MOBILE_MEDIA = '(max-width: 639px)'

interface TargetRect {
  top: number
  left: number
  width: number
  height: number
}

interface EditorTourProps {
  open: boolean
  sidebarTab: EditorSidebarTab
  sidebarPanelOpen: boolean
  onSidebarTabChange: (tab: EditorSidebarTab) => void
  onFinish: () => void
}

function clampCardPosition(left: number, top: number, cardW: number, cardH: number) {
  const vw = window.innerWidth
  const vh = window.innerHeight
  return {
    left: Math.min(Math.max(VIEW_PAD, left), Math.max(VIEW_PAD, vw - cardW - VIEW_PAD)),
    top: Math.min(Math.max(VIEW_PAD, top), Math.max(VIEW_PAD, vh - cardH - VIEW_PAD)),
  }
}

function fitsViewport(left: number, top: number, cardW: number, cardH: number) {
  const vw = window.innerWidth
  const vh = window.innerHeight
  return (
    left >= VIEW_PAD &&
    top >= VIEW_PAD &&
    left + cardW <= vw - VIEW_PAD &&
    top + cardH <= vh - VIEW_PAD
  )
}

function computeCardPosition(
  placement: EditorTourPlacement,
  target: TargetRect | null,
  cardW: number,
  cardH: number,
): { top: number; left: number } {
  const vw = window.innerWidth
  const vh = window.innerHeight

  if (!target || placement === 'center') {
    return clampCardPosition((vw - cardW) / 2, (vh - cardH) / 2, cardW, cardH)
  }

  const right = { left: target.left + target.width + CARD_GAP, top: target.top }
  const left = { left: target.left - CARD_GAP - cardW, top: target.top }
  const top = { left: target.left, top: target.top - CARD_GAP - cardH }
  const bottom = { left: target.left, top: target.top + target.height + CARD_GAP }

  const order =
    placement === 'right'
      ? [right, left, bottom, top]
      : placement === 'left'
        ? [left, right, bottom, top]
        : placement === 'top'
          ? [top, bottom, right, left]
          : [bottom, top, right, left]

  for (const pos of order) {
    if (fitsViewport(pos.left, pos.top, cardW, cardH)) return pos
  }

  return clampCardPosition(order[0]!.left, order[0]!.top, cardW, cardH)
}

export function EditorTour({
  open,
  sidebarTab,
  sidebarPanelOpen,
  onSidebarTabChange,
  onFinish,
}: EditorTourProps) {
  const [stepIndex, setStepIndex] = useState(0)
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null)
  const [cardPos, setCardPos] = useState<{ top: number; left: number } | null>(null)
  const [isMobile, setIsMobile] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descId = useId()

  const step = EDITOR_TOUR_STEPS[stepIndex]
  const total = EDITOR_TOUR_STEPS.length
  const isLast = stepIndex === total - 1
  const showMobileHint = isMobile && step?.id === 'welcome'

  useEffect(() => {
    if (open) setStepIndex(0)
  }, [open])

  useEffect(() => {
    const media = window.matchMedia(MOBILE_MEDIA)
    const sync = () => setIsMobile(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  const measureTarget = useCallback(() => {
    if (!step?.selector) {
      setTargetRect(null)
      return
    }
    const el = document.querySelector(step.selector)
    if (!(el instanceof HTMLElement)) {
      setTargetRect(null)
      return
    }
    const r = el.getBoundingClientRect()
    setTargetRect({
      top: r.top - HIGHLIGHT_PAD,
      left: r.left - HIGHLIGHT_PAD,
      width: r.width + HIGHLIGHT_PAD * 2,
      height: r.height + HIGHLIGHT_PAD * 2,
    })
  }, [step])

  useLayoutEffect(() => {
    if (!open || !step) return
    if (sidebarTab !== step.sidebarTab || !sidebarPanelOpen) {
      onSidebarTabChange(step.sidebarTab)
      return
    }
    measureTarget()
    // Remeasure after sidebar panel width transition settles.
    const timeoutId = window.setTimeout(measureTarget, 200)
    return () => window.clearTimeout(timeoutId)
  }, [open, step, sidebarTab, sidebarPanelOpen, onSidebarTabChange, measureTarget])

  useEffect(() => {
    if (!open) return
    const onResize = () => measureTarget()
    window.addEventListener('resize', onResize)
    document.addEventListener('scroll', onResize, true)
    return () => {
      window.removeEventListener('resize', onResize)
      document.removeEventListener('scroll', onResize, true)
    }
  }, [open, measureTarget])

  useLayoutEffect(() => {
    if (!open || !step) return
    const card = cardRef.current
    if (!card) return
    const { width, height } = card.getBoundingClientRect()
    setCardPos(computeCardPosition(step.placement, targetRect, width, height))
  }, [open, step, targetRect, stepIndex, showMobileHint])

  useEffect(() => {
    if (!open) return
    cardRef.current?.focus()
  }, [open, stepIndex])

  const goNext = useCallback(() => {
    if (stepIndex >= total - 1) {
      onFinish()
      return
    }
    setStepIndex((i) => i + 1)
    setCardPos(null)
  }, [onFinish, stepIndex, total])

  const goBack = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1))
    setCardPos(null)
  }, [])

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onFinish()
        return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        goNext()
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        goBack()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, goNext, goBack, onFinish])

  if (!open || !step) return null

  const cardStyle: CSSProperties = {
    top: cardPos?.top ?? 0,
    left: cardPos?.left ?? 0,
    visibility: cardPos ? 'visible' : 'hidden',
  }

  return (
    <div className="editor-tour" role="presentation">
      <div className="editor-tour__hit-layer" aria-hidden />

      {targetRect ? (
        <div
          aria-hidden
          className="editor-tour__spotlight"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
          }}
        />
      ) : (
        <div className="editor-tour__scrim" aria-hidden />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        className="editor-tour__card-wrap"
        style={cardStyle}
      >
        <Card className="editor-tour__card">
          <CardHeader className="editor-tour__header">
            <p className="editor-tour__step">
              {stepIndex + 1} / {total}
            </p>
            <CardTitle id={titleId} className="editor-tour__title">
              {step.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="editor-tour__content">
            <p id={descId} className="editor-tour__body">
              {step.body}
            </p>
            {showMobileHint ? (
              <p className="editor-tour__mobile-hint">{copy.tour.welcome.mobileHint}</p>
            ) : null}
          </CardContent>
          <CardFooter className="editor-tour__footer">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              appButton="editor-tour-skip"
              onClick={onFinish}
            >
              Skip
            </Button>
            <div className="editor-tour__nav">
              <Button
                type="button"
                variant="outline"
                size="sm"
                appButton="editor-tour-back"
                disabled={stepIndex === 0}
                onClick={goBack}
              >
                Back
              </Button>
              <Button
                type="button"
                size="sm"
                appButton="editor-tour-next"
                onClick={goNext}
              >
                {isLast ? 'Done' : 'Next'}
              </Button>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
