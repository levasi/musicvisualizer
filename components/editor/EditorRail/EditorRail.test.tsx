// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { EditorRail } from './EditorRail'

describe('EditorRail', () => {
  it('renders a navigation landmark by default', () => {
    render(
      <EditorRail side="start" aria-label="Editor sections">
        <button type="button">Layers</button>
      </EditorRail>,
    )

    const rail = screen.getByRole('navigation', { name: 'Editor sections' })
    expect(rail).toContainElement(screen.getByRole('button', { name: 'Layers' }))
  })

  it('renders a complementary landmark when used as an aside', () => {
    render(
      <EditorRail as="aside" side="end" desktopOnly aria-label="Canvas settings">
        <button type="button">Fullscreen</button>
      </EditorRail>,
    )

    expect(screen.getByRole('complementary', { name: 'Canvas settings' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('keeps a caller className alongside its own styling', () => {
    render(
      <EditorRail side="end" className="editor-canvas-settings-rail" aria-label="Canvas settings">
        <span>tools</span>
      </EditorRail>,
    )

    const rail = screen.getByRole('navigation', { name: 'Canvas settings' })
    expect(rail).toHaveClass('editor-canvas-settings-rail')
    expect(rail.classList.length).toBeGreaterThan(1)
  })

  it('forwards other attributes and handlers to the rail element', () => {
    const onClick = vi.fn()
    render(
      <EditorRail side="start" divider={false} aria-label="Editor sections" data-tour="rail" onClick={onClick}>
        <button type="button">Audio</button>
      </EditorRail>,
    )

    expect(screen.getByRole('navigation', { name: 'Editor sections' })).toHaveAttribute('data-tour', 'rail')
    fireEvent.click(screen.getByRole('button', { name: 'Audio' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
