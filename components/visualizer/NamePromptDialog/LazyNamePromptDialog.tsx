'use client'

import dynamic from 'next/dynamic'
import { useNamePromptDialog } from '@/lib/providers/name-prompt-provider'

// Mounted in the root layout: load the dialog (and its CSS) only when a prompt is requested,
// so it stays out of every route's initial bundle.
const NamePromptDialog = dynamic(
  () => import('./NamePromptDialog').then((m) => m.NamePromptDialog),
  { ssr: false },
)

export function LazyNamePromptDialog() {
  const { isOpen } = useNamePromptDialog()
  return isOpen ? <NamePromptDialog /> : null
}
