'use client'

import type { ReactElement, RefObject } from 'react'
import { Activity, Grid3x3, Magnet } from 'lucide-react'
import type { AspectRatio } from '@/types/visualizer'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ASPECT_RATIO_OPTIONS } from '@/utils/aspectRatio'
import { useVisualizerPoll } from '@/lib/hooks/useVisualizerPoll'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

const CANVAS_TOOLBAR_RAIL_CLASS =
  'shrink-0 flex flex-col gap-1 p-1 bg-muted/80'

function canvasToolBtnClass(active: boolean) {
  return cn(
    'inline-flex items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
    active
      ? 'bg-primary/35 text-primary-foreground shadow-sm'
      : 'text-muted-foreground hover:text-foreground hover:bg-accent',
  )
}

interface EditorCanvasToolsProps {
  value: AspectRatio
  onChange: (aspectRatio: AspectRatio) => void
  visualizerRef?: RefObject<MusicVisualizerHandle | null>
  isFullscreen?: boolean
  isFullscreenSupported?: boolean
  onToggleFullscreen?: () => void
}

function AspectFrameIcon({ frameW, frameH }: { frameW: number; frameH: number }) {
  const max = 14
  const scale = max / Math.max(frameW, frameH)
  const w = Math.max(4, Math.round(frameW * scale))
  const h = Math.max(4, Math.round(frameH * scale))

  return (
    <span className="inline-flex shrink-0 items-center justify-center size-4" aria-hidden>
      <span className="rounded-[2px] border border-current opacity-90" style={{ width: w, height: h }} />
    </span>
  )
}

function FullscreenIcon({ exit }: { exit: boolean }) {
  if (exit) {
    return (
      <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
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
    <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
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
      <TooltipContent side={side} sideOffset={8} className="flex flex-col items-start gap-0.5 px-2.5 py-1.5">
        <span className="font-medium">{label}</span>
        <span className="font-normal opacity-80">{description}</span>
      </TooltipContent>
    </Tooltip>
  )
}

export function EditorCanvasTools({
  value,
  onChange,
  visualizerRef,
  isFullscreen = false,
  isFullscreenSupported = false,
  onToggleFullscreen,
}: EditorCanvasToolsProps) {
  const live = useVisualizerPoll(visualizerRef)
  const fullscreen = visualizerRef ? (live?.isFullscreen ?? false) : isFullscreen
  const fullscreenSupported = visualizerRef
    ? (live?.isFullscreenSupported ?? false)
    : isFullscreenSupported

  const toolBtnClass = canvasToolBtnClass

  return (
    <div
      className={cn(CANVAS_TOOLBAR_RAIL_CLASS, 'border-r border-border')}
      role="toolbar"
      aria-label="Canvas tools"
    >
      {ASPECT_RATIO_OPTIONS.map((option) => {
        const active = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            title={`${option.label} — ${option.description}`}
            aria-label={`${option.label} — ${option.description}`}
            onClick={() => onChange(option.value)}
            className={cn(
              appBtn(`editor-aspect-ratio-${option.value.replace(':', '-')}`),
              toolBtnClass(active),
            )}
          >
            <AspectFrameIcon frameW={option.frameW} frameH={option.frameH} />
          </button>
        )
      })}

      {fullscreenSupported && onToggleFullscreen ? (
        <>
          <div className="mx-1.5 my-0.5 h-px bg-border" aria-hidden />
          <button
            type="button"
            title={fullscreen ? 'Exit fullscreen (F)' : 'Fullscreen preview (F)'}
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
        </>
      ) : null}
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
      className={cn(
        CANVAS_TOOLBAR_RAIL_CLASS,
        'border-l border-border',
        className,
      )}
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
          <Magnet className="size-4" aria-hidden />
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
          <Grid3x3 className="size-4" aria-hidden />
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
          <Activity className="size-4" aria-hidden />
        </button>
      </CanvasToolTooltip>
    </div>
  )
}