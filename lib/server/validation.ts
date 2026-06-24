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

export function assertValidPassword(password: string) {
  if (password.length < 8) {
    throw new ApiError(400, 'Password must be at least 8 characters')
  }
}
