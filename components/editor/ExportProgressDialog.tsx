'use client'

import { useEffect, type RefObject } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { useVisualizerPoll } from '@/lib/hooks/useVisualizerPoll'
import type { ExportStatus } from '@/lib/hooks/useVisualizationExport'

function exportStageLabel(status: ExportStatus | undefined): string {
  switch (status) {
    case 'baking':
      return 'Analyzing audio…'
    case 'rendering':
      return 'Rendering…'
    case 'recording':
      return 'Recording…'
    case 'processing':
      return 'Encoding…'
    default:
      return 'Exporting…'
  }
}

interface ExportProgressDialogProps {
  visualizerRef: RefObject<MusicVisualizerHandle | null>
}

export function ExportProgressDialog({ visualizerRef }: ExportProgressDialogProps) {
  const live = useVisualizerPoll(visualizerRef)
  const busy = live?.isExporting ?? false
  const error = live?.exportError ?? null
  const successMessage = live?.exportSuccessMessage ?? null
  const open = busy || Boolean(error) || Boolean(successMessage)
  const percent = Math.round(Math.min(1, Math.max(0, live?.exportProgress ?? 0)) * 100)
  const failed = !busy && Boolean(error)
  const succeeded = !busy && Boolean(successMessage) && !failed

  const title = failed ? 'Export failed' : succeeded ? 'Export complete' : 'Exporting'
  const description = failed
    ? error
    : succeeded
      ? successMessage
      : exportStageLabel(live?.exportStatus)

  const dismiss = () => {
    visualizerRef.current?.clearExportSuccessMessage()
    visualizerRef.current?.clearExportError()
  }

  useEffect(() => {
    const root = document.querySelector('.studio-editor')
    if (!(root instanceof HTMLElement)) return
    if (open) root.setAttribute('aria-busy', 'true')
    else root.removeAttribute('aria-busy')
    return () => root.removeAttribute('aria-busy')
  }, [open])

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) dismiss()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="export-progress-dialog"
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="export-progress-title">
            {busy ? <Loader2 className="export-progress-spin" aria-hidden /> : null}
            {succeeded ? (
              <CheckCircle2 className="export-progress-ok" aria-hidden />
            ) : null}
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {busy ? (
          <div className="export-progress">
            <div className="export-progress-meta">
              <span>{exportStageLabel(live?.exportStatus)}</span>
              <span>{percent}%</span>
            </div>
            <div className="export-progress-track">
              <div
                className="export-progress-fill"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        ) : null}

        {busy ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              appButton="editor-export-stop"
              className="export-progress-stop"
              onClick={() => void visualizerRef.current?.stopExportEarly()}
            >
              Stop
            </Button>
          ) : (
            <Button
              type="button"
              variant="cta"
              size="sm"
              appButton={failed ? 'editor-export-dismiss' : 'editor-export-done'}
              className="export-progress-close"
              onClick={dismiss}
            >
              {failed ? 'Dismiss' : 'Done'}
            </Button>
          )}
      </DialogContent>
    </Dialog>
  )
}
