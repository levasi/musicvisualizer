import { get, put } from '@vercel/blob'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { ApiError } from '@/lib/server/api-error'
import { normalizeHeroSettings, type HeroSettings } from '@/components/home/heroSettings'

/**
 * The published hero config lives in Vercel Blob in production: the SQLite file on Vercel sits
 * in per-instance /tmp and would lose it. Locally (no Blob token) it is a file under data/.
 */
const BLOB_PATHNAME = 'site-settings/hero-settings.json'
const LOCAL_FILE = join(process.cwd(), 'data', 'hero-settings.json')

function blobToken() {
  return process.env.BLOB_READ_WRITE_TOKEN || null
}

/** The saved config, or null if the admin has never saved one (use code defaults). */
export async function readHeroSettings(): Promise<HeroSettings | null> {
  const token = blobToken()

  if (token) {
    // useCache: false reads from origin, so a fresh save is visible straight away.
    const result = await get(BLOB_PATHNAME, { access: 'public', useCache: false, token })
    if (!result || result.statusCode !== 200) return null
    const text = await new Response(result.stream).text()
    return normalizeHeroSettings(JSON.parse(text))
  }

  try {
    return normalizeHeroSettings(JSON.parse(await readFile(LOCAL_FILE, 'utf8')))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export async function writeHeroSettings(settings: HeroSettings): Promise<void> {
  const body = JSON.stringify(settings, null, 2)
  const token = blobToken()

  if (token) {
    await put(BLOB_PATHNAME, body, {
      access: 'public',
      token,
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60,
    })
    return
  }

  if (process.env.VERCEL === '1') {
    throw new ApiError(
      500,
      'Hero settings need Vercel Blob in production: set BLOB_READ_WRITE_TOKEN for this project.',
    )
  }

  await mkdir(dirname(LOCAL_FILE), { recursive: true })
  await writeFile(LOCAL_FILE, body, 'utf8')
}
