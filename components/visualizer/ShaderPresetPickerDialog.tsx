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
      <DialogContent className="preset-picker-dialog">
        <DialogHeader>
          <DialogTitle>Choose a shader</DialogTitle>
          <DialogDescription>Pick a shader from the preset library to add as a layer.</DialogDescription>
        </DialogHeader>
        {presets.length === 0 ? (
          <p className="preset-picker-dialog__empty">
            No shader presets yet. An admin can create one from the account menu&apos;s Shaders studio page.
          </p>
        ) : (
          <div className="preset-picker-dialog__grid">
            {presets.map((preset) => (
              <Button
                key={preset.id}
                type="button"
                variant="outline"
                className="layer-type-card"
                onClick={() => onSelect(preset)}
              >
                <FlaskConical className="layer-type-card__icon" aria-hidden />
                <span className="layer-type-card__name">{preset.name}</span>
                <span className="layer-type-card__desc">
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
