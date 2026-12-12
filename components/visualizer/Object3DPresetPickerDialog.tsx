'use client'

import { Box } from 'lucide-react'
import { PresetPickerDialog } from '@/components/visualizer/PresetPickerDialog/PresetPickerDialog'
import type { Object3DTemplate } from '@/types/object3dTemplate'

interface Object3DPresetPickerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  templates: Object3DTemplate[]
  onSelect: (template: Object3DTemplate) => void
}

export function Object3DPresetPickerDialog({
  open,
  onOpenChange,
  templates,
  onSelect,
}: Object3DPresetPickerDialogProps) {
  return (
    <PresetPickerDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Choose a 3D template"
      description="Pick a template from the 3D Studio library to add as a layer."
      emptyMessage={
        <>No 3D templates yet. An admin can create one from the account menu&apos;s 3D Studio page.</>
      }
      icon={Box}
      items={templates}
      describeItem={(template) => {
        const options = template.data.optionDefs.length
        return `${template.data.source}${options > 0 ? ` · ${options} option${options === 1 ? '' : 's'}` : ''}`
      }}
      onSelect={onSelect}
    />
  )
}
