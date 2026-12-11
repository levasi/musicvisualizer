import type { Metadata } from 'next'
import '@/styles/studio.scss'
import { EditorPageLazy } from '@/components/editor/EditorPageLazy'

export const metadata: Metadata = {
  title: 'Editor — Music Visualizer',
}

interface EditorPageProps {
  searchParams: Promise<{
    template?: string | string[]
    project?: string | string[]
    catalog?: string | string[]
    editTemplate?: string | string[]
  }>
}

function firstParam(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

export default async function EditorPage({ searchParams }: EditorPageProps) {
  const params = await searchParams
  return (
    <EditorPageLazy
      templateId={firstParam(params.template)}
      projectId={firstParam(params.project)}
      catalogId={firstParam(params.catalog)}
      editTemplate={firstParam(params.editTemplate) === '1'}
    />
  )
}
