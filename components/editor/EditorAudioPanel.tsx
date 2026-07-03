'use client'

import { AudioUploader } from '@/components/visualizer/AudioUploader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface EditorAudioPanelProps {
  audioFileName: string
  projectBpm: number
  onAudioSelect: (file: File) => void
  onProjectBpmChange: (value: number) => void
}

export function EditorAudioPanel({
  audioFileName,
  projectBpm,
  onAudioSelect,
  onProjectBpmChange,
}: EditorAudioPanelProps) {
  function onBpmInput(event: React.ChangeEvent<HTMLInputElement>) {
    const raw = Number(event.target.value)
    const bpm = Number.isFinite(raw) ? Math.max(0, Math.min(200, Math.round(raw))) : 0
    onProjectBpmChange(bpm)
  }

  return (
    <Card className="flex h-full min-h-0 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none">
      <CardHeader className="shrink-0 space-y-0 border-b border-white/[0.08] px-4 py-3">
        <CardTitle className="text-sm font-semibold tracking-wide text-white">Audio</CardTitle>
      </CardHeader>

      <CardContent className="studio-sidebar-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 space-y-4">
        <div className="space-y-2">
          {audioFileName ? (
            <p className="text-xs text-muted-foreground truncate" title={audioFileName}>
              Current: {audioFileName}
            </p>
          ) : null}
          <AudioUploader onSelect={onAudioSelect} />
        </div>

        <Label className="flex flex-col gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground font-normal">
          <span className="flex items-center justify-between gap-2">
            <span>BPM</span>
            <span className="text-[10px] normal-case tracking-normal text-muted-foreground">0 = auto</span>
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
