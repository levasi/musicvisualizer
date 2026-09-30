'use client'

import { useCallback, useRef, useState } from 'react'
import { Check, Music } from 'lucide-react'
import { AudioUploader } from '@/components/visualizer/AudioUploader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AUDIO_ACCEPTED_EXT, validateAudioFile } from '@/utils/audioUpload'
import { DEFAULT_TRACKS } from '@/utils/defaultTracks'
import { cn } from '@/lib/utils'

interface EditorAudioPanelProps {
  hasAudio: boolean
  isDefaultAudio: boolean
  activeDefaultTrackId: string | null
  audioFileName: string
  projectBpm: number
  onAudioSelect: (file: File) => void
  onAudioRemove: () => void
  onDefaultTrackSelect: (trackId: string) => void
  onProjectBpmChange: (value: number) => void
}

function audioFileExtension(name: string): string | null {
  const ext = name.split('.').pop()?.toUpperCase()
  if (!ext || ext === name.toUpperCase()) return null
  return ext
}

export function EditorAudioPanel({
  hasAudio,
  isDefaultAudio,
  activeDefaultTrackId,
  audioFileName,
  projectBpm,
  onAudioSelect,
  onAudioRemove,
  onDefaultTrackSelect,
  onProjectBpmChange,
}: EditorAudioPanelProps) {
  const replaceInputRef = useRef<HTMLInputElement | null>(null)
  const [replaceError, setReplaceError] = useState<string | null>(null)

  function onBpmInput(event: React.ChangeEvent<HTMLInputElement>) {
    const raw = Number(event.target.value)
    const bpm = Number.isFinite(raw) ? Math.max(0, Math.min(200, Math.round(raw))) : 0
    onProjectBpmChange(bpm)
  }

  const handleReplaceFiles = useCallback(
    (files: FileList | null) => {
      if (!files?.length) return
      const file = files[0]!
      const validationError = validateAudioFile(file)
      if (validationError) {
        setReplaceError(validationError)
        return
      }
      setReplaceError(null)
      onAudioSelect(file)
    },
    [onAudioSelect],
  )

  const openReplacePicker = useCallback(() => {
    replaceInputRef.current?.click()
  }, [])

  const extension = audioFileExtension(audioFileName)

  return (
    <Card data-tour="audio-panel" className="audio-panel">
      <CardHeader className="audio-panel__header">
        <CardTitle className="audio-panel__title">Audio</CardTitle>
      </CardHeader>

      <CardContent className="audio-panel__body studio-sidebar-scroll">
        {isDefaultAudio ? (
          <>
            <div className="audio-panel__section">
              <p className="studio-section-label">Demo tracks</p>
              <ul className="audio-panel__track-list">
                {DEFAULT_TRACKS.map((track) => {
                  const isActive = activeDefaultTrackId === track.id
                  return (
                    <li key={track.id}>
                      <button
                        type="button"
                        className={cn(
                          'audio-panel__track',
                          isActive && 'audio-panel__track--active',
                        )}
                        onClick={() => onDefaultTrackSelect(track.id)}
                      >
                        <div className="audio-panel__track-icon">
                          {isActive ? <Check aria-hidden /> : <Music aria-hidden />}
                        </div>
                        <div className="audio-panel__track-meta">
                          <p className="audio-panel__track-name">{track.name}</p>
                          <p className="audio-panel__track-artist">{track.artist}</p>
                          {track.genre ? (
                            <Badge variant="outline" className="audio-panel__track-genre">
                              {track.genre}
                            </Badge>
                          ) : null}
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="audio-panel__section">
              <p className="studio-section-label">Or upload your own</p>
              <AudioUploader compact onSelect={onAudioSelect} />
            </div>
          </>
        ) : hasAudio ? (
          <div className="audio-panel__current">
            <div className="audio-panel__current-main">
              <div className="audio-panel__current-icon">
                <Music aria-hidden />
              </div>
              <div className="audio-panel__current-meta">
                <p className="studio-section-label">Current track</p>
                <p className="audio-panel__current-name" title={audioFileName}>
                  {audioFileName}
                </p>
                {extension ? <span className="audio-panel__ext">{extension}</span> : null}
              </div>
            </div>

            <div className="audio-panel__current-actions">
              <Button type="button" variant="cta" className="audio-panel__replace" onClick={openReplacePicker}>
                Replace
              </Button>
              <Button type="button" variant="ghost" size="sm" className="audio-panel__remove" onClick={onAudioRemove}>
                Remove
              </Button>
            </div>

            <input
              ref={replaceInputRef}
              type="file"
              accept={AUDIO_ACCEPTED_EXT}
              className="hidden"
              onChange={(e) => {
                handleReplaceFiles(e.target.files)
                e.target.value = ''
              }}
            />
            {replaceError ? <p className="audio-panel__error">{replaceError}</p> : null}
          </div>
        ) : (
          <>
            <div className="audio-panel__section">
              <p className="studio-section-label">Demo tracks</p>
              <ul className="audio-panel__track-list">
                {DEFAULT_TRACKS.map((track) => (
                  <li key={track.id}>
                    <button
                      type="button"
                      className="audio-panel__track"
                      onClick={() => onDefaultTrackSelect(track.id)}
                    >
                      <div className="audio-panel__track-icon">
                        <Music aria-hidden />
                      </div>
                      <div className="audio-panel__track-meta">
                        <p className="audio-panel__track-name">{track.name}</p>
                        <p className="audio-panel__track-artist">{track.artist}</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <AudioUploader onSelect={onAudioSelect} />
          </>
        )}

        <Label className="audio-panel__bpm studio-section-label">
          <span className="audio-panel__bpm-row">
            <span>BPM</span>
            <span className="audio-panel__bpm-hint">0 = auto</span>
          </span>
          <Input
            type="number"
            min={0}
            max={200}
            step={1}
            className="audio-panel__bpm-input"
            value={projectBpm}
            placeholder="Auto"
            onChange={onBpmInput}
          />
        </Label>
      </CardContent>
    </Card>
  )
}
