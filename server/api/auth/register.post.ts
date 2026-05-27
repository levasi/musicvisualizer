import { randomUUID } from 'node:crypto'
import type { AuthRegisterBody } from '~/types/auth'
import { getDatabase, type UserRow } from '../../utils/database'
import { hashPassword } from '../../utils/password'
import { getUserFromEvent, rowToAuthUser, setSessionCookie, signSessionToken } from '../../utils/session'
import { assertValidEmail, assertValidPassword, normalizeEmail } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const existing = await getUserFromEvent(event)
  if (existing) {
    throw createError({ statusCode: 400, statusMessage: 'Already signed in' })
  }

  const body = await readBody<AuthRegisterBody>(event)
  const email = normalizeEmail(body?.email ?? '')
  const password = body?.password ?? ''
  const name = body?.name?.trim() || null

  assertValidEmail(email)
  assertValidPassword(password)

  const db = getDatabase()
  const taken = db.prepare('SELECT id FROM users WHERE email = ?').get(email)
  if (taken) {
    throw createError({ statusCode: 409, statusMessage: 'Email already registered' })
  }

  const id = randomUUID()
  const passwordHash = await hashPassword(password)
  const createdAt = new Date().toISOString()

  db.prepare(
    'INSERT INTO users (id, email, password_hash, name, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(id, email, passwordHash, name, createdAt)

  const row = db.prepare(
    'SELECT id, email, password_hash, name, created_at FROM users WHERE id = ?',
  ).get(id) as UserRow | undefined

  if (!row) {
    throw createError({ statusCode: 500, statusMessage: 'Failed to create account' })
  }

  const config = useRuntimeConfig(event)
  const token = await signSessionToken(config.authSecret, { sub: id, email })
  setSessionCookie(event, token)

  return { user: rowToAuthUser(row) }
})
