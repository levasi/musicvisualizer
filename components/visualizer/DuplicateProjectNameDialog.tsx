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
        className="duplicate-name-dialog"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <AlertDialogHeader className="duplicate-name-dialog__header">
          <AlertDialogTitle>{entityTitle} name already in use</AlertDialogTitle>
          <AlertDialogDescription className="duplicate-name-dialog__desc">
            A {entityLabel} named "{request.existingName}" already exists. Overwrite that{' '}
            {entityLabel} or save under a different name.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="duplicate-name-dialog__body">
          <Label htmlFor="duplicate-project-name" className="duplicate-name-dialog__label">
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
            <p className="duplicate-name-dialog__error">{validationError}</p>
          ) : null}
        </div>

        <AlertDialogFooter className="duplicate-name-dialog__footer">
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
