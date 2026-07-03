'use client'

import { Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface EditorExportPanelProps {
  canExport: boolean
  exportStatus?: string
  exportProgress?: number
  exportError?: string | null
  onExport: () => void
  onStopExport?: () => void
}

export function EditorExportPanel({
  canExport,
  exportStatus,
  exportProgress,
  exportError,
  onExport,
  onStopExport,
}: EditorExportPanelProps) {
  const isBusy = exportStatus != null && exportStatus !== 'idle'

  return (
    <Card className="flex h-full min-h-0 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none">
      <CardHeader className="shrink-0 space-y-0 border-b border-white/[0.08] px-4 py-3">
        <CardTitle className="text-sm font-semibold tracking-wide text-white">Export</CardTitle>
      </CardHeader>

      <CardContent className="studio-sidebar-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 space-y-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Render your visualizer as an MP4 video matching the current aspect ratio and layers.
        </p>

        <Button
          type="button"
          size="sm"
          appButton="editor-export-video"
          disabled={!canExport}
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground border-0 shadow-lg shadow-primary/25 gap-2"
          onClick={onExport}
        >
          <Upload className="size-3.5" aria-hidden />
          Export video
        </Button>

        {isBusy ? (
          <div className="space-y-2 rounded-lg border border-border bg-muted/30 px-3 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {exportStatus === 'recording' ? 'Recording…' : 'Encoding…'}
              </span>
              {exportStatus === 'recording' && onStopExport ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  appButton="editor-export-stop"
                  className="h-7 px-2 text-xs"
                  onClick={onStopExport}
                >
                  Stop
                </Button>
              ) : null}
            </div>
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-150"
                style={{ width: `${(exportProgress ?? 0) * 100}%` }}
              />
            </div>
          </div>
        ) : null}

        {exportError ? (
          <p className={cn('text-xs leading-relaxed text-rose-400')}>{exportError}</p>
        ) : null}

        {!canExport && !isBusy ? (
          <p className="text-xs text-muted-foreground">Load audio and wait for the visualizer to be ready.</p>
        ) : null}
      </CardContent>
    </Card>
  )
}
