'use client'

import { FlaskConical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { ShaderPreset } from '@/types/shaderPreset'

interface ShaderPresetPickerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  presets: ShaderPreset[]
  onSelect: (preset: ShaderPreset) => void
}

export function ShaderPresetPickerDialog({
  open,
  onOpenChange,
  presets,
  onSelect,
}: ShaderPresetPickerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Choose a shader</DialogTitle>
          <DialogDescription>Pick a shader from the preset library to add as a layer.</DialogDescription>
        </DialogHeader>
        {presets.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            No shader presets yet. An admin can create one from the account menu&apos;s Shaders studio page.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 max-h-[60vh] overflow-y-auto">
            {presets.map((preset) => (
              <Button
                key={preset.id}
                type="button"
                variant="outline"
                className="h-auto w-full min-w-0 flex-col items-start gap-2 whitespace-normal py-4 px-3 text-left"
                onClick={() => onSelect(preset)}
              >
                <FlaskConical className="size-5 text-primary" aria-hidden />
                <span className="font-medium">{preset.name}</span>
                <span className="w-full min-w-0 text-wrap text-xs font-normal text-muted-foreground">
                  {preset.data.uniformDefs.length} editable propert{preset.data.uniformDefs.length === 1 ? 'y' : 'ies'}
                </span>
              </Button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
