import { ApiError } from './api-error'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function assertValidEmail(email: string) {
  if (!EMAIL_RE.test(email)) {
    throw new ApiError(400, 'Invalid email address')
  }
}
