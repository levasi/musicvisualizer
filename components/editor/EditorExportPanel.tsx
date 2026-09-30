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
    <div className="export-panel">
      <div className="export-panel__body studio-sidebar-scroll">
        <div className="export-panel__field">
          <Label className="export-panel__label">Platform preset</Label>
          <Select
            value={form.platformPreset}
            disabled={settingsDisabled}
            onValueChange={(value) => form.setPlatformPreset(value as ExportPlatformPreset)}
          >
            <SelectTrigger className="layer-select">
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

        <div className="export-panel__grid">
          <div className="export-panel__field">
            <Label className="export-panel__label">Format</Label>
            <Select
              value={form.format}
              disabled={settingsDisabled}
              onValueChange={(value) => form.setFormat(value as typeof form.format)}
            >
              <SelectTrigger className="layer-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mp4">MP4</SelectItem>
                <SelectItem value="webm">WebM</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="export-panel__field">
            <Label className="export-panel__label">Resolution</Label>
            <Select
              value={form.resolution}
              disabled={settingsDisabled}
              onValueChange={(value) => form.setResolution(value as typeof form.resolution)}
            >
              <SelectTrigger className="layer-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="720p">720p</SelectItem>
                <SelectItem value="1080p">1080p</SelectItem>
                <SelectItem value="4k">4K</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="export-panel__field">
            <Label className="export-panel__label">Frame rate</Label>
            <Select
              value={String(form.fps)}
              disabled={settingsDisabled}
              onValueChange={(value) => form.setFps(Number(value) as typeof form.fps)}
            >
              <SelectTrigger className="layer-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="24">24 fps</SelectItem>
                <SelectItem value="30">30 fps</SelectItem>
                <SelectItem value="60">60 fps</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="export-panel__field">
            <Label className="export-panel__label">Quality</Label>
            <Select
              value={form.quality}
              disabled={settingsDisabled}
              onValueChange={(value) => form.setQuality(value as typeof form.quality)}
            >
              <SelectTrigger className="layer-select">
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
          <p className="export-panel__warn">
            Canvas mode records in real time and exports WebM only.
          </p>
        ) : null}

        <div className="export-panel__box">
          <div className="export-panel__box-head">
            <Label className="text-xs">Trim</Label>
            <button
              type="button"
              className={cn(appBtn('export-trim-reset'), 'export-panel__reset')}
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

        <div className="export-panel__field">
          <Label htmlFor="export-filename" className="export-panel__label">
            Filename
          </Label>
          <Input
            id="export-filename"
            value={form.filename}
            disabled={settingsDisabled}
            onChange={(e) => form.setFilename(e.target.value)}
          />
        </div>

        <div className="export-panel__dest">
          <Label className="export-panel__label shrink-0 font-normal">Export to</Label>
          <div
            className="export-panel__dest-path"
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
              <Folder className="icon-xs" aria-hidden />
              <span className="sr-only">Choose export location</span>
            </Button>
          ) : null}
        </div>

        <div className="export-panel__checks">
          <div className="export-panel__check">
            <Checkbox
              id="export-transparent"
              checked={form.transparent}
              disabled={settingsDisabled || !supportsRemotion}
              onCheckedChange={(checked) => form.setTransparent(checked === true)}
            />
            <Label htmlFor="export-transparent">Transparent background</Label>
          </div>
          <div className="export-panel__check">
            <Checkbox
              id="export-remember"
              checked={form.rememberSettings}
              disabled={settingsDisabled}
              onCheckedChange={(checked) => form.setRememberSettings(checked === true)}
            />
            <Label htmlFor="export-remember">Remember settings</Label>
          </div>
        </div>

        <div className="export-panel__history">
          <button
            type="button"
            className="export-panel__history-toggle"
            onClick={() => form.setShowHistory((value) => !value)}
          >
            <History aria-hidden />
            Recent exports ({form.history.length})
          </button>
          {form.showHistory && form.history.length > 0 ? (
            <ul className="export-panel__history-list">
              {form.history.map((entry) => (
                <li key={entry.id} className="export-panel__history-item">
                  <span className="export-panel__history-name">{entry.filename}</span>
                  <span className="export-panel__history-meta">{entry.resolution}</span>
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
                    <FolderOpen className="icon-xs" aria-hidden />
                    <span className="sr-only">Show in folder</span>
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
          {folderRevealMessage ? (
            <p className="export-panel__hint export-panel__hint--warn">{folderRevealMessage}</p>
          ) : null}
          {form.cloudRecommended ? (
            <p className="export-panel__hint">
              Cloud render (coming soon) will help with tracks over 5 minutes.
            </p>
          ) : null}
        </div>

        {!canExport && !isBusy ? (
          <p className="export-panel__hint">
            Load audio and wait for the visualizer to be ready.
          </p>
        ) : null}
      </div>

      <div className="export-panel__footer">
        <div className="export-panel__estimate">
          <Info aria-hidden />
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
          <Upload className="icon-xs" aria-hidden />
          {isBusy ? 'Exporting…' : 'Download'}
        </Button>
      </div>
    </div>
  )
}
