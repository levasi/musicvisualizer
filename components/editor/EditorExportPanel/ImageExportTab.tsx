'use client'

import { useCallback } from 'react'
import { Folder, ImageDown, Info } from 'lucide-react'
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
import type { AspectRatio } from '@/types/visualizer'
import type { ExportResolution, ImageExportFormat, ImageExportOptions } from '@/types/export'
import { useImageExportForm } from '@/lib/hooks/useImageExportForm'
import { exportDimensionsForAspect } from '@/engine/export/exportDimensions'
import { resolutionShortSide } from '@/features/export/exportSettings'
import { supportsSaveFilePicker } from '@/features/export/exportSave'
import { formatTrackTime } from '@/utils/formatTrackTime'
import { cn } from '@/lib/utils'
import { copy } from '@/content/copy'
import styles from './EditorExportPanel.module.scss'

interface ImageExportTabProps {
  trackTitle: string
  projectAspectRatio: AspectRatio
  /** Playhead time; the exported frame is taken from here. */
  currentTimeSec: number
  canExport: boolean
  isBusy: boolean
  /** Image export renders through the WebGL (Remotion) pipeline only. */
  supported: boolean
  onExport: (options: ImageExportOptions) => Promise<void>
}

export function ImageExportTab({
  trackTitle,
  projectAspectRatio,
  currentTimeSec,
  canExport,
  isBusy,
  supported,
  onExport,
}: ImageExportTabProps) {
  const form = useImageExportForm({ trackTitle, projectAspectRatio })
  const { width, height } = exportDimensionsForAspect(
    projectAspectRatio,
    resolutionShortSide(form.resolution),
  )
  const disabled = isBusy || !supported

  const handleExport = useCallback(
    () => onExport(form.buildOptions(currentTimeSec)),
    [currentTimeSec, form, onExport],
  )

  return (
    <>
      <div className={cn(styles.body, 'studio-sidebar-scroll')}>
        <div className={styles.grid}>
          <div className={styles.field}>
            <Label className={styles.label}>Format</Label>
            <Select
              value={form.format}
              disabled={disabled}
              onValueChange={(value) => form.setFormat(value as ImageExportFormat)}
            >
              <SelectTrigger className="layer-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="png">PNG</SelectItem>
                <SelectItem value="jpeg">JPEG</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={styles.field}>
            <Label className={styles.label}>Resolution</Label>
            <Select
              value={form.resolution}
              disabled={disabled}
              onValueChange={(value) => form.setResolution(value as ExportResolution)}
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
        </div>

        {!supported ? <p className={styles.warn}>{copy.editor.export.imageNeedsWebgl}</p> : null}

        <div className={styles.field}>
          <Label htmlFor="export-image-filename" className={styles.label}>
            Filename
          </Label>
          <Input
            id="export-image-filename"
            value={form.filename}
            disabled={disabled}
            onChange={(e) => form.setFilename(e.target.value)}
          />
        </div>

        <div className={styles.dest}>
          <Label className={styles.label}>Export to</Label>
          <div className={styles.destPath} title={form.pickerDisplayPath ?? copy.editor.export.downloadsFolder}>
            {form.destination === 'picker' && form.pickerDisplayPath
              ? form.pickerDisplayPath
              : copy.editor.export.downloadsFolder}
          </div>
          {supportsSaveFilePicker() ? (
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              disabled={disabled}
              appButton="export-image-destination-picker"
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
              id="export-image-transparent"
              checked={form.transparent && form.format === 'png'}
              disabled={disabled || form.format !== 'png'}
              onCheckedChange={(checked) => form.setTransparent(checked === true)}
            />
            <Label htmlFor="export-image-transparent">Transparent background (PNG)</Label>
          </div>
        </div>

        {!canExport && !isBusy ? (
          <p className={styles.hint}>{copy.editor.export.needAudioReady}</p>
        ) : null}
      </div>

      <div className={styles.footer}>
        <div className={styles.estimate}>
          <Info aria-hidden />
          <p>
            Frame at {formatTrackTime(currentTimeSec)} · {width}×{height}
          </p>
        </div>
        <Button
          type="button"
          variant="cta"
          size="sm"
          appButton="editor-export-image"
          disabled={!canExport || !form.canStart || disabled}
          className={styles.submit}
          onClick={() => void handleExport()}
        >
          <ImageDown className="icon-xs" aria-hidden />
          {isBusy ? copy.editor.export.ctaBusy : copy.editor.export.imageCta}
        </Button>
      </div>
    </>
  )
}
