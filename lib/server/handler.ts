import { NextResponse } from 'next/server'
import { ApiError } from '@/lib/server/api-error'

export function handleApiError(err: unknown) {
  if (err instanceof ApiError) {
    return NextResponse.json({ statusMessage: err.message }, { status: err.statusCode })
  }
  console.error(err)
  return NextResponse.json({ statusMessage: 'Internal server error' }, { status: 500 })
}
