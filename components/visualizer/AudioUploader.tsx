'use client'

import { useCallback, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { AUDIO_ACCEPTED_EXT, validateAudioFile } from '@/utils/audioUpload'

interface AudioUploaderProps {
  compact?: boolean
  onSelect: (file: File) => void
}

export function AudioUploader({ compact = false, onSelect }: AudioUploaderProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files?.length) return
      const file = files[0]!
      const validationError = validateAudioFile(file)
      if (validationError) {
        setError(validationError)
        return
      }
      setError(null)
      onSelect(file)
    },
    [onSelect],
  )

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      handleFiles(e.dataTransfer?.files ?? null)
    },
    [handleFiles],
  )

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const onDragLeave = useCallback(() => {
    setIsDragging(false)
  }, [])

  const openPicker = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  return (
    <div
      className={cn(
        'audio-uploader',
        compact && 'audio-uploader--compact',
        isDragging && 'audio-uploader--dragging',
      )}
      onClick={openPicker}
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={AUDIO_ACCEPTED_EXT}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      <div className="audio-uploader__inner">
        <svg className="audio-uploader__icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"
          />
        </svg>
        <p className="audio-uploader__title">Drop audio here or click to upload</p>
        <p className="audio-uploader__hint">MP3, WAV, OGG</p>
      </div>

      {error ? <p className="audio-uploader__error">{error}</p> : null}
    </div>
  )
}
