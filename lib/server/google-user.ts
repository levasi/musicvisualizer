import { randomUUID } from 'node:crypto'
import type { GoogleUserInfo } from './google-oauth'
import { getDatabase, type UserRow } from './database'
import { normalizeEmail } from './validation'

const USER_SELECT =
  'SELECT id, email, password_hash, google_id, name, created_at FROM users'

export function findOrCreateGoogleUser(profile: GoogleUserInfo): UserRow {
  const db = getDatabase()
  const email = normalizeEmail(profile.email)
  const name = profile.name?.trim() || null

  const byGoogleId = db.prepare(`${USER_SELECT} WHERE google_id = ?`).get(profile.sub) as
    | UserRow
    | undefined

  if (byGoogleId) {
    if (name && name !== byGoogleId.name) {
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, byGoogleId.id)
      return { ...byGoogleId, name }
    }
    return byGoogleId
  }

  const byEmail = db.prepare(`${USER_SELECT} WHERE email = ?`).get(email) as UserRow | undefined

  if (byEmail) {
    db.prepare('UPDATE users SET google_id = ?, name = COALESCE(?, name) WHERE id = ?').run(
      profile.sub,
      name,
      byEmail.id,
    )
    const linked = db.prepare(`${USER_SELECT} WHERE id = ?`).get(byEmail.id) as UserRow
    return linked
  }

  const id = randomUUID()
  const createdAt = new Date().toISOString()

  db.prepare(
    'INSERT INTO users (id, email, password_hash, google_id, name, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, email, '', profile.sub, name, createdAt)

  return db.prepare(`${USER_SELECT} WHERE id = ?`).get(id) as UserRow
}
