import { ApiError } from './api-error'
import {
  ACCOUNT_THEME_IDS,
  type AccountThemeId,
  parseAccountThemeId,
} from '@/utils/accountThemes'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function assertValidEmail(email: string) {
  if (!EMAIL_RE.test(email)) {
    throw new ApiError(400, 'Invalid email address')
  }
}

export function parseAccountThemeIdFromBody(value: unknown): AccountThemeId {
  const theme = parseAccountThemeId(value)
  if (!theme) {
    throw new ApiError(400, `Invalid theme. Use one of: ${ACCOUNT_THEME_IDS.join(', ')}`)
  }
  return theme
}
