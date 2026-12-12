'use client'

import dynamic from 'next/dynamic'
import { useDuplicateProjectNameDialog } from '@/lib/providers/duplicate-project-name-provider'

// Mounted in the root layout: load the dialog (and its CSS) only when a duplicate name is
// detected, so it stays out of every route's initial bundle.
const DuplicateProjectNameDialog = dynamic(
  () => import('./DuplicateProjectNameDialog').then((m) => m.DuplicateProjectNameDialog),
  { ssr: false },
)

export function LazyDuplicateProjectNameDialog() {
  const { isOpen } = useDuplicateProjectNameDialog()
  return isOpen ? <DuplicateProjectNameDialog /> : null
}
