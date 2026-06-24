import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import type { AuthLoginBody } from '@/types/auth'
import { ApiError } from '@/lib/server/api-error'
import { getDatabase, type UserRow } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import { verifyPassword } from '@/lib/server/password'
import { rowToAuthUser, setSessionCookie, signSessionToken } from '@/lib/server/session'
import { assertValidEmail, normalizeEmail } from '@/lib/server/validation'

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AuthLoginBody
    const email = normalizeEmail(body?.email ?? '')
    const password = body?.password ?? ''

    assertValidEmail(email)
    if (!password) throw new ApiError(400, 'Password is required')

    const row = getDatabase()
      .prepare('SELECT id, email, password_hash, name, created_at FROM users WHERE email = ?')
      .get(email) as UserRow | undefined

    if (!row || !(await verifyPassword(password, row.password_hash))) {
      throw new ApiError(401, 'Invalid email or password')
    }

    const token = await signSessionToken({ sub: row.id, email: row.email })
    await setSessionCookie(token)

    return NextResponse.json({ user: rowToAuthUser(row) })
  } catch (err) {
    return handleApiError(err)
  }
}
