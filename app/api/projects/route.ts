import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { execute, queryOne, queryRows } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import { optimizeProjectImages } from '@/lib/server/optimizeImages'
import {
  parseProjectPayload,
  parseSaveOptions,
  rowToMeta,
  serializeProject,
  assertUniqueProjectName,
  type ProjectListRow,
} from '@/lib/server/projects'
import { requireUser } from '@/lib/server/session'

export async function GET(request: Request) {
  try {
    const user = await requireUser()
    const kind = new URL(request.url).searchParams.get('kind')
    const whereKind = kind === 'template' ? `AND kind = 'template'` : `AND kind = 'project'`

    const rows = await queryRows<ProjectListRow>(
      `SELECT id, name, saved_at, kind, source_template_id
       FROM projects
       WHERE user_id = $1 ${whereKind}
       ORDER BY saved_at DESC`,
      [user.id],
    )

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
    const { kind, sourceTemplateId } = parseSaveOptions(body)
    const data = serializeProject(await optimizeProjectImages(project))
    const id = randomUUID()

    await assertUniqueProjectName(user.id, project.name, kind)

    await execute(
      `INSERT INTO projects (id, user_id, name, saved_at, data, kind, source_template_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, user.id, project.name, project.savedAt, data, kind, sourceTemplateId],
    )

    const row = await queryOne<ProjectListRow>(
      `SELECT id, name, saved_at, kind, source_template_id FROM projects WHERE id = $1`,
      [id],
    )

    return NextResponse.json({
      project: rowToMeta(row ?? { id, name: project.name, saved_at: project.savedAt, kind }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
