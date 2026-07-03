import { randomUUID } from 'node:crypto'
import type { GoogleUserInfo } from './google-oauth'
import { getDatabase, USER_SELECT, type UserRow } from './database'
import { normalizeEmail } from './validation'

function profileFields(profile: GoogleUserInfo) {
  return {
    name: profile.name?.trim() || null,
    picture: profile.picture?.trim() || null,
  }
}

function syncProfileIfChanged(row: UserRow, profile: GoogleUserInfo): UserRow {
  const { name, picture } = profileFields(profile)
  const nameChanged = name && name !== row.name
  const pictureChanged = picture && picture !== row.picture
  if (!nameChanged && !pictureChanged) return row

  getDatabase()
    .prepare('UPDATE users SET name = COALESCE(?, name), picture = COALESCE(?, picture) WHERE id = ?')
    .run(name, picture, row.id)

  return getDatabase().prepare(`${USER_SELECT} WHERE id = ?`).get(row.id) as UserRow
}

export function findOrCreateGoogleUser(profile: GoogleUserInfo): UserRow {
  const db = getDatabase()
  const email = normalizeEmail(profile.email)
  const { name, picture } = profileFields(profile)

  const byGoogleId = db.prepare(`${USER_SELECT} WHERE google_id = ?`).get(profile.sub) as
    | UserRow
    | undefined

  if (byGoogleId) {
    return syncProfileIfChanged(byGoogleId, profile)
  }

  const byEmail = db.prepare(`${USER_SELECT} WHERE email = ?`).get(email) as UserRow | undefined

  if (byEmail) {
    db.prepare(
      'UPDATE users SET google_id = ?, name = COALESCE(?, name), picture = COALESCE(?, picture) WHERE id = ?',
    ).run(profile.sub, name, picture, byEmail.id)
    return db.prepare(`${USER_SELECT} WHERE id = ?`).get(byEmail.id) as UserRow
  }

  const id = randomUUID()
  const createdAt = new Date().toISOString()

  db.prepare(
    'INSERT INTO users (id, email, password_hash, google_id, name, picture, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(id, email, '', profile.sub, name, picture, createdAt)

  return db.prepare(`${USER_SELECT} WHERE id = ?`).get(id) as UserRow
}
