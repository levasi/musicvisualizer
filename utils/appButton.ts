/**
 * Stable button class names for grep-friendly DOM ↔ source mapping.
 * Search `app-btn--editor-save` or `app-btn--` to list all app buttons.
 */
export function appBtn(id: string): string {
  return `app-btn app-btn--${id}`
}
