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
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Choose a 3D template</DialogTitle>
          <DialogDescription>
            Pick a template from the 3D Studio library to add as a layer.
          </DialogDescription>
        </DialogHeader>
        {templates.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            No 3D templates yet. An admin can create one from the account menu&apos;s 3D Studio page.
          </p>
        ) : (
          <div className="grid max-h-[60vh] gap-2 overflow-y-auto sm:grid-cols-2">
            {templates.map((template) => (
              <Button
                key={template.id}
                type="button"
                variant="outline"
                className="h-auto w-full min-w-0 flex-col items-start gap-2 whitespace-normal px-3 py-4 text-left"
                onClick={() => onSelect(template)}
              >
                <Box className="size-5 text-primary" aria-hidden />
                <span className="font-medium">{template.name}</span>
                <span className="w-full min-w-0 text-wrap text-xs font-normal text-muted-foreground">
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
