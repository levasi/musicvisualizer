import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { getDatabase } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import { parseProjectPayload, rowToMeta, serializeProject } from '@/lib/server/projects'
import { requireUser } from '@/lib/server/session'

export async function GET() {
  try {
    const user = await requireUser()
    const rows = getDatabase()
      .prepare(`SELECT id, name, saved_at FROM projects WHERE user_id = ? ORDER BY saved_at DESC`)
      .all(user.id) as { id: string; name: string; saved_at: string }[]

    return NextResponse.json({ projects: rows.map(rowToMeta) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser()
    const body = await request.json()
    const project = parseProjectPayload(body?.project)
    const data = serializeProject(project)
    const id = randomUUID()

    getDatabase()
      .prepare(`INSERT INTO projects (id, user_id, name, saved_at, data) VALUES (?, ?, ?, ?, ?)`)
      .run(id, user.id, project.name, project.savedAt, data)

    return NextResponse.json({
      project: rowToMeta({ id, name: project.name, saved_at: project.savedAt }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
