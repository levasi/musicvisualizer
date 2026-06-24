export class ApiError extends Error {
  statusCode: number

  constructor(statusCode: number, message: string) {
    super(message)
    this.statusCode = statusCode
    this.name = 'ApiError'
  }
}

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET || process.env.NUXT_AUTH_SECRET || 'dev-only-change-me-in-production'
  if (!secret || secret.length < 16) {
    throw new ApiError(500, 'Server misconfigured: set AUTH_SECRET (min 16 characters)')
  }
  return secret
}
