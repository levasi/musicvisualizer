'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type ConfirmDialogOptions = {
  title?: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
}

type PendingConfirm = {
  message: string
  options: ConfirmDialogOptions
  resolve: (value: boolean) => void
}

interface ConfirmDialogContextValue {
  isOpen: boolean
  message: string
  title: string
  confirmLabel: string
  cancelLabel: string
  destructive: boolean
  confirm: (message: string, options?: ConfirmDialogOptions) => Promise<boolean>
  accept: () => void
  dismiss: () => void
}

const ConfirmDialogContext = createContext<ConfirmDialogContextValue | null>(null)

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null)

  const confirm = useCallback((message: string, options: ConfirmDialogOptions = {}) => {
    return new Promise<boolean>((resolve) => {
      setPending({ message, options, resolve })
    })
  }, [])

  const close = useCallback((result: boolean) => {
    setPending((current) => {
      if (current) current.resolve(result)
      return null
    })
  }, [])

  const accept = useCallback(() => close(true), [close])
  const dismiss = useCallback(() => close(false), [close])

  const value = useMemo(
    () => ({
      isOpen: pending !== null,
      message: pending?.message ?? '',
      title: pending?.options.title ?? 'Confirm',
      confirmLabel: pending?.options.confirmLabel ?? 'OK',
      cancelLabel: pending?.options.cancelLabel ?? 'Cancel',
      destructive: pending?.options.destructive ?? false,
      confirm,
      accept,
      dismiss,
    }),
    [pending, confirm, accept, dismiss],
  )

  return (
    <ConfirmDialogContext.Provider value={value}>{children}</ConfirmDialogContext.Provider>
  )
}

export function useConfirmDialog() {
  const ctx = useContext(ConfirmDialogContext)
  if (!ctx) throw new Error('useConfirmDialog must be used within ConfirmDialogProvider')
  return ctx
}

export function useConfirmDialogEscape(isOpen: boolean, dismiss: () => void) {
  useEffect(() => {
    if (!isOpen) return
    const onKeydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss()
    }
    document.addEventListener('keydown', onKeydown)
    return () => document.removeEventListener('keydown', onKeydown)
  }, [isOpen, dismiss])
}
