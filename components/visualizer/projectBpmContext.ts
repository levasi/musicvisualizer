import { createContext } from 'react'

/** Project BPM (Audio tab) shared with layer BPM triggers; 0 = auto-detect. */
export const ProjectBpmContext = createContext<{
  value: number
  onChange: (value: number) => void
} | null>(null)
