'use client'

import type { RefObject } from 'react'
import { Activity, Crosshair, Grid3x3, Magnet } from 'lucide-react'
import type { AspectLayouts, AspectRatio } from '@/types/visualizer'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { EditorStackedTooltip } from '@/components/editor/EditorStackedTooltip'
import { AspectFrameIcon } from '@/components/ui/AspectFrameIcon'
import { Button } from '@/components/ui/button'
import { ASPECT_RATIO_OPTIONS } from '@/utils/aspectRatio'
import { aspectHasStoredLayout } from '@/utils/aspectLayouts'
import { useVisualizerPoll } from '@/lib/hooks/useVisualizerPoll'
import { cn } from '@/lib/utils'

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
          <EditorStackedTooltip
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
            <Button
              type="button"
              variant="rail"
              size="rail"
              appButton={`editor-aspect-ratio-${option.value.replace(':', '-')}`}
              aria-pressed={active}
              aria-label={`${option.label} — ${option.description}${hasLayout ? ', custom layout saved' : ''}`}
              onClick={() => onChange(option.value)}
            >
              <AspectFrameIcon frameW={option.frameW} frameH={option.frameH} />
              {hasLayout ? <span className="ui-btn__rail-dot" aria-hidden /> : null}
            </Button>
          </EditorStackedTooltip>
        )
      })}

      {fullscreenSupported && onToggleFullscreen ? (
        <>
          <div className="editor-canvas-rail__divider" aria-hidden />
          <EditorStackedTooltip
            side="left"
            label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            description={
              fullscreen
                ? 'On — press F or click to exit'
                : 'Expand the preview to fill the screen (F)'
            }
          >
            <Button
              type="button"
              variant="rail"
              size="rail"
              appButton={fullscreen ? 'preview-fullscreen-exit' : 'preview-fullscreen-enter'}
              className="app-btn--editor-canvas-fullscreen"
              aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              aria-pressed={fullscreen}
              onClick={onToggleFullscreen}
            >
              <FullscreenIcon exit={fullscreen} />
            </Button>
          </EditorStackedTooltip>
        </>
      ) : (
        <div className="editor-canvas-rail__divider" aria-hidden />
      )}

      <EditorStackedTooltip
        side="left"
        label="Reset view"
        description="Reset canvas zoom and position"
      >
        <Button
          type="button"
          variant="rail"
          size="rail"
          appButton="editor-canvas-reset-view"
          aria-label="Reset canvas position"
          onClick={resetCanvasView}
        >
          <Crosshair aria-hidden />
        </Button>
      </EditorStackedTooltip>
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
      <EditorStackedTooltip
        label="Layer snap"
        description={
          layerSnapEnabled
            ? 'On — snap to canvas edges and center'
            : 'Snap layers to canvas edges and center'
        }
      >
        <Button
          type="button"
          variant="rail"
          size="rail"
          appButton="editor-layer-snap-toggle"
          aria-label={layerSnapEnabled ? 'Disable layer snap' : 'Enable layer snap'}
          aria-pressed={layerSnapEnabled}
          onClick={onToggleLayerSnap}
        >
          <Magnet aria-hidden />
        </Button>
      </EditorStackedTooltip>
      <EditorStackedTooltip
        label="Rule of thirds"
        description={
          thirdsGridVisible ? 'On — click to hide the composition grid' : 'Show a composition grid on the canvas'
        }
      >
        <Button
          type="button"
          variant="rail"
          size="rail"
          appButton="editor-thirds-grid-toggle"
          aria-label={thirdsGridVisible ? 'Hide rule-of-thirds grid' : 'Show rule-of-thirds grid'}
          aria-pressed={thirdsGridVisible}
          onClick={onToggleThirdsGrid}
        >
          <Grid3x3 aria-hidden />
        </Button>
      </EditorStackedTooltip>
      <EditorStackedTooltip
        label="Frequency spectrum"
        description={
          spectrumVisible
            ? 'On — click to hide the audio spectrum'
            : 'Show the audio spectrum under the player'
        }
      >
        <Button
          type="button"
          variant="rail"
          size="rail"
          appButton="editor-spectrum-panel-toggle"
          aria-label={spectrumVisible ? 'Hide frequency spectrum' : 'Show frequency spectrum'}
          aria-pressed={spectrumVisible}
          onClick={onToggleSpectrum}
        >
          <Activity aria-hidden />
        </Button>
      </EditorStackedTooltip>
    </div>
  )
}
