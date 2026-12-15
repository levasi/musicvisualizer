import type { ProjectKind } from '~/types/template'

export interface StoredProjectMeta {
  id: string
  name: string
  savedAt: string
  kind?: ProjectKind
  sourceTemplateId?: string | null
}
