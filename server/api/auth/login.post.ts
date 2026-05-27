import type { AuthLoginBody } from '~/types/auth'
import { getDatabase, type UserRow } from '../../utils/database'
import { verifyPassword } from '../../utils/password'
import { rowToAuthUser, setSessionCookie, signSessionToken } from '../../utils/session'
import { assertValidEmail, normalizeEmail } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const body = await readBody<AuthLoginBody>(event)
  const email = normalizeEmail(body?.email ?? '')
  const password = body?.password ?? ''

  assertValidEmail(email)

  if (!password) {
    throw createError({ statusCode: 400, statusMessage: 'Password is required' })
  }

  const row = getDatabase()
    .prepare('SELECT id, email, password_hash, name, created_at FROM users WHERE email = ?')
    .get(email) as UserRow | undefined

  if (!row || !(await verifyPassword(password, row.password_hash))) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid email or password' })
  }

  const config = useRuntimeConfig(event)
  const token = await signSessionToken(config.authSecret, { sub: row.id, email: row.email })
  setSessionCookie(event, token)

  return { user: rowToAuthUser(row) }
})
