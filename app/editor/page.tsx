import type { Metadata } from 'next'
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
