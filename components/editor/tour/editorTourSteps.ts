import type { EditorSidebarTab } from '@/components/editor/EditorSidebar'
import { copy } from '@/content/copy'

export type EditorTourPlacement = 'center' | 'right' | 'left' | 'top' | 'bottom'

export interface EditorTourStep {
  id: string
  title: string
  body: string
  selector: string | null
  placement: EditorTourPlacement
  sidebarTab: EditorSidebarTab
}

export const EDITOR_TOUR_STEPS: EditorTourStep[] = [
  {
    id: 'welcome',
    title: copy.tour.welcome.title,
    body: copy.tour.welcome.body,
    selector: null,
    placement: 'center',
    sidebarTab: 'layers',
  },
  {
    id: 'layers',
    title: copy.tour.layers.title,
    body: copy.tour.layers.body,
    selector: '[data-tour="layers-panel"]',
    placement: 'right',
    sidebarTab: 'layers',
  },
  {
    id: 'canvas',
    title: copy.tour.canvas.title,
    body: copy.tour.canvas.body,
    selector: '[data-tour="canvas"]',
    placement: 'left',
    sidebarTab: 'layers',
  },
  {
    id: 'audio',
    title: copy.tour.audio.title,
    body: copy.tour.audio.body,
    selector: '[data-tour="audio-panel"]',
    placement: 'right',
    sidebarTab: 'audio',
  },
  {
    id: 'playback',
    title: copy.tour.playback.title,
    body: copy.tour.playback.body,
    selector: '[data-tour="playback"]',
    placement: 'top',
    sidebarTab: 'audio',
  },
  {
    id: 'export',
    title: copy.tour.export.title,
    body: copy.tour.export.body,
    selector: '[data-tour="export-header"]',
    placement: 'bottom',
    sidebarTab: 'layers',
  },
  {
    id: 'save',
    title: copy.tour.save.title,
    body: copy.tour.save.body,
    selector: '[data-tour="project-save"]',
    placement: 'bottom',
    sidebarTab: 'layers',
  },
]
