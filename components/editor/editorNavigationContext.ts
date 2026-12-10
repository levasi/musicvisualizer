import { createContext } from 'react'

/** Editor-level navigation exposed to nested panels (e.g. layer param triggers). */
export const EditorNavigationContext = createContext<{
  openAudioTab: () => void
  openBandsTab: () => void
} | null>(null)
