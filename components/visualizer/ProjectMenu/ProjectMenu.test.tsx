// @vitest-environment jsdom
import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ProjectMenu, type ProjectMenuProps } from './ProjectMenu'

function renderMenu(overrides: Partial<ProjectMenuProps> = {}) {
  const handlers = {
    onRenameProject: vi.fn(),
    onSetDraftName: vi.fn(),
    onCreateNew: vi.fn(),
  }

  function Harness() {
    const [open, setOpen] = useState(true)
    return (
      <ProjectMenu
        open={open}
        projects={[{ id: 'p1', name: 'White Snow', savedAt: '2026-12-12T10:00:00.000Z' }]}
        projectsLoading={false}
        busy={false}
        currentProjectId="p1"
        projectName="White Snow"
        isDirty={false}
        saveAsMode={false}
        isLoggedIn
        authLoaded
        onOpenChange={setOpen}
        onToggle={() => setOpen((o) => !o)}
        onSaveAs={vi.fn()}
        onOpenProject={vi.fn()}
        onDelete={vi.fn()}
        onLogin={vi.fn()}
        {...handlers}
        {...overrides}
      />
    )
  }

  render(<Harness />)
  return handlers
}

/** Full pointer sequence on one element, as a real click produces. */
function press(el: HTMLElement) {
  fireEvent.mouseDown(el)
  fireEvent.mouseUp(el)
  fireEvent.click(el)
}

describe('ProjectMenu rename', () => {
  it('applies the rename on click and keeps the menu open', () => {
    const { onRenameProject, onCreateNew } = renderMenu()

    press(screen.getByTitle('Rename'))
    fireEvent.change(screen.getByPlaceholderText('Project name'), { target: { value: 'Blizzard' } })
    press(screen.getByTitle('Apply name'))

    expect(onRenameProject).toHaveBeenCalledWith({ id: 'p1', name: 'Blizzard' })
    expect(onCreateNew).not.toHaveBeenCalled()
    expect(screen.getByRole('menu')).toBeInTheDocument()
  })

  it('does not commit on mouse-down alone, so the row cannot change under the pointer mid-click', () => {
    const { onRenameProject } = renderMenu()

    press(screen.getByTitle('Rename'))
    fireEvent.mouseDown(screen.getByTitle('Apply name'))

    expect(onRenameProject).not.toHaveBeenCalled()
    expect(screen.getByPlaceholderText('Project name')).toBeInTheDocument()
  })

  it('cancels on click and keeps the menu open', () => {
    const { onRenameProject } = renderMenu()

    press(screen.getByTitle('Rename'))
    press(screen.getByTitle('Cancel'))

    expect(onRenameProject).not.toHaveBeenCalled()
    expect(screen.queryByPlaceholderText('Project name')).not.toBeInTheDocument()
    expect(screen.getByRole('menu')).toBeInTheDocument()
  })

  it('keeps showing saved projects while the list refreshes', () => {
    renderMenu({ projectsLoading: true })

    expect(screen.getByRole('button', { name: /White Snow/ })).toBeInTheDocument()
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
  })

  it('shows Loading… only before the first list arrives', () => {
    renderMenu({ projectsLoading: true, projects: [] })

    expect(screen.getByText('Loading…')).toBeInTheDocument()
  })

  it('stays open when a dialog opened over it (e.g. delete confirm) is clicked', () => {
    renderMenu()
    render(
      <AlertDialog open>
        <AlertDialogContent>
          <AlertDialogTitle>Delete project</AlertDialogTitle>
          <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
          <AlertDialogAction>Delete</AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>,
    )

    fireEvent.mouseDown(screen.getByRole('button', { name: 'Delete' }))
    fireEvent.mouseDown(document.body)

    // The modal hides the rest of the page from assistive tech, hence `hidden: true`.
    expect(screen.getByRole('menu', { hidden: true })).toBeInTheDocument()
  })

  it('still closes on a click outside when no dialog is open', () => {
    renderMenu()

    fireEvent.mouseDown(document.body)

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})
