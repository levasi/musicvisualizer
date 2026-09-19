import type { EditorSidebarTab } from '@/components/editor/EditorSidebar'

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
    title: 'Welcome to the studio',
    body: 'Layers, canvas, audio, and download live here. Take a 30-second tour, or skip anytime.',
    selector: null,
    placement: 'center',
    sidebarTab: 'layers',
  },
  {
    id: 'layers',
    title: 'Layers',
    body: 'Stack images, video, text, shaders, and 3D. Click + to add one.',
    selector: '[data-tour="layers-panel"]',
    placement: 'right',
    sidebarTab: 'layers',
  },
  {
    id: 'canvas',
    title: 'Preview',
    body: 'This is the video. Use the left rail for aspect ratio and fullscreen; the right rail for snap, thirds, and the spectrum.',
    selector: '[data-tour="canvas"]',
    placement: 'left',
    sidebarTab: 'layers',
  },
  {
    id: 'audio',
    title: 'Audio',
    body: 'A demo track is already loaded. Upload your own song here, or pick another demo.',
    selector: '[data-tour="audio-panel"]',
    placement: 'right',
    sidebarTab: 'audio',
  },
  {
    id: 'playback',
    title: 'Playback',
    body: 'Play, scrub, and loop. The spectrum under the player is what layers can react to.',
    selector: '[data-tour="playback"]',
    placement: 'top',
    sidebarTab: 'audio',
  },
  {
    id: 'export',
    title: 'Download',
    body: 'Open Download in the header to pick a platform preset and render the video.',
    selector: '[data-tour="export-header"]',
    placement: 'bottom',
    sidebarTab: 'layers',
  },
  {
    id: 'save',
    title: 'Save',
    body: 'Open projects from the menu. Sign in to save. You can replay this tour from Help.',
    selector: '[data-tour="project-save"]',
    placement: 'bottom',
    sidebarTab: 'layers',
  },
]
