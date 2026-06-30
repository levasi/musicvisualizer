'use client'

import { useCallback, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

const ACCEPTED = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp3', 'audio/x-wav']
const ACCEPTED_EXT = '.mp3,.wav,.ogg'

interface AudioUploaderProps {
  compact?: boolean
  onSelect: (file: File) => void
}

export function AudioUploader({ compact = false, onSelect }: AudioUploaderProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const validateFile = useCallback((file: File): boolean => {
    const ext = file.name.split('.').pop()?.toLowerCase()
    const validExt = ['mp3', 'wav', 'ogg'].includes(ext ?? '')
    const validType = ACCEPTED.some(
      (t) => file.type.includes(t.split('/')[1] ?? '') || file.type === t,
    )
    if (!validExt && !validType) {
      setError('Please upload MP3, WAV, or OGG files only.')
      return false
    }
    setError(null)
    return true
  }, [])

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files?.length) return
      const file = files[0]!
      if (validateFile(file)) onSelect(file)
    },
    [onSelect, validateFile],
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
        'relative border-2 border-dashed rounded-xl text-center transition-colors cursor-pointer',
        compact ? 'p-3' : 'p-6',
        isDragging
          ? 'border-primary bg-primary/10'
          : 'border-border hover:border-primary/50 hover:bg-accent',
      )}
      onClick={openPicker}
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_EXT}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      <div className="flex flex-col items-center gap-2">
        <svg
          className={cn('text-primary opacity-80', compact ? 'w-7 h-7' : 'w-10 h-10')}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"
          />
        </svg>
        <p className={cn('font-medium text-foreground', compact ? 'text-xs' : 'text-sm')}>
          Drop audio here or click to upload
        </p>
        <p className={cn('text-muted-foreground', compact ? 'text-[10px]' : 'text-xs')}>MP3, WAV, OGG</p>
      </div>

      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
    </div>
  )
}
