'use client'

import type { RefObject } from 'react'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { EditorExportPanel } from '@/components/editor/EditorExportPanel'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface EditorExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  visualizerRef: RefObject<MusicVisualizerHandle | null>
  projectAspectRatio: import('@/types/visualizer').AspectRatio
}

export function EditorExportDialog({
  open,
  onOpenChange,
  visualizerRef,
  projectAspectRatio,
}: EditorExportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="export-dialog">
        <DialogHeader className="export-dialog__header">
          <DialogTitle>Download</DialogTitle>
          <DialogDescription>Render the video to MP4 or WebM.</DialogDescription>
        </DialogHeader>
        <EditorExportPanel
          visualizerRef={visualizerRef}
          projectAspectRatio={projectAspectRatio}
          onExportStarted={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
