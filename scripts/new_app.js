#!/usr/bin/env node
/**
 * A new household app from templates/app:
 *
 *   npm run new:app -- <id> "<Name>" <port>
 *   npm run new:app -- journal "Journal" 3350
 *
 * Copies the template to apps/<id>, renames it, writes its .env, and says
 * what's left: npm install, register it in the hub, migrate.
 */
import { randomBytes } from 'node:crypto'
import { cpSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const [id, name, port] = process.argv.slice(2)
if (!id || !name || !port) {
  console.error('Usage: npm run new:app -- <id> "<Name>" <port>')
  process.exit(1)
}
if (!/^[a-z][a-z0-9-]*$/.test(id) || id === 'hub') {
  console.error(`"${id}" isn't a valid app id: lowercase letters, digits and hyphens, starting with a letter`)
  process.exit(1)
}
if (!/^\d{4,5}$/.test(port)) {
  console.error(`"${port}" isn't a port`)
  process.exit(1)
}

const root = new URL('..', import.meta.url).pathname
const source = join(root, 'templates/app')
const target = join(root, 'apps', id)
if (existsSync(target)) {
  console.error(`apps/${id} already exists`)
  process.exit(1)
}

const SKIP = [/(^|\/)node_modules(\/|$)/, /(^|\/)build(\/|$)/, /(^|\/)public\/assets(\/|$)/, /^tmp\/.+\.sqlite3/, /^\.env$/]
cpSync(source, target, {
  recursive: true,
  filter: (path) => !SKIP.some((re) => re.test(relative(source, path))),
})

const TEXT = /\.(ts|js|json|vue|edge|css|md|example|test|sh)$|^\.env\.|Dockerfile$/
const replacements = [
  [/Starter/g, name],
  [/starter/g, id],
  [/3341/g, String(Number(port) + 1)],
  [/3340/g, port],
]

function rewrite(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) {
      rewrite(path)
    } else if (TEXT.test(entry)) {
      const before = readFileSync(path, 'utf8')
      const after = replacements.reduce((text, [re, value]) => text.replace(re, value), before)
      if (after !== before) writeFileSync(path, after)
    }
  }
}
rewrite(target)

const env = readFileSync(join(target, '.env.example'), 'utf8').replace(
  /^APP_KEY=$/m,
  `APP_KEY=${randomBytes(32).toString('base64url')}`
)
writeFileSync(join(target, '.env'), env)

console.log(`Made apps/${id}. Next:

  npm install                                 # links the new workspace
  cd apps/${id} && node ace codegen && node ace migration:run
  # In the hub (Apps → Add): http://localhost:${port}
  # then put the secret it shows in apps/${id}/.env as HUB_CLIENT_SECRET
  npm run dev                                 # from the repo root: hub and every app

Replace the example (items) with the app's own records: see templates/app/README.md.`)
