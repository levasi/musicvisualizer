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

const example = readFileSync(envExample, 'utf8')

function parseEnvKeys(contents) {
  return contents
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.split('=')[0])
}

function getEnvValue(contents, key) {
  const match = contents.match(new RegExp(`^${key}=(.*)$`, 'm'))
  return match?.[1]?.trim() ?? ''
}

if (!existsSync(envLocal)) {
  let contents = example
  const secret = randomBytes(32).toString('hex')
  contents = contents.replace(/^AUTH_SECRET=.*$/m, `AUTH_SECRET=${secret}`)
  writeFileSync(envLocal, contents, 'utf8')
  console.log('Created .env.local with a generated AUTH_SECRET.')
  console.log('Next: add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, then restart the dev server.')
  process.exit(0)
}

let local = readFileSync(envLocal, 'utf8')
let changed = false

for (const key of parseEnvKeys(example)) {
  if (!local.includes(`${key}=`)) {
    if (key === 'AUTH_SECRET') {
      local += `\nAUTH_SECRET=${randomBytes(32).toString('hex')}\n`
      changed = true
      continue
    }
    local += `\n${key}=\n`
    changed = true
  }
}

if (!getEnvValue(local, 'AUTH_SECRET')) {
  local = local.replace(/^AUTH_SECRET=.*$/m, `AUTH_SECRET=${randomBytes(32).toString('hex')}`)
  changed = true
}

if (changed) {
  writeFileSync(envLocal, local.endsWith('\n') ? local : `${local}\n`, 'utf8')
  console.log('Updated .env.local with missing auth variables.')
  console.log('Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, then restart the dev server.')
} else {
  console.log('.env.local already has auth keys — no changes made.')
}
