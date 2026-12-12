import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import '@/styles/studio.scss'
// The editor mounts through next/dynamic (ssr: false), so CSS modules inside it ship in a
// runtime-injected chunk that dev HMR can drop, leaving e.g. the rail unstyled (horizontal).
// Importing the modules here puts the same hashed classes in the route's static stylesheet.
import '@/components/editor/EditorRail/EditorRail.module.scss'
import '@/components/editor/tour/EditorTour/EditorTour.module.scss'
import '@/components/visualizer/AddLayerDialog/AddLayerDialog.module.scss'
import '@/components/visualizer/LayerTypeCard/LayerTypeCard.module.scss'
import '@/components/visualizer/PresetPickerDialog/PresetPickerDialog.module.scss'
import '@/components/editor/EditorBandsPanel/EditorBandsPanel.module.scss'
import '@/components/visualizer/AudioFrequencyGraph/AudioFrequencyGraph.module.scss'
import '@/components/visualizer/FrequencyBandSettings/FrequencyBandSettings.module.scss'
import '@/components/editor/EditorExportDialog/EditorExportDialog.module.scss'
import '@/components/editor/EditorExportPanel/EditorExportPanel.module.scss'
import '@/components/editor/ExportProgressDialog/ExportProgressDialog.module.scss'
import { EditorPageLazy } from '@/components/editor/EditorPageLazy'
import { getCurrentUser } from '@/lib/server/session'
import { resolveProjectIdForUser } from '@/lib/server/projects'

export const metadata: Metadata = {
  title: 'Editor — Music Visualizer',
}

interface EditorPageProps {
  /** /editor/<name slug> opens a saved project; plain /editor has no segment. */
  params: Promise<{ slug?: string[] }>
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

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/** Full project id for /editor/<name slug>, or null when there's no slug or no match. */
async function projectIdFromSlug(
  slug: string[] | undefined,
  editTemplate: boolean,
): Promise<string | null> {
  if (!slug?.length) return null
  if (slug.length > 1) notFound()
  const user = await getCurrentUser()
  if (!user) return null
  return resolveProjectIdForUser(user.id, decodeSegment(slug[0]), editTemplate ? 'template' : 'project')
}

export default async function EditorPage({ params, searchParams }: EditorPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams])
  const editTemplate = firstParam(query.editTemplate) === '1'
  // No match (signed out, renamed or deleted): pass the slug on so the editor says it could not
  // open the project, rather than silently showing something else.
  const projectId =
    (await projectIdFromSlug(slug, editTemplate)) ??
    firstParam(query.project) ??
    (slug?.[0] ? decodeSegment(slug[0]) : null)
  return (
    <EditorPageLazy
      templateId={firstParam(query.template)}
      projectId={projectId}
      catalogId={firstParam(query.catalog)}
      editTemplate={editTemplate}
    />
  )
}
