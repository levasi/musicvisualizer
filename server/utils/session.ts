import type { H3Event } from 'h3'
import { deleteCookie, getCookie, setCookie } from 'h3'
import { SignJWT, jwtVerify } from 'jose'
import type { AuthUser } from '~/types/auth'
import { getDatabase, type UserRow } from './database'

const COOKIE_NAME = 'mv_session'
const MAX_AGE_SEC = 60 * 60 * 24 * 30

interface SessionPayload {
  sub: string
  email: string
}

function secretKey(secret: string) {
  if (!secret || secret.length < 16) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Server misconfigured: set NUXT_AUTH_SECRET (min 16 characters)',
    })
  }
  return new TextEncoder().encode(secret)
}

export async function signSessionToken(
  secret: string,
  payload: SessionPayload,
): Promise<string> {
  return new SignJWT({ email: payload.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SEC}s`)
    .sign(secretKey(secret))
}

export async function verifySessionToken(
  secret: string,
  token: string,
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(secret))
    const sub = payload.sub
    const email = payload.email
    if (typeof sub !== 'string' || typeof email !== 'string') return null
    return { sub, email }
  } catch {
    return null
  }
}

export function setSessionCookie(event: H3Event, token: string) {
  setCookie(event, COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_SEC,
  })
}

export function clearSessionCookie(event: H3Event) {
  deleteCookie(event, COOKIE_NAME, { path: '/' })
}

export function readSessionToken(event: H3Event): string | undefined {
  return getCookie(event, COOKIE_NAME)
}

export function rowToAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.created_at,
  }
}

export async function getUserFromEvent(event: H3Event): Promise<AuthUser | null> {
  const config = useRuntimeConfig(event)
  const token = readSessionToken(event)
  if (!token) return null

  const payload = await verifySessionToken(config.authSecret, token)
  if (!payload) return null

  const row = getDatabase()
    .prepare('SELECT id, email, password_hash, name, created_at FROM users WHERE id = ?')
    .get(payload.sub) as UserRow | undefined

  if (!row || row.email.toLowerCase() !== payload.email.toLowerCase()) return null
  return rowToAuthUser(row)
}

export async function requireUser(event: H3Event): Promise<AuthUser> {
  const user = await getUserFromEvent(event)
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }
  return user
}
