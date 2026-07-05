import { getDatabase } from '@/lib/server/database'

export function listHiddenBuiltinTemplateIds(): string[] {
  const rows = getDatabase()
    .prepare(`SELECT id FROM hidden_builtin_templates ORDER BY hidden_at DESC`)
    .all() as { id: string }[]
  return rows.map((row) => row.id)
}

export function hideBuiltinTemplate(id: string): void {
  getDatabase()
    .prepare(
      `INSERT INTO hidden_builtin_templates (id, hidden_at) VALUES (?, ?)
       ON CONFLICT(id) DO NOTHING`,
    )
    .run(id, new Date().toISOString())
}

export function isValidBuiltinTemplateId(id: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)
}
