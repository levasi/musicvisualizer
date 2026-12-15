import { describe, expect, it } from 'vitest'
import { createEmptyProject, isBlankStudioProject } from '@/features/project/defaultProject'
import { createProjectFromTemplate } from '@/features/templates/templates'

describe('isBlankStudioProject', () => {
  it('treats a new empty project as blank', () => {
    expect(isBlankStudioProject(createEmptyProject())).toBe(true)
  })

  it('treats White Snow as a real starter project', () => {
    expect(isBlankStudioProject(createProjectFromTemplate('white-snow'))).toBe(false)
  })
})
