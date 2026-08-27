import type { AccountThemeId } from '@/utils/accountThemes'

export interface AuthUser {
  id: string
  email: string
  name: string | null
  picture: string | null
  createdAt: string
  theme: AccountThemeId | null
  isAdmin?: boolean
}
