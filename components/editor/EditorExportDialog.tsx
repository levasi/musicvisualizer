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
      <DialogContent className="flex max-h-[min(90vh,44rem)] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="shrink-0 space-y-1 border-b border-border px-4 py-3 pr-12">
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
