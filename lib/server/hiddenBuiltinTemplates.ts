import { execute, queryRows } from '@/lib/server/database'

export async function listHiddenBuiltinTemplateIds(): Promise<string[]> {
  const rows = await queryRows<{ id: string }>(
    `SELECT id FROM hidden_builtin_templates ORDER BY hidden_at DESC`,
  )
  return rows.map((row) => row.id)
}

export async function hideBuiltinTemplate(id: string): Promise<void> {
  await execute(
    `INSERT INTO hidden_builtin_templates (id, hidden_at) VALUES ($1, $2)
     ON CONFLICT (id) DO NOTHING`,
    [id, new Date().toISOString()],
  )
}

export function isValidBuiltinTemplateId(id: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)
}
