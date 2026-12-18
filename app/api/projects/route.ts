import { randomUUID } from 'node:crypto'
import { after, NextResponse } from 'next/server'
import { queryOne, queryRows } from '@/lib/server/database'
import { handleApiError } from '@/lib/server/handler'
import { prepareProjectFiles, sweepUserFiles, withFileRefs } from '@/lib/server/files/files'
import {
  parseProjectPayload,
  parseSaveOptions,
  rowToMeta,
  serializeProject,
  withUniqueProjectName,
  type ProjectListRow,
  PROJECT_LIST_COLUMNS,
} from '@/lib/server/projects'
import { projectNameSlug } from '@/features/project/projectName'
import { requireUser } from '@/lib/server/session'

export async function GET(request: Request) {
  try {
    const user = await requireUser()
    const kind =
      new URL(request.url).searchParams.get('kind') === 'template' ? 'template' : 'project'

    const rows = await queryRows<ProjectListRow>(
      `SELECT ${PROJECT_LIST_COLUMNS}
       FROM projects
       WHERE user_id = $1 AND kind = $2
       ORDER BY saved_at DESC`,
      [user.id, kind],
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
    const parsed = parseProjectPayload(body?.project)
    const { kind, sourceTemplateId } = parseSaveOptions(body)
    const { project, pathnames } = await prepareProjectFiles(user.id, parsed)
    const data = serializeProject(project)

    const row = await withUniqueProjectName({ userId: user.id, kind, name: project.name }, () =>
      queryOne<ProjectListRow>(
        withFileRefs(
          `INSERT INTO projects (id, user_id, name, name_slug, saved_at, data, kind, source_template_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING ${PROJECT_LIST_COLUMNS}`,
          'project_id',
          '$9',
        ),
        [
          randomUUID(),
          user.id,
          project.name,
          projectNameSlug(project.name),
          project.savedAt,
          data,
          kind,
          sourceTemplateId,
          pathnames,
        ],
      ),
    )
    after(() => sweepUserFiles(user.id))

    return NextResponse.json({ project: rowToMeta(row!) })
  } catch (err) {
    return handleApiError(err)
  }
}
