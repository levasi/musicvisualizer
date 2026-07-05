import { DESIGN_SYSTEM_ADMIN_EMAIL } from '@/utils/designTokens'

/** Client-side admin check — mirrors server allowlist for UI gating. */
export function isAppAdmin(email: string | null | undefined): boolean {
  return email?.toLowerCase() === DESIGN_SYSTEM_ADMIN_EMAIL.toLowerCase()
}
