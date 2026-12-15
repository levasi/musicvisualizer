import { describe, expect, it } from 'vitest'
import type { TemplateDefinition } from '~/types/template'
import { definitionToTemplateJson } from '~/features/templates/validateTemplate'

function serialize(project: Record<string, unknown>) {
  return JSON.parse(
    definitionToTemplateJson({ id: 't', name: 'T', project } as unknown as TemplateDefinition),
  ).project
}

describe('definitionToTemplateJson', () => {
  it('rounds decimals to 4 places', () => {
    expect(serialize({ offsetY: -0.08568836059070414, scale: 1.296496435244845 })).toEqual({
      offsetY: -0.0857,
      scale: 1.2965,
    })
  })

  it('rounds nested and array values', () => {
    expect(serialize({ layers: [{ stops: [0.123456, 0.58] }] })).toEqual({
      layers: [{ stops: [0.1235, 0.58] }],
    })
  })

  it('leaves integers, strings and booleans alone, and drops -0', () => {
    expect(
      serialize({ fftSize: 2048, color: '#ff2d95', visible: true, offsetX: -0.00001 }),
    ).toEqual({ fftSize: 2048, color: '#ff2d95', visible: true, offsetX: 0 })
    expect(
      definitionToTemplateJson({ project: { offsetX: -0.00001 } } as unknown as TemplateDefinition),
    ).not.toContain('-0')
  })
})
