import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import type { AuthRegisterBody } from '@/types/auth'
import { ApiError } from '@/lib/server/api-error'
import { getDatabase, type UserRow } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import { hashPassword } from '@/lib/server/password'
import { getCurrentUser, rowToAuthUser, setSessionCookie, signSessionToken } from '@/lib/server/session'
import { assertValidEmail, assertValidPassword, normalizeEmail } from '@/lib/server/validation'

export async function POST(request: Request) {
  try {
    const existing = await getCurrentUser()
    if (existing) throw new ApiError(400, 'Already signed in')

    const body = (await request.json()) as AuthRegisterBody
    const email = normalizeEmail(body?.email ?? '')
    const password = body?.password ?? ''
    const name = body?.name?.trim() || null

    assertValidEmail(email)
    assertValidPassword(password)

    const db = getDatabase()
    const taken = db.prepare('SELECT id FROM users WHERE email = ?').get(email)
    if (taken) throw new ApiError(409, 'Email already registered')

    const id = randomUUID()
    const passwordHash = await hashPassword(password)
    const createdAt = new Date().toISOString()

    db.prepare(
      'INSERT INTO users (id, email, password_hash, name, created_at) VALUES (?, ?, ?, ?, ?)',
    ).run(id, email, passwordHash, name, createdAt)

    const row = db.prepare(
      'SELECT id, email, password_hash, name, created_at FROM users WHERE id = ?',
    ).get(id) as UserRow | undefined

    if (!row) throw new ApiError(500, 'Failed to create account')

    const token = await signSessionToken({ sub: id, email })
    await setSessionCookie(token)

    return NextResponse.json({ user: rowToAuthUser(row) })
  } catch (err) {
    return handleApiError(err)
  }
}
