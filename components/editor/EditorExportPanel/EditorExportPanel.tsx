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
import { DoubleRangeWithTooltip } from '@/components/ui/DoubleRangeWithTooltip'
import { useVideoExportForm } from '@/lib/hooks/useVideoExportForm'
import type { ImageExportOptions } from '@/types/export'
import { ImageExportTab } from './ImageExportTab'
import { useVisualizerPoll } from '@/lib/hooks/useVisualizerPoll'
import type { ExportPlatformPreset } from '@/types/export'
import { EXPORT_PLATFORM_PRESETS } from '@/features/export/exportSettings'
import { supportsSaveFilePicker } from '@/features/export/exportSave'
import { showExportInFolder } from '@/features/export/exportReveal'
import { formatTrackTime } from '@/utils/formatTrackTime'
import { cn } from '@/lib/utils'
import { appBtn } from '@/utils/appButton'
import { copy } from '@/content/copy'
import styles from './EditorExportPanel.module.scss'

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
  const [tab, setTab] = useState<'video' | 'image'>('video')

  const handleExport = useCallback(async () => {
    onExportStarted?.()
    await visualizerRef.current?.exportFullVideo(form.buildOptions())
    form.refreshHistory()
  }, [form, onExportStarted, visualizerRef])

  const handleExportImage = useCallback(
    async (options: ImageExportOptions) => {
      onExportStarted?.()
      await visualizerRef.current?.exportImage(options)
      form.refreshHistory()
    },
    [form, onExportStarted, visualizerRef],
  )

  const handleShowInFolder = useCallback(async (exportId: string, savedViaPicker: boolean) => {
    setFolderRevealMessage(null)
    if (!savedViaPicker) {
      setFolderRevealMessage(copy.editor.export.showInFolderNeedsPicker)
      return
    }
    const result = await showExportInFolder(exportId)
    if (!result.ok) {
      setFolderRevealMessage(result.message)
    }
  }, [])

  const settingsDisabled = isBusy

  const tabs = (
    <div className={styles.tabs} role="tablist" aria-label="Export type">
      {(['video', 'image'] as const).map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          className={cn(appBtn(`export-tab-${id}`), styles.tab, tab === id && styles.tabActive)}
          disabled={isBusy}
          onClick={() => setTab(id)}
        >
          {id === 'video' ? copy.editor.export.tabVideo : copy.editor.export.tabImage}
        </button>
      ))}
    </div>
  )

  if (tab === 'image') {
    return (
      <div className={styles.panel}>
        {tabs}
        <ImageExportTab
          trackTitle={trackTitle}
          projectAspectRatio={projectAspectRatio}
          currentTimeSec={live?.state.currentTime ?? 0}
          canExport={canExport}
          isBusy={isBusy}
          supported={supportsRemotion}
          onExport={handleExportImage}
        />
      </div>
    )
  }

  return (
    <div className={styles.panel}>
      {tabs}
      <div className={cn(styles.body, 'studio-sidebar-scroll')}>
        <div className={styles.field}>
          <Label className={styles.label}>Platform preset</Label>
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

        <div className={styles.grid}>
          <div className={styles.field}>
            <Label className={styles.label}>Format</Label>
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

          <div className={styles.field}>
            <Label className={styles.label}>Resolution</Label>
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

          <div className={styles.field}>
            <Label className={styles.label}>Frame rate</Label>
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

          <div className={styles.field}>
            <Label className={styles.label}>Quality</Label>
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
          <p className={styles.warn}>
            Canvas mode records in real time and exports WebM only.
          </p>
        ) : null}

        <div className={styles.box}>
          <div className={styles.boxHead}>
            <Label>Trim</Label>
            <button
              type="button"
              className={cn(appBtn('export-trim-reset'), styles.reset)}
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

        <div className={styles.field}>
          <Label htmlFor="export-filename" className={styles.label}>
            Filename
          </Label>
          <Input
            id="export-filename"
            value={form.filename}
            disabled={settingsDisabled}
            onChange={(e) => form.setFilename(e.target.value)}
          />
        </div>

        <div className={styles.dest}>
          <Label className={styles.label}>Export to</Label>
          <div
            className={styles.destPath}
            title={
              form.destination === 'picker' && form.pickerDisplayPath
                ? form.pickerDisplayPath
                : copy.editor.export.downloadsFolder
            }
          >
            {form.destination === 'picker' && form.pickerDisplayPath
              ? form.pickerDisplayPath
              : copy.editor.export.downloadsFolder}
          </div>
          {supportsSaveFilePicker() ? (
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              disabled={settingsDisabled}
              appButton="export-destination-picker"
              title="Choose export location"
              onClick={() => void form.handlePickLocation()}
            >
              <Folder className="icon-xs" aria-hidden />
              <span className="sr-only">Choose export location</span>
            </Button>
          ) : null}
        </div>

        <div className={styles.checks}>
          <div className={styles.check}>
            <Checkbox
              id="export-transparent"
              checked={form.transparent}
              disabled={settingsDisabled || !supportsRemotion}
              onCheckedChange={(checked) => form.setTransparent(checked === true)}
            />
            <Label htmlFor="export-transparent">Transparent background</Label>
          </div>
          <div className={styles.check}>
            <Checkbox
              id="export-remember"
              checked={form.rememberSettings}
              disabled={settingsDisabled}
              onCheckedChange={(checked) => form.setRememberSettings(checked === true)}
            />
            <Label htmlFor="export-remember">Remember settings</Label>
          </div>
        </div>

        <div className={styles.history}>
          <button
            type="button"
            className={styles.historyToggle}
            onClick={() => form.setShowHistory((value) => !value)}
          >
            <History aria-hidden />
            Recent exports ({form.history.length})
          </button>
          {form.showHistory && form.history.length > 0 ? (
            <ul className={styles.historyList}>
              {form.history.map((entry) => (
                <li key={entry.id} className={styles.historyItem}>
                  <span className={styles.historyName}>{entry.filename}</span>
                  <span className={styles.historyMeta}>{entry.resolution}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    appButton="export-show-in-folder"
                    title={
                      entry.savedViaPicker
                        ? copy.editor.export.showInFolder
                        : copy.editor.export.showInFolderReExportHint
                    }
                    disabled={!entry.savedViaPicker}
                    onClick={() =>
                      void handleShowInFolder(entry.id, entry.savedViaPicker ?? false)
                    }
                  >
                    <FolderOpen className="icon-xs" aria-hidden />
                    <span className="sr-only">{copy.editor.export.showInFolder}</span>
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
          {folderRevealMessage ? (
            <p className={cn(styles.hint, styles.hintWarn)}>{folderRevealMessage}</p>
          ) : null}
          {form.cloudRecommended ? (
            <p className={styles.hint}>{copy.editor.export.cloudHint}</p>
          ) : null}
        </div>

        {!canExport && !isBusy ? (
          <p className={styles.hint}>{copy.editor.export.needAudioReady}</p>
        ) : null}
      </div>

      <div className={styles.footer}>
        <div className={styles.estimate}>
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
          className={styles.submit}
          onClick={() => void handleExport()}
        >
          <Upload className="icon-xs" aria-hidden />
          {isBusy ? copy.editor.export.ctaBusy : copy.editor.export.cta}
        </Button>
      </div>
    </div>
  )
}
