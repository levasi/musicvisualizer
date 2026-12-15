/**
 * Validates all built-in template JSON files.
 * Run: npx tsx scripts/export-builtin-templates.ts
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { validateTemplateDefinition } from '../features/templates/validateTemplate'

const DIR = join(process.cwd(), 'content', 'templates')
const files = readdirSync(DIR).filter((name) => name.endsWith('.json'))

for (const file of files) {
  const raw = JSON.parse(readFileSync(join(DIR, file), 'utf8'))
  const definition = validateTemplateDefinition(raw)
  if (definition.id !== file.replace(/\.json$/, '')) {
    throw new Error(`Template id "${definition.id}" does not match filename ${file}`)
  }
  console.log(`OK ${file}`)
}

console.log(`Validated ${files.length} templates.`)
