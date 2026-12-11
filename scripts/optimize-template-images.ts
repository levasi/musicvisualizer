// One-off: convert JPEG/PNG images inside templates saved before save-time WebP conversion.
// Safe to re-run — templates whose images are already WebP are left untouched.
// Usage: npx tsx scripts/optimize-template-images.ts
import { getDatabase } from '@/lib/server/database'
import { optimizeProjectImages } from '@/lib/server/optimizeImages'
import { deserializeProject, serializeProject } from '@/lib/server/projects'

const db = getDatabase()
const rows = db
  .prepare(`SELECT id, name, data FROM projects WHERE kind = 'template'`)
  .all() as { id: string; name: string; data: string }[]

const update = db.prepare(`UPDATE projects SET data = ? WHERE id = ?`)

;(async () => {
  for (const row of rows) {
    const project = deserializeProject(row.data)
    const optimized = await optimizeProjectImages(project)
    const data = serializeProject(optimized)
    if (data === row.data) continue
    update.run(data, row.id)
    console.log(`${row.name}: ${Math.round(row.data.length / 1024)} KB → ${Math.round(data.length / 1024)} KB`)
  }
  console.log(`Checked ${rows.length} templates.`)
})()
