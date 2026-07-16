'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type NamePromptRequest = {
  title: string
  description?: string
  label?: string
  confirmLabel?: string
  cancelLabel?: string
  defaultValue?: string
  placeholder?: string
}

export type NamePromptResolution =
  | { action: 'cancel' }
  | { action: 'confirm'; name: string }

type PendingPrompt = NamePromptRequest & {
  resolve: (value: NamePromptResolution) => void
}

interface NamePromptContextValue {
  isOpen: boolean
  request: NamePromptRequest | null
  draftName: string
  setDraftName: (name: string) => void
  validationError: string | null
  ask: (request: NamePromptRequest) => Promise<NamePromptResolution>
  confirm: () => void
  cancel: () => void
}

const NamePromptContext = createContext<NamePromptContextValue | null>(null)

export function NamePromptProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingPrompt | null>(null)
  const [draftName, setDraftNameState] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)

  const ask = useCallback((request: NamePromptRequest) => {
    return new Promise<NamePromptResolution>((resolve) => {
      setDraftNameState(request.defaultValue ?? '')
      setValidationError(null)
      setPending({ ...request, resolve })
    })
  }, [])

  const close = useCallback((result: NamePromptResolution) => {
    setPending((current) => {
      if (current) current.resolve(result)
      return null
    })
    setValidationError(null)
  }, [])

  const cancel = useCallback(() => close({ action: 'cancel' }), [close])

  const confirm = useCallback(() => {
    const trimmed = draftName.trim()
    if (!trimmed) {
      setValidationError(`Enter a ${(pending?.label ?? 'name').toLowerCase()}.`)
      return
    }
    close({ action: 'confirm', name: trimmed })
  }, [close, draftName, pending?.label])

  const setDraftName = useCallback((name: string) => {
    setDraftNameState(name)
    setValidationError(null)
  }, [])

  const value = useMemo(
    () => ({
      isOpen: pending !== null,
      request: pending
        ? {
            title: pending.title,
            description: pending.description,
            label: pending.label,
            confirmLabel: pending.confirmLabel,
            cancelLabel: pending.cancelLabel,
            defaultValue: pending.defaultValue,
            placeholder: pending.placeholder,
          }
        : null,
      draftName,
      setDraftName,
      validationError,
      ask,
      confirm,
      cancel,
    }),
    [pending, draftName, setDraftName, validationError, ask, confirm, cancel],
  )

  return <NamePromptContext.Provider value={value}>{children}</NamePromptContext.Provider>
}

export function useNamePromptDialog() {
  const ctx = useContext(NamePromptContext)
  if (!ctx) {
    throw new Error('useNamePromptDialog must be used within NamePromptProvider')
  }
  return ctx
}

export function useNamePromptEscape(isOpen: boolean, cancel: () => void) {
  useEffect(() => {
    if (!isOpen) return
    const onKeydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
    }
    document.addEventListener('keydown', onKeydown)
    return () => document.removeEventListener('keydown', onKeydown)
  }, [isOpen, cancel])
}
