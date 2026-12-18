// One-off: convert JPEG/PNG images inside templates saved before save-time WebP conversion.
// Safe to re-run — templates whose images are already WebP are left untouched.
// Usage: npx tsx scripts/optimize-template-images.ts
import { execute, queryRows } from '@/lib/server/database'
import { optimizeProjectImages } from '@/lib/server/optimizeImages'
import { deserializeProject, serializeProject } from '@/lib/server/projects'

;(async () => {
  const rows = await queryRows<{ id: string; name: string; data: string }>(
    `SELECT id, name, data FROM projects WHERE kind = 'template'`,
  )
  for (const row of rows) {
    const project = deserializeProject(row.data)
    const optimized = await optimizeProjectImages(project)
    const data = serializeProject(optimized)
    if (data === row.data) continue
    await execute(`UPDATE projects SET data = $1 WHERE id = $2`, [data, row.id])
    console.log(`${row.name}: ${Math.round(row.data.length / 1024)} KB → ${Math.round(data.length / 1024)} KB`)
  }
  console.log(`Checked ${rows.length} templates.`)
})()
