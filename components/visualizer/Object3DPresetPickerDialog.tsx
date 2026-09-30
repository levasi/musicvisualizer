'use client'

import { Box } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="preset-picker-dialog">
        <DialogHeader>
          <DialogTitle>Choose a 3D template</DialogTitle>
          <DialogDescription>
            Pick a template from the 3D Studio library to add as a layer.
          </DialogDescription>
        </DialogHeader>
        {templates.length === 0 ? (
          <p className="preset-picker-dialog__empty">
            No 3D templates yet. An admin can create one from the account menu&apos;s 3D Studio page.
          </p>
        ) : (
          <div className="preset-picker-dialog__grid">
            {templates.map((template) => (
              <Button
                key={template.id}
                type="button"
                variant="outline"
                className="layer-type-card"
                onClick={() => onSelect(template)}
              >
                <Box className="layer-type-card__icon" aria-hidden />
                <span className="layer-type-card__name">{template.name}</span>
                <span className="layer-type-card__desc">
                  {template.data.source}
                  {template.data.optionDefs.length > 0
                    ? ` · ${template.data.optionDefs.length} option${template.data.optionDefs.length === 1 ? '' : 's'}`
                    : ''}
                </span>
              </Button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
