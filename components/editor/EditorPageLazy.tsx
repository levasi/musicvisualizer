'use client'

import dynamic from 'next/dynamic'
import { EditorProjectLoader } from '@/components/editor/EditorProjectLoader'
import type { EditorPageClientProps } from '@/components/editor/EditorPageClient'

const EditorPageClient = dynamic(
  () =>
    import('@/components/editor/EditorPageClient').then((m) => m.EditorPageClient),
  {
    ssr: false,
    loading: () => <EditorProjectLoader />,
  },
)

export function EditorPageLazy(props: EditorPageClientProps) {
  return <EditorPageClient {...props} />
}
