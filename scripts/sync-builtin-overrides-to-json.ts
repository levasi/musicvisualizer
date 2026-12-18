/**
 * Writes local database builtin template overrides to content/templates/*.json
 * so they can be committed and deployed to Vercel.
 *
 * Run: npm run sync:templates
 */
import { queryRows } from '../lib/server/database'
import {
  readBuiltinTemplateOverride,
  writeBuiltinTemplateFile,
} from '../lib/server/builtinTemplateOverrides'
import { STUDIO_TEMPLATES } from '../features/templates/templates'

async function main() {
  const rows = await queryRows<{ id: string }>(`SELECT id FROM builtin_template_overrides`)

  if (rows.length === 0) {
    console.log('No builtin template overrides in the local database.')
    return
  }

  let synced = 0
  for (const { id } of rows) {
    const definition = await readBuiltinTemplateOverride(id)
    if (!definition) continue
    if (!STUDIO_TEMPLATES.some((template) => template.id === id)) {
      console.warn(`Skipping unknown template id: ${id}`)
      continue
    }
    await writeBuiltinTemplateFile(definition)
    synced += 1
    console.log(`Synced ${id}.json`)
  }

  console.log(`Wrote ${synced} template file(s). Commit content/templates/ and redeploy.`)
}

main()
  // An open PGlite database keeps Node running: exit once done.
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
