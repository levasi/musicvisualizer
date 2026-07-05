import { DESIGN_SYSTEM_ADMIN_EMAIL } from '@/utils/designTokens'

export function isAppAdmin(email: string | null | undefined): boolean {
  if (!email) return false
  const normalized = email.toLowerCase()
  if (normalized === DESIGN_SYSTEM_ADMIN_EMAIL.toLowerCase()) return true

  const extra =
    process.env.ADMIN_EMAILS?.split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean) ?? []

  return extra.includes(normalized)
}
