export interface MusicalNotesBackgroundHandle {
  setPointer: (x: number, y: number) => void
  clearPointer: () => void
  triggerBurst: (x: number, y: number) => void
}
