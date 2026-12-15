import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TEMPLATE_ID,
  createProjectFromTemplate,
  resolveDefaultEditorTemplateId,
} from '@/features/templates/templates'

describe('resolveDefaultEditorTemplateId', () => {
  it('defaults to White Snow', () => {
    expect(resolveDefaultEditorTemplateId()).toBe(DEFAULT_TEMPLATE_ID)
    expect(resolveDefaultEditorTemplateId(null)).toBe('white-snow')
    expect(resolveDefaultEditorTemplateId('not-a-template')).toBe('white-snow')
  })

  it('keeps a valid template id', () => {
    expect(resolveDefaultEditorTemplateId('white-snow')).toBe('white-snow')
  })
})

describe('createProjectFromTemplate', () => {
  it('forks White Snow with layers', () => {
    const project = createProjectFromTemplate('white-snow')
    expect(project.name).toBe('White Snow')
    expect(project.settings.layers.length).toBeGreaterThan(0)
  })
})
