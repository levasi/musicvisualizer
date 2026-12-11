import { cookies } from 'next/headers'
import { SignJWT, jwtVerify } from 'jose'
import type { NextResponse } from 'next/server'
import type { AuthUser } from '@/types/auth'
import { parseAccountThemeId } from '@/utils/accountThemes'
import { getAuthSecret } from './api-error'
import { getDatabase, USER_SELECT, type UserRow } from './database'

export const SESSION_COOKIE_NAME = 'mv_session'
const COOKIE_NAME = SESSION_COOKIE_NAME
const MAX_AGE_SEC = 60 * 60 * 24 * 30

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: MAX_AGE_SEC,
}

interface SessionPayload {
  sub: string
  email: string
  /**
   * Profile copy for when the user row is missing: on Vercel each serverless instance has its
   * own ephemeral SQLite, so a request can land where this user was never written.
   */
  name?: string | null
  picture?: string | null
}

function secretKey(secret: string) {
  return new TextEncoder().encode(secret)
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name ?? null,
    picture: payload.picture ?? null,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SEC}s`)
    .sign(secretKey(getAuthSecret()))
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(getAuthSecret()))
    const sub = payload.sub
    const email = payload.email
    if (typeof sub !== 'string' || typeof email !== 'string') return null
    return {
      sub,
      email,
      name: typeof payload.name === 'string' ? payload.name : null,
      picture: typeof payload.picture === 'string' ? payload.picture : null,
    }
  } catch {
    return null
  }
}

export function applySessionCookie(response: NextResponse, token: string) {
  response.cookies.set(COOKIE_NAME, token, SESSION_COOKIE_OPTIONS)
}

export async function clearSessionCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE_NAME)
}

export function rowToAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    picture: row.picture,
    createdAt: row.created_at,
    theme: parseAccountThemeId(row.theme),
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(COOKIE_NAME)?.value
  if (!token) return null

  const payload = await verifySessionToken(token)
  if (!payload) return null

  const row = getDatabase()
    .prepare(`${USER_SELECT} WHERE id = ?`)
    .get(payload.sub) as UserRow | undefined

  if (!row) {
    // Ephemeral SQLite on serverless may not have the user on this instance yet.
    return {
      id: payload.sub,
      email: payload.email,
      name: payload.name ?? null,
      picture: payload.picture ?? null,
      createdAt: new Date().toISOString(),
      theme: null,
    }
  }

  if (row.email.toLowerCase() !== payload.email.toLowerCase()) return null
  return rowToAuthUser(row)
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser()
  if (!user) {
    throw new (await import('./api-error')).ApiError(401, 'Unauthorized')
  }
  return user
}
