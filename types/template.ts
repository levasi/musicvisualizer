import type { MusicVisualizerProject } from '~/types/project'

export const TEMPLATE_SCHEMA_VERSION = 1 as const

export type TemplateCategory =
  | 'neon'
  | 'lyrics'
  | 'particles'
  | '3d'
  | 'nature'
  | 'minimal'
  | 'retro'

export type TemplateBadge = 'popular' | 'new' | 'hot'

export type ProjectKind = 'project' | 'template'

export interface TemplatePreview {
  gradientClass?: string
  imageUrl?: string
}

/** Built-in catalog entry stored as JSON on disk. */
export interface TemplateDefinition {
  schemaVersion: typeof TEMPLATE_SCHEMA_VERSION
  id: string
  name: string
  description: string
  category: TemplateCategory
  tags: string[]
  badge?: TemplateBadge
  author?: string
  preview: TemplatePreview
  project: MusicVisualizerProject
}

export interface AccountProjectMeta {
  id: string
  name: string
  savedAt: string
  kind: ProjectKind
  sourceTemplateId: string | null
}
