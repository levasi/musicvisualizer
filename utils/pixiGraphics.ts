import type { Graphics } from 'pixi.js'

function graphicsIsAlive(graphics: Graphics): boolean {
  return !(graphics as { destroyed?: boolean }).destroyed
}

/** Clear Pixi graphics without throwing when context was destroyed (teardown race). */
export function safeGraphicsClear(graphics: Graphics | null | undefined): boolean {
  if (!graphics || !graphicsIsAlive(graphics)) return false
  try {
    graphics.clear()
    return graphicsIsAlive(graphics)
  } catch {
    return false
  }
}

/** Run graphics draw ops; returns false if context was destroyed mid-draw. */
export function safeGraphicsDraw(draw: () => void): boolean {
  try {
    draw()
    return true
  } catch {
    return false
  }
}
