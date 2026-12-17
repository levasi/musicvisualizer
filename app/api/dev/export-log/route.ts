import { appendFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { NextResponse } from 'next/server'

/** Export diagnostics land here, one JSON record per line (gitignored via *.log). */
const LOG_DIR = path.join(process.cwd(), 'logs')
const LOG_FILE = path.join(LOG_DIR, 'exports.log')
const MAX_BODY_BYTES = 2 * 1024 * 1024

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json(
      { error: 'Export logs are only collected in development.' },
      { status: 403 },
    )
  }

  const text = await request.text()
  if (text.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Export log is too large.' }, { status: 413 })
  }

  let record: unknown
  try {
    record = JSON.parse(text)
  } catch {
    return NextResponse.json({ error: 'Export log must be JSON.' }, { status: 400 })
  }
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return NextResponse.json({ error: 'Export log must be an object.' }, { status: 400 })
  }

  const line = JSON.stringify({ receivedAt: new Date().toISOString(), ...record })
  await mkdir(LOG_DIR, { recursive: true })
  await appendFile(LOG_FILE, `${line}\n`, 'utf8')
  return NextResponse.json({ ok: true })
}
