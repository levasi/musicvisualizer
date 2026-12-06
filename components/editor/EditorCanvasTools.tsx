'use client'

import type { ReactElement, RefObject } from 'react'
import { Activity, Crosshair, Grid3x3, Magnet } from 'lucide-react'
import type { AspectLayouts, AspectRatio } from '@/types/visualizer'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ASPECT_RATIO_OPTIONS } from '@/utils/aspectRatio'
import { aspectHasStoredLayout } from '@/utils/aspectLayouts'
import { useVisualizerPoll } from '@/lib/hooks/useVisualizerPoll'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

function canvasToolBtnClass(active: boolean) {
  return cn('editor-canvas-tool', active && 'editor-canvas-tool--active')
}

interface EditorCanvasToolsProps {
  value: AspectRatio
  aspectLayouts?: AspectLayouts
  onChange: (aspectRatio: AspectRatio) => void
  visualizerRef?: RefObject<MusicVisualizerHandle | null>
  isFullscreen?: boolean
  isFullscreenSupported?: boolean
  onToggleFullscreen?: () => void
  onResetCanvasView?: () => void
  className?: string
}

function AspectFrameIcon({ frameW, frameH }: { frameW: number; frameH: number }) {
  const max = 14
  const scale = max / Math.max(frameW, frameH)
  const w = Math.max(4, Math.round(frameW * scale))
  const h = Math.max(4, Math.round(frameH * scale))

  return (
    <span className="editor-canvas-tool__frame-wrap" aria-hidden>
      <span className="editor-canvas-tool__frame" style={{ width: w, height: h }} />
    </span>
  )
}

function FullscreenIcon({ exit }: { exit: boolean }) {
  if (exit) {
    return (
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M9 20H4v-5M4 4v5h5M15 4h5v5M20 20h-5v-5"
        />
      </svg>
    )
  }

  return (
    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5"
      />
    </svg>
  )
}

function CanvasToolTooltip({
  label,
  description,
  side = 'left',
  children,
}: {
  label: string
  description: string
  side?: 'left' | 'right'
  children: ReactElement
}) {
  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} sideOffset={8} className="editor-tooltip-stack">
        <strong>{label}</strong>
        <span>{description}</span>
      </TooltipContent>
    </Tooltip>
  )
}

export function EditorCanvasTools({
  value,
  aspectLayouts,
  onChange,
  visualizerRef,
  isFullscreen = false,
  isFullscreenSupported = false,
  onToggleFullscreen,
  onResetCanvasView,
  className,
}: EditorCanvasToolsProps) {
  const live = useVisualizerPoll(visualizerRef)
  const fullscreen = visualizerRef ? (live?.isFullscreen ?? false) : isFullscreen
  const fullscreenSupported = visualizerRef
    ? (live?.isFullscreenSupported ?? false)
    : isFullscreenSupported

  const toolBtnClass = canvasToolBtnClass
  const resetCanvasView = onResetCanvasView ?? (() => visualizerRef?.current?.resetCanvasView())

  return (
    <div
      className={cn('editor-canvas-rail editor-canvas-rail--left', className)}
      role="toolbar"
      aria-label="Canvas tools"
    >
      {ASPECT_RATIO_OPTIONS.map((option) => {
        const active = value === option.value
        const hasLayout = !active && aspectHasStoredLayout(aspectLayouts, option.value)
        return (
          <CanvasToolTooltip
            key={option.value}
            side="left"
            label={option.label}
            description={
              active
                ? `On — ${option.description}`
                : hasLayout
                  ? `${option.description} · Custom layout saved`
                  : option.description
            }
          >
            <button
              type="button"
              aria-pressed={active}
              aria-label={`${option.label} — ${option.description}${hasLayout ? ', custom layout saved' : ''}`}
              onClick={() => onChange(option.value)}
              className={cn(
                appBtn(`editor-aspect-ratio-${option.value.replace(':', '-')}`),
                toolBtnClass(active),
                hasLayout && 'editor-canvas-tool--has-layout',
              )}
            >
              <AspectFrameIcon frameW={option.frameW} frameH={option.frameH} />
              {hasLayout ? (
                <span className="editor-canvas-tool__layout-dot" aria-hidden />
              ) : null}
            </button>
          </CanvasToolTooltip>
        )
      })}

      {fullscreenSupported && onToggleFullscreen ? (
        <>
          <div className="editor-canvas-rail__divider" aria-hidden />
          <CanvasToolTooltip
            side="left"
            label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            description={
              fullscreen
                ? 'On — press F or click to exit'
                : 'Expand the preview to fill the screen (F)'
            }
          >
            <button
              type="button"
              aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              aria-pressed={fullscreen}
              onClick={onToggleFullscreen}
              className={cn(
                appBtn(fullscreen ? 'preview-fullscreen-exit' : 'preview-fullscreen-enter'),
                appBtn('editor-canvas-fullscreen'),
                toolBtnClass(fullscreen),
              )}
            >
              <FullscreenIcon exit={fullscreen} />
            </button>
          </CanvasToolTooltip>
        </>
      ) : (
        <div className="editor-canvas-rail__divider" aria-hidden />
      )}

      <CanvasToolTooltip
        side="left"
        label="Reset view"
        description="Reset canvas zoom and position"
      >
        <button
          type="button"
          aria-label="Reset canvas position"
          onClick={resetCanvasView}
          className={cn(appBtn('editor-canvas-reset-view'), toolBtnClass(false))}
        >
          <Crosshair aria-hidden />
        </button>
      </CanvasToolTooltip>
    </div>
  )
}

interface EditorCanvasRightToolsProps {
  spectrumVisible: boolean
  onToggleSpectrum: () => void
  thirdsGridVisible: boolean
  onToggleThirdsGrid: () => void
  layerSnapEnabled: boolean
  onToggleLayerSnap: () => void
  className?: string
}

/** Canvas helpers — right rail, mirrors the left canvas toolbar. */
export function EditorCanvasRightTools({
  spectrumVisible,
  onToggleSpectrum,
  thirdsGridVisible,
  onToggleThirdsGrid,
  layerSnapEnabled,
  onToggleLayerSnap,
  className,
}: EditorCanvasRightToolsProps) {
  return (
    <div
      className={cn('editor-canvas-rail editor-canvas-rail--right', className)}
      role="toolbar"
      aria-label="Canvas helpers"
    >
      <CanvasToolTooltip
        label="Layer snap"
        description={
          layerSnapEnabled
            ? 'On — snap to canvas edges and center'
            : 'Snap layers to canvas edges and center'
        }
      >
        <button
          type="button"
          aria-label={layerSnapEnabled ? 'Disable layer snap' : 'Enable layer snap'}
          aria-pressed={layerSnapEnabled}
          onClick={onToggleLayerSnap}
          className={cn(appBtn('editor-layer-snap-toggle'), canvasToolBtnClass(layerSnapEnabled))}
        >
          <Magnet aria-hidden />
        </button>
      </CanvasToolTooltip>
      <CanvasToolTooltip
        label="Rule of thirds"
        description={
          thirdsGridVisible ? 'On — click to hide the composition grid' : 'Show a composition grid on the canvas'
        }
      >
        <button
          type="button"
          aria-label={thirdsGridVisible ? 'Hide rule-of-thirds grid' : 'Show rule-of-thirds grid'}
          aria-pressed={thirdsGridVisible}
          onClick={onToggleThirdsGrid}
          className={cn(appBtn('editor-thirds-grid-toggle'), canvasToolBtnClass(thirdsGridVisible))}
        >
          <Grid3x3 aria-hidden />
        </button>
      </CanvasToolTooltip>
      <CanvasToolTooltip
        label="Frequency spectrum"
        description={
          spectrumVisible
            ? 'On — click to hide the audio spectrum'
            : 'Show the audio spectrum under the player'
        }
      >
        <button
          type="button"
          aria-label={spectrumVisible ? 'Hide frequency spectrum' : 'Show frequency spectrum'}
          aria-pressed={spectrumVisible}
          onClick={onToggleSpectrum}
          className={cn(appBtn('editor-spectrum-panel-toggle'), canvasToolBtnClass(spectrumVisible))}
        >
          <Activity aria-hidden />
        </button>
      </CanvasToolTooltip>
    </div>
  )
}
