'use client'

import type { RefObject } from 'react'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { EditorExportPanel } from '@/components/editor/EditorExportPanel/EditorExportPanel'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { copy } from '@/content/copy'
import styles from './EditorExportDialog.module.scss'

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
      <DialogContent className={styles.dialog}>
        <DialogHeader className={styles.header}>
          <DialogTitle>{copy.editor.export.dialogTitle}</DialogTitle>
          <DialogDescription>{copy.editor.export.dialogDescription}</DialogDescription>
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
