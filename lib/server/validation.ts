import { ApiError } from './api-error'
import {
  ACCOUNT_THEME_IDS,
  type AccountThemeId,
  parseAccountThemeId,
} from '@/utils/accountThemes'

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function parseAccountThemeIdFromBody(value: unknown): AccountThemeId {
  const theme = parseAccountThemeId(value)
  if (!theme) {
    throw new ApiError(400, `Invalid theme. Use one of: ${ACCOUNT_THEME_IDS.join(', ')}`)
  }
  return theme
}
