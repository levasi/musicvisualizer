'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import { applyDesignTokens, loadSavedDesignTokens } from '@/utils/designTokens'
import { isEditorPathname } from '@/utils/accountThemes'

interface DesignSystemContextValue {
  openDialog: () => void
}

const DesignSystemContext = createContext<DesignSystemContextValue | null>(null)

// Loaded on first open so the dialog (and its CSS) stays out of every route's initial bundle.
const DesignSystemDialog = dynamic(
  () =>
    import('@/components/design-system/DesignSystemDialog/DesignSystemDialog').then(
      (m) => m.DesignSystemDialog,
    ),
  { ssr: false },
)

export function DesignSystemProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [dialogOpen, setDialogOpen] = useState(false)
  // Stays true after the first open so the dialog can animate closed.
  const [dialogMounted, setDialogMounted] = useState(false)

  useEffect(() => {
    if (isEditorPathname(pathname)) return
    const saved = loadSavedDesignTokens()
    if (saved) applyDesignTokens(saved)
  }, [pathname])

  const openDialog = useCallback(() => {
    setDialogMounted(true)
    setDialogOpen(true)
  }, [])

  const value = useMemo(() => ({ openDialog }), [openDialog])

  return (
    <DesignSystemContext.Provider value={value}>
      {children}
      {dialogMounted ? <DesignSystemDialog open={dialogOpen} onOpenChange={setDialogOpen} /> : null}
    </DesignSystemContext.Provider>
  )
}

export function useDesignSystem(): DesignSystemContextValue {
  const ctx = useContext(DesignSystemContext)
  if (!ctx) {
    throw new Error('useDesignSystem must be used within DesignSystemProvider')
  }
  return ctx
}
