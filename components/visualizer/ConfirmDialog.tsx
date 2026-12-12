'use client'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useConfirmDialog, useConfirmDialogEscape } from '@/lib/providers/confirm-dialog-provider'

export function ConfirmDialog() {
  const { isOpen, message, title, confirmLabel, cancelLabel, destructive, accept, dismiss } =
    useConfirmDialog()

  useConfirmDialogEscape(isOpen, dismiss)

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => { if (!open) dismiss() }}>
      <AlertDialogContent data-confirm-dialog>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{message}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={dismiss}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? 'destructive' : 'default'}
            onClick={accept}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
