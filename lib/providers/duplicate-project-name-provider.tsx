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

export type DuplicateProjectNameRequest = {
  proposedName: string
  existingName: string
  suggestedName: string
  /** Defaults to project copy in the dialog. */
  entity?: 'project' | 'template'
}

export type DuplicateProjectNameResolution =
  | { action: 'cancel' }
  | { action: 'overwrite' }
  | { action: 'rename'; name: string }

type PendingDuplicate = DuplicateProjectNameRequest & {
  resolve: (value: DuplicateProjectNameResolution) => void
}

interface DuplicateProjectNameContextValue {
  isOpen: boolean
  request: DuplicateProjectNameRequest | null
  draftName: string
  setDraftName: (name: string) => void
  validationError: string | null
  ask: (request: DuplicateProjectNameRequest) => Promise<DuplicateProjectNameResolution>
  overwrite: () => void
  saveWithNewName: () => void
  cancel: () => void
}

const DuplicateProjectNameContext = createContext<DuplicateProjectNameContextValue | null>(null)

export function DuplicateProjectNameProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingDuplicate | null>(null)
  const [draftName, setDraftNameState] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)

  const ask = useCallback((request: DuplicateProjectNameRequest) => {
    return new Promise<DuplicateProjectNameResolution>((resolve) => {
      setDraftNameState(request.suggestedName)
      setValidationError(null)
      setPending({ ...request, resolve })
    })
  }, [])

  const close = useCallback((result: DuplicateProjectNameResolution) => {
    setPending((current) => {
      if (current) current.resolve(result)
      return null
    })
    setValidationError(null)
  }, [])

  const cancel = useCallback(() => close({ action: 'cancel' }), [close])
  const overwrite = useCallback(() => close({ action: 'overwrite' }), [close])

  const saveWithNewName = useCallback(() => {
    const trimmed = draftName.trim()
    if (!trimmed) {
      setValidationError(
        pending?.entity === 'template' ? 'Enter a template name.' : 'Enter a project name.',
      )
      return
    }
    if (pending && trimmed.toLowerCase() === pending.existingName.trim().toLowerCase()) {
      setValidationError(
        pending.entity === 'template'
          ? 'Choose a different name, or overwrite the existing template.'
          : 'Choose a different name, or overwrite the existing project.',
      )
      return
    }
    close({ action: 'rename', name: trimmed })
  }, [close, draftName, pending])

  const setDraftName = useCallback((name: string) => {
    setDraftNameState(name)
    setValidationError(null)
  }, [])

  const value = useMemo(
    () => ({
      isOpen: pending !== null,
      request: pending
        ? {
            proposedName: pending.proposedName,
            existingName: pending.existingName,
            suggestedName: pending.suggestedName,
            entity: pending.entity ?? 'project',
          }
        : null,
      draftName,
      setDraftName,
      validationError,
      ask,
      overwrite,
      saveWithNewName,
      cancel,
    }),
    [
      pending,
      draftName,
      setDraftName,
      validationError,
      ask,
      overwrite,
      saveWithNewName,
      cancel,
    ],
  )

  return (
    <DuplicateProjectNameContext.Provider value={value}>
      {children}
    </DuplicateProjectNameContext.Provider>
  )
}

export function useDuplicateProjectNameDialog() {
  const ctx = useContext(DuplicateProjectNameContext)
  if (!ctx) {
    throw new Error('useDuplicateProjectNameDialog must be used within DuplicateProjectNameProvider')
  }
  return ctx
}

export function useDuplicateProjectNameEscape(isOpen: boolean, cancel: () => void) {
  useEffect(() => {
    if (!isOpen) return
    const onKeydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
    }
    document.addEventListener('keydown', onKeydown)
    return () => document.removeEventListener('keydown', onKeydown)
  }, [isOpen, cancel])
}
