'use client'

import { useCallback, useState, type RefObject } from 'react'
import { Folder, FolderOpen, History, Info, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { MusicVisualizerHandle } from '@/components/visualizer/MusicVisualizer'
import { DoubleRangeWithTooltip } from '@/components/visualizer/DoubleRangeWithTooltip'
import { useVideoExportForm } from '@/lib/hooks/useVideoExportForm'
import { useVisualizerPoll } from '@/lib/hooks/useVisualizerPoll'
import type { ExportPlatformPreset } from '@/types/export'
import { EXPORT_PLATFORM_PRESETS } from '@/utils/exportSettings'
import { supportsSaveFilePicker } from '@/utils/exportSave'
import { showExportInFolder } from '@/utils/exportReveal'
import { formatTrackTime } from '@/utils/formatTrackTime'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'

interface EditorExportPanelProps {
  visualizerRef: RefObject<MusicVisualizerHandle | null>
  projectAspectRatio: import('@/types/visualizer').AspectRatio
  onExportStarted?: () => void
}

const PLATFORM_OPTIONS = Object.entries(EXPORT_PLATFORM_PRESETS) as [
  ExportPlatformPreset,
  (typeof EXPORT_PLATFORM_PRESETS)[ExportPlatformPreset],
][]

export function EditorExportPanel({
  visualizerRef,
  projectAspectRatio,
  onExportStarted,
}: EditorExportPanelProps) {
  const live = useVisualizerPoll(visualizerRef)
  const canExport = live?.canExport ?? false
  const exportStatus = live?.exportStatus
  const isBusy = exportStatus != null && exportStatus !== 'idle'

  const trackTitle =
    live?.fileName.replace(/\.[^/.]+$/, '').trim() || 'visualizer-export'
  const durationSec = live?.state.duration ?? 0
  const supportsRemotion = live?.supportsRemotionExport ?? true

  const form = useVideoExportForm({
    trackTitle,
    durationSec,
    projectAspectRatio,
  })

  const [folderRevealMessage, setFolderRevealMessage] = useState<string | null>(null)

  const handleExport = useCallback(async () => {
    onExportStarted?.()
    await visualizerRef.current?.exportFullVideo(form.buildOptions())
    form.refreshHistory()
  }, [form, onExportStarted, visualizerRef])

  const handleShowInFolder = useCallback(async (exportId: string, savedViaPicker: boolean) => {
    setFolderRevealMessage(null)
    if (!savedViaPicker) {
      setFolderRevealMessage(
        'Show in folder needs a saved location. Export again and confirm the save dialog.',
      )
      return
    }
    const result = await showExportInFolder(exportId)
    if (!result.ok) {
      setFolderRevealMessage(result.message)
    }
  }, [])

  const settingsDisabled = isBusy || !canExport

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="studio-sidebar-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Platform preset</Label>
          <Select
            value={form.platformPreset}
            disabled={settingsDisabled}
            onValueChange={(value) => form.setPlatformPreset(value as ExportPlatformPreset)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PLATFORM_OPTIONS.map(([id, config]) => (
                <SelectItem key={id} value={id}>
                  {config.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Format</Label>
            <Select
              value={form.format}
              disabled={settingsDisabled}
              onValueChange={(value) => form.setFormat(value as typeof form.format)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mp4">MP4</SelectItem>
                <SelectItem value="webm">WebM</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Resolution</Label>
            <Select
              value={form.resolution}
              disabled={settingsDisabled}
              onValueChange={(value) => form.setResolution(value as typeof form.resolution)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="720p">720p</SelectItem>
                <SelectItem value="1080p">1080p</SelectItem>
                <SelectItem value="4k">4K</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Frame rate</Label>
            <Select
              value={String(form.fps)}
              disabled={settingsDisabled}
              onValueChange={(value) => form.setFps(Number(value) as typeof form.fps)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="24">24 fps</SelectItem>
                <SelectItem value="30">30 fps</SelectItem>
                <SelectItem value="60">60 fps</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Quality</Label>
            <Select
              value={form.quality}
              disabled={settingsDisabled}
              onValueChange={(value) => form.setQuality(value as typeof form.quality)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="fast">Fast</SelectItem>
                <SelectItem value="balanced">Balanced</SelectItem>
                <SelectItem value="high">High</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {!supportsRemotion ? (
          <p className="text-xs text-amber-400/90">
            Canvas mode records in real time and exports WebM only.
          </p>
        ) : null}

        <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-xs">Trim</Label>
            <button
              type="button"
              className={cn(
                appBtn('export-trim-reset'),
                'shrink-0 flex size-6 items-center justify-center rounded text-sm leading-none text-primary transition-colors hover:bg-primary/15 hover:text-primary disabled:pointer-events-none disabled:text-muted-foreground disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-muted-foreground',
              )}
              title="Reset trim"
              disabled={settingsDisabled || form.isTrimDefault}
              onClick={form.resetTrim}
            >
              ↺
            </button>
          </div>
          <DoubleRangeWithTooltip
            values={[form.trimStartSec, form.trimEndSec || form.safeDuration]}
            min={0}
            max={form.safeDuration}
            step={0.1}
            startLabel="Start"
            endLabel="End"
            format={formatTrackTime}
            disabled={settingsDisabled || form.safeDuration <= 0}
            onChange={([start, end]) => {
              form.setTrimStartSec(start)
              form.setTrimEndSec(end)
            }}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="export-filename" className="text-xs text-muted-foreground">
            Filename
          </Label>
          <Input
            id="export-filename"
            value={form.filename}
            disabled={settingsDisabled}
            onChange={(e) => form.setFilename(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2.5 border-b border-border/60 pb-3">
          <Label className="shrink-0 text-xs font-normal text-muted-foreground">
            Export to
          </Label>
          <div
            className={cn(
              'min-w-0 flex-1 truncate rounded-lg border border-border/80 bg-muted/40 px-2.5 py-1.5',
              'text-xs text-foreground/90',
            )}
            title={
              form.destination === 'picker' && form.pickerDisplayPath
                ? form.pickerDisplayPath
                : 'Downloads'
            }
          >
            {form.destination === 'picker' && form.pickerDisplayPath
              ? form.pickerDisplayPath
              : 'Downloads'}
          </div>
          {supportsSaveFilePicker() ? (
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              disabled={settingsDisabled}
              appButton="export-destination-picker"
              className="size-8 shrink-0"
              title="Choose export location"
              onClick={() => void form.handlePickLocation()}
            >
              <Folder className="size-3.5" aria-hidden />
              <span className="sr-only">Choose export location</span>
            </Button>
          ) : null}
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Checkbox
              id="export-transparent"
              checked={form.transparent}
              disabled={settingsDisabled || !supportsRemotion}
              onCheckedChange={(checked) => form.setTransparent(checked === true)}
            />
            <Label htmlFor="export-transparent" className="text-xs font-normal">
              Transparent background
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="export-remember"
              checked={form.rememberSettings}
              disabled={settingsDisabled}
              onCheckedChange={(checked) => form.setRememberSettings(checked === true)}
            />
            <Label htmlFor="export-remember" className="text-xs font-normal">
              Remember settings
            </Label>
          </div>
        </div>

        <div className="space-y-2 border-t border-border pt-3">
          <button
            type="button"
            className="flex w-full items-center gap-2 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => form.setShowHistory((value) => !value)}
          >
            <History className="size-3.5" aria-hidden />
            Recent exports ({form.history.length})
          </button>
          {form.showHistory && form.history.length > 0 ? (
            <ul className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-border bg-muted/10 p-2 text-[11px]">
              {form.history.map((entry) => (
                <li key={entry.id} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">{entry.filename}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {entry.resolution}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    appButton="export-show-in-folder"
                    className="size-7 shrink-0"
                    title={
                      entry.savedViaPicker
                        ? 'Show in folder'
                        : 'Re-export and confirm the save dialog to enable Show in folder'
                    }
                    disabled={!entry.savedViaPicker}
                    onClick={() =>
                      void handleShowInFolder(entry.id, entry.savedViaPicker ?? false)
                    }
                  >
                    <FolderOpen className="size-3.5" aria-hidden />
                    <span className="sr-only">Show in folder</span>
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
          {folderRevealMessage ? (
            <p className="text-[11px] leading-relaxed text-amber-400/90">{folderRevealMessage}</p>
          ) : null}
          {form.cloudRecommended ? (
            <p className="text-[11px] text-muted-foreground">
              Cloud render (coming soon) will help with tracks over 5 minutes.
            </p>
          ) : null}
        </div>

        {!canExport && !isBusy ? (
          <p className="text-xs text-muted-foreground">
            Load audio and wait for the visualizer to be ready.
          </p>
        ) : null}
      </div>

      <div className="shrink-0 space-y-3 border-t border-border bg-muted/50 px-4 py-3">
        <div className="flex items-start gap-2 rounded-lg border border-border/80 bg-background/40 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
          <Info className="size-3.5 mt-0.5 shrink-0" aria-hidden />
          <p>
            {form.estimate.durationLabel} · {form.estimate.fileSizeLabel} ·{' '}
            {form.estimate.renderLabel} · {form.aspectRatio}
          </p>
        </div>
        <Button
          type="button"
          variant="cta"
          size="sm"
          appButton="editor-export-video"
          disabled={!canExport || !form.canStart || isBusy}
          className="w-full"
          onClick={() => void handleExport()}
        >
          <Upload className="size-3.5" aria-hidden />
          {isBusy ? 'Exporting…' : 'Download'}
        </Button>
      </div>
    </div>
  )
}
