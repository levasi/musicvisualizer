import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'
import { isUniqueViolation } from '@/lib/server/migrations'

export function handleApiError(err: unknown) {
  if (err instanceof ApiError) {
    return NextResponse.json({ statusMessage: err.message }, { status: err.statusCode })
  }
  if (isUniqueViolation(err)) {
    // A concurrent save took the same name (or id) after our own check passed.
    return NextResponse.json(
      { statusMessage: 'That name is already taken. Choose a different name.' },
      { status: 409 },
    )
  }
  console.error(err)
  return NextResponse.json({ statusMessage: 'Internal server error' }, { status: 500 })
}
