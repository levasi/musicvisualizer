'use client'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  useDuplicateProjectNameDialog,
  useDuplicateProjectNameEscape,
} from '@/lib/providers/duplicate-project-name-provider'

export function DuplicateProjectNameDialog() {
  const {
    isOpen,
    request,
    draftName,
    setDraftName,
    validationError,
    overwrite,
    saveWithNewName,
    cancel,
  } = useDuplicateProjectNameDialog()

  useDuplicateProjectNameEscape(isOpen, cancel)

  if (!request) return null

  const entity = request.entity ?? 'project'
  const entityLabel = entity === 'template' ? 'template' : 'project'
  const entityTitle = entity === 'template' ? 'Template' : 'Project'

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => { if (!open) cancel() }}>
      <AlertDialogContent
        data-duplicate-project-dialog
        className="max-w-md sm:max-w-md"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle>{entityTitle} name already in use</AlertDialogTitle>
          <AlertDialogDescription className="text-left">
            A {entityLabel} named “{request.existingName}” already exists. Overwrite that{' '}
            {entityLabel} or save under a different name.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2">
          <Label htmlFor="duplicate-project-name" className="text-xs text-muted-foreground">
            {entityTitle} name
          </Label>
          <Input
            id="duplicate-project-name"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                saveWithNewName()
              }
            }}
          />
          {validationError ? (
            <p className="text-xs text-rose-400">{validationError}</p>
          ) : null}
        </div>

        <AlertDialogFooter className="flex-col gap-2 sm:flex-col sm:items-stretch">
          <Button type="button" variant="destructive" onClick={overwrite}>
            Overwrite existing {entityLabel}
          </Button>
          <Button type="button" onClick={saveWithNewName}>
            Save with new name
          </Button>
          <AlertDialogCancel onClick={cancel}>Cancel</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
