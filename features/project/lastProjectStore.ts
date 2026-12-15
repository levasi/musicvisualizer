/** The signed-in user's last opened project, restored when the editor opens without a target. */
const LAST_PROJECT_KEY = 'mv-last-project-id'

function storageKey(userId: string) {
  return `${LAST_PROJECT_KEY}:${userId}`
}

export function readLastProjectId(userId: string): string | null {
  return localStorage.getItem(storageKey(userId))
}

export function rememberLastProject(userId: string, projectId: string) {
  localStorage.setItem(storageKey(userId), projectId)
}

/** Forget the last project; with `onlyIfId`, only when it is that project. */
export function forgetLastProject(userId: string, onlyIfId?: string) {
  const key = storageKey(userId)
  if (onlyIfId !== undefined && localStorage.getItem(key) !== onlyIfId) return
  localStorage.removeItem(key)
}
