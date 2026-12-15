/**
 * Writes SQLite builtin template overrides to content/templates/*.json
 * so they can be committed and deployed to Vercel.
 *
 * Run: npm run sync:templates
 */
import { getDatabase } from '../lib/server/database'
import {
  readBuiltinTemplateOverride,
  writeBuiltinTemplateFile,
} from '../lib/server/builtinTemplateOverrides'
import { STUDIO_TEMPLATES } from '../features/templates/templates'

const rows = getDatabase()
  .prepare(`SELECT id FROM builtin_template_overrides`)
  .all() as Array<{ id: string }>

if (rows.length === 0) {
  console.log('No builtin template overrides in the local database.')
  process.exit(0)
}

let synced = 0
for (const { id } of rows) {
  const definition = readBuiltinTemplateOverride(id)
  if (!definition) continue
  if (!STUDIO_TEMPLATES.some((template) => template.id === id)) {
    console.warn(`Skipping unknown template id: ${id}`)
    continue
  }
  writeBuiltinTemplateFile(definition)
  synced += 1
  console.log(`Synced ${id}.json`)
}

console.log(`Wrote ${synced} template file(s). Commit content/templates/ and redeploy.`)
