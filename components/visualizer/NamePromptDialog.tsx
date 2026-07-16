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
  useNamePromptDialog,
  useNamePromptEscape,
} from '@/lib/providers/name-prompt-provider'

export function NamePromptDialog() {
  const {
    isOpen,
    request,
    draftName,
    setDraftName,
    validationError,
    confirm,
    cancel,
  } = useNamePromptDialog()

  useNamePromptEscape(isOpen, cancel)

  if (!request) return null

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => { if (!open) cancel() }}>
      <AlertDialogContent
        data-name-prompt-dialog
        className="max-w-md sm:max-w-md"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle>{request.title}</AlertDialogTitle>
          {request.description ? (
            <AlertDialogDescription className="text-left">
              {request.description}
            </AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>

        <div className="space-y-2">
          <Label htmlFor="name-prompt-input" className="text-xs text-muted-foreground">
            {request.label ?? 'Name'}
          </Label>
          <Input
            id="name-prompt-input"
            autoFocus
            value={draftName}
            placeholder={request.placeholder}
            onChange={(e) => setDraftName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                confirm()
              }
            }}
          />
          {validationError ? (
            <p className="text-xs text-rose-400">{validationError}</p>
          ) : null}
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel onClick={cancel}>
            {request.cancelLabel ?? 'Cancel'}
          </AlertDialogCancel>
          <Button type="button" onClick={confirm}>
            {request.confirmLabel ?? 'Continue'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
