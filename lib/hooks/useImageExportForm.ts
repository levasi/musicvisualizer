'use client'

import { useCallback, useEffect, useState } from 'react'
import type { AspectRatio } from '@/types/visualizer'
import type {
  ExportDestination,
  ExportResolution,
  ImageExportFormat,
  ImageExportOptions,
} from '@/types/export'
import { pickExportLocation } from '@/features/export/exportSave'

const IMAGE_EXTENSION: Record<ImageExportFormat, string> = { png: 'png', jpeg: 'jpg' }

function imageFilename(base: string, format: ImageExportFormat) {
  const clean = base.trim().replace(/\.[^/.]+$/, '').replace(/[^\w\s-]/g, '').replace(/\s+/g, '-')
  return `${clean || 'visualizer-frame'}.${IMAGE_EXTENSION[format]}`
}

/** Form state for the export panel's Image tab. */
export function useImageExportForm({
  trackTitle,
  projectAspectRatio,
}: {
  trackTitle: string
  projectAspectRatio: AspectRatio
}) {
  const [format, setFormat] = useState<ImageExportFormat>('png')
  const [resolution, setResolution] = useState<ExportResolution>('1080p')
  const [transparent, setTransparent] = useState(false)
  const [filename, setFilename] = useState(() => imageFilename(`${trackTitle}-frame`, 'png'))
  const [destination, setDestination] = useState<ExportDestination>('downloads')
  const [fileHandle, setFileHandle] = useState<FileSystemFileHandle | null>(null)
  const [pickerDisplayPath, setPickerDisplayPath] = useState<string | null>(null)

  // Keep the extension in sync with the chosen format; a picked file is for the old type.
  useEffect(() => {
    setFilename((prev) => imageFilename(prev, format))
    setFileHandle(null)
    setPickerDisplayPath(null)
    setDestination('downloads')
  }, [format])

  const handlePickLocation = useCallback(async () => {
    const pick = await pickExportLocation(filename || imageFilename(trackTitle, format), format)
    if (!pick || pick.kind !== 'file') return
    setFileHandle(pick.handle)
    setFilename(pick.handle.name)
    setPickerDisplayPath(pick.displayPath)
    setDestination('picker')
  }, [filename, format, trackTitle])

  const canStart = Boolean(filename.trim())

  const buildOptions = useCallback(
    (timeSec: number): ImageExportOptions => ({
      filename,
      format,
      resolution,
      aspectRatio: projectAspectRatio,
      timeSec,
      transparent: transparent && format === 'png',
      destination,
      fileHandle: destination === 'picker' ? fileHandle : null,
      directoryHandle: null,
      pickerDisplayPath: destination === 'picker' ? pickerDisplayPath : null,
    }),
    [destination, fileHandle, filename, format, pickerDisplayPath, projectAspectRatio, resolution, transparent],
  )

  return {
    format,
    setFormat,
    resolution,
    setResolution,
    transparent,
    setTransparent,
    filename,
    setFilename,
    destination,
    pickerDisplayPath,
    handlePickLocation,
    canStart,
    buildOptions,
  }
}
