import type { ComponentType } from 'react'
import { GettingStartedArticle, OverviewArticle } from '@/components/docs/articles/getting-started'
import { EditorArticle, LayersArticle } from '@/components/docs/articles/studio'
import { AudioArticle, ExportArticle, ProjectsArticle } from '@/components/docs/articles/audio-export'
import {
  AdminArticle,
  ApiArticle,
  ArchitectureArticle,
  EmbedArticle,
  EngineArticle,
} from '@/components/docs/articles/reference'

export const DOCS_ARTICLES: Record<string, ComponentType> = {
  '': OverviewArticle,
  'getting-started': GettingStartedArticle,
  editor: EditorArticle,
  layers: LayersArticle,
  audio: AudioArticle,
  export: ExportArticle,
  projects: ProjectsArticle,
  embed: EmbedArticle,
  engine: EngineArticle,
  api: ApiArticle,
  admin: AdminArticle,
  architecture: ArchitectureArticle,
}
