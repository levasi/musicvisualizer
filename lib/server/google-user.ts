import { randomUUID } from 'node:crypto'
import type { GoogleUserInfo } from './google-oauth'
import { execute, queryOne, USER_SELECT, type UserRow } from './database'
import { normalizeEmail } from './validation'

function profileFields(profile: GoogleUserInfo) {
  return {
    name: profile.name?.trim() || null,
    picture: profile.picture?.trim() || null,
  }
}

async function loadUser(id: string): Promise<UserRow> {
  const row = await queryOne<UserRow>(`${USER_SELECT} WHERE id = $1`, [id])
  if (!row) throw new Error(`User ${id} disappeared while signing in`)
  return row
}

async function syncProfileIfChanged(row: UserRow, profile: GoogleUserInfo): Promise<UserRow> {
  const { name, picture } = profileFields(profile)
  const nameChanged = name && name !== row.name
  const pictureChanged = picture && picture !== row.picture
  if (!nameChanged && !pictureChanged) return row

  await execute(
    'UPDATE users SET name = COALESCE($1, name), picture = COALESCE($2, picture) WHERE id = $3',
    [name, picture, row.id],
  )
  return loadUser(row.id)
}

export async function findOrCreateGoogleUser(profile: GoogleUserInfo): Promise<UserRow> {
  const email = normalizeEmail(profile.email)
  const { name, picture } = profileFields(profile)

  const byGoogleId = await queryOne<UserRow>(`${USER_SELECT} WHERE google_id = $1`, [profile.sub])
  if (byGoogleId) {
    return syncProfileIfChanged(byGoogleId, profile)
  }

  const byEmail = await queryOne<UserRow>(`${USER_SELECT} WHERE lower(email) = lower($1)`, [email])
  if (byEmail) {
    await execute(
      'UPDATE users SET google_id = $1, name = COALESCE($2, name), picture = COALESCE($3, picture) WHERE id = $4',
      [profile.sub, name, picture, byEmail.id],
    )
    return loadUser(byEmail.id)
  }

  const id = randomUUID()
  const createdAt = new Date().toISOString()

  await execute(
    'INSERT INTO users (id, email, password_hash, google_id, name, picture, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [id, email, '', profile.sub, name, picture, createdAt],
  )
  return loadUser(id)
}
