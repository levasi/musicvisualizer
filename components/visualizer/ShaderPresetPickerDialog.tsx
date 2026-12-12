'use client'

import { FlaskConical } from 'lucide-react'
import { PresetPickerDialog } from '@/components/visualizer/PresetPickerDialog/PresetPickerDialog'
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
    <PresetPickerDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Choose a shader"
      description="Pick a shader from the preset library to add as a layer."
      emptyMessage={
        <>No shader presets yet. An admin can create one from the account menu&apos;s Shaders studio page.</>
      }
      icon={FlaskConical}
      items={presets}
      describeItem={(preset) => {
        const count = preset.data.uniformDefs.length
        return `${count} editable propert${count === 1 ? 'y' : 'ies'}`
      }}
      onSelect={onSelect}
    />
  )
}
