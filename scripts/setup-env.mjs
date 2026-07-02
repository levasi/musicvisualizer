import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'

const root = process.cwd()
const envLocal = join(root, '.env.local')
const envExample = join(root, '.env.example')

if (!existsSync(envExample)) {
  console.error('Missing .env.example')
  process.exit(1)
}

if (existsSync(envLocal)) {
  console.log('.env.local already exists — no changes made.')
  process.exit(0)
}

let contents = readFileSync(envExample, 'utf8')
const secret = randomBytes(32).toString('hex')
contents = contents.replace(/^AUTH_SECRET=.*$/m, `AUTH_SECRET=${secret}`)

writeFileSync(envLocal, contents, 'utf8')

console.log('Created .env.local with a generated AUTH_SECRET.')
console.log('Next: add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, then restart the dev server.')
