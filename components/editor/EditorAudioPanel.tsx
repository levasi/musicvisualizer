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
    <Card
      data-tour="audio-panel"
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none"
    >
      <CardHeader className="shrink-0 space-y-0 border-b border-white/[0.08] px-4 py-3">
        <CardTitle className="text-sm font-semibold tracking-wide text-white">Audio</CardTitle>
      </CardHeader>

      <CardContent className="studio-sidebar-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {isDefaultAudio ? (
          <>
            <div className="space-y-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Demo tracks
              </p>
              <ul className="space-y-1.5">
                {DEFAULT_TRACKS.map((track) => {
                  const isActive = activeDefaultTrackId === track.id
                  return (
                    <li key={track.id}>
                      <button
                        type="button"
                        className={cn(
                          'flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                          isActive
                            ? 'border-primary/50 bg-primary/10'
                            : 'border-white/[0.08] bg-white/[0.03] hover:border-white/[0.14] hover:bg-white/[0.05]',
                        )}
                        onClick={() => onDefaultTrackSelect(track.id)}
                      >
                        <div
                          className={cn(
                            'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md',
                            isActive ? 'bg-primary/20 text-primary' : 'bg-white/[0.06] text-muted-foreground',
                          )}
                        >
                          {isActive ? (
                            <Check className="size-4" aria-hidden />
                          ) : (
                            <Music className="size-4" aria-hidden />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold leading-snug text-white">{track.name}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{track.artist}</p>
                          {track.genre ? (
                            <Badge
                              variant="outline"
                              className="mt-1.5 text-[10px] font-normal"
                            >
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

            <div className="space-y-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Or upload your own
              </p>
              <AudioUploader compact onSelect={onAudioSelect} />
            </div>
          </>
        ) : hasAudio ? (
          <div className="overflow-hidden rounded-lg border border-white/[0.08] bg-white/[0.03]">
            <div className="flex items-start gap-3 p-4">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Music className="size-5" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Current track
                </p>
                <p
                  className="mt-1 text-sm font-semibold leading-snug text-white truncate"
                  title={audioFileName}
                >
                  {audioFileName}
                </p>
                {extension ? (
                  <span className="mt-1.5 inline-flex rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {extension}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex gap-2 border-t border-white/[0.06] p-2">
              <Button
                type="button"
                variant="cta"
                className="flex-1 text-sm"
                onClick={openReplacePicker}
              >
                Replace
              </Button>
              <Button
                type="button"
                variant="onDark"
                size="sm"
                className="px-3"
                onClick={onAudioRemove}
              >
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
            {replaceError ? (
              <p className="px-3 pb-3 text-xs text-rose-400">{replaceError}</p>
            ) : null}
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Demo tracks
              </p>
              <ul className="space-y-1.5">
                {DEFAULT_TRACKS.map((track) => (
                  <li key={track.id}>
                    <button
                      type="button"
                      className="flex w-full items-start gap-3 rounded-lg border border-white/[0.08] bg-white/[0.03] p-3 text-left transition-colors hover:border-white/[0.14] hover:bg-white/[0.05]"
                      onClick={() => onDefaultTrackSelect(track.id)}
                    >
                      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-white/[0.06] text-muted-foreground">
                        <Music className="size-4" aria-hidden />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-snug text-white">{track.name}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{track.artist}</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <AudioUploader onSelect={onAudioSelect} />
          </>
        )}

        <Label className="flex flex-col gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground font-normal">
          <span className="flex items-center justify-between gap-2">
            <span>BPM</span>
            <span className="text-[10px] normal-case tracking-normal text-muted-foreground">
              0 = auto
            </span>
          </span>
          <Input
            type="number"
            min={0}
            max={200}
            step={1}
            className="text-sm normal-case tracking-normal"
            value={projectBpm}
            placeholder="Auto"
            onChange={onBpmInput}
          />
        </Label>
      </CardContent>
    </Card>
  )
}
