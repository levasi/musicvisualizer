'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { DesignSystemDialog } from '@/components/design-system/DesignSystemDialog/DesignSystemDialog'
import { applyDesignTokens, loadSavedDesignTokens } from '@/utils/designTokens'
import { isEditorPathname } from '@/utils/accountThemes'

interface DesignSystemContextValue {
  openDialog: () => void
}

const DesignSystemContext = createContext<DesignSystemContextValue | null>(null)

export function DesignSystemProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [dialogOpen, setDialogOpen] = useState(false)

  useEffect(() => {
    if (isEditorPathname(pathname)) return
    const saved = loadSavedDesignTokens()
    if (saved) applyDesignTokens(saved)
  }, [pathname])

  const openDialog = useCallback(() => {
    setDialogOpen(true)
  }, [])

  const value = useMemo(() => ({ openDialog }), [openDialog])

  return (
    <DesignSystemContext.Provider value={value}>
      {children}
      <DesignSystemDialog open={dialogOpen} onOpenChange={setDialogOpen} />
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
