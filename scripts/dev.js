#!/usr/bin/env node
/**
 * Everything in development: the kit compiling on change, the hub and every
 * app with hot reload, their output prefixed.
 *
 *   npm run dev                 # all apps
 *   npm run dev -- hub basket   # some
 */
import { spawn, execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const only = process.argv.slice(2)

const apps = readdirSync(join(root, 'apps'))
  .filter((id) => existsSync(join(root, 'apps', id, 'package.json')))
  .filter((id) => !only.length || only.includes(id))
  .sort((a, b) => (a === 'hub' ? -1 : b === 'hub' ? 1 : a.localeCompare(b)))

const missing = apps.filter((id) => !existsSync(join(root, 'apps', id, '.env')))
if (missing.length) {
  console.error(`No .env in apps/${missing.join(', apps/')}: copy .env.example (README.md, Development)`)
  process.exit(1)
}

// The apps import the kit's compiled output: build it once before they start
execFileSync('npx', ['tsc', '-p', 'packages/kit/tsconfig.json'], { cwd: root, stdio: 'inherit' })

const COLOURS = [36, 33, 35, 32, 34, 31]
const children = []

function run(label, colour, command, args, cwd) {
  const child = spawn(command, args, { cwd, env: { ...process.env, FORCE_COLOR: '1' } })
  const prefix = `\x1b[${colour}m${label.padEnd(8)}\x1b[0m│ `
  const write = (stream) => (data) => {
    for (const line of data.toString().split('\n')) if (line.trim()) stream.write(prefix + line + '\n')
  }
  child.stdout.on('data', write(process.stdout))
  child.stderr.on('data', write(process.stderr))
  child.on('exit', (code) => console.log(`${prefix}exited (${code})`))
  children.push(child)
}

run('kit', 90, 'npx', ['tsc', '-p', 'packages/kit/tsconfig.json', '--watch', '--preserveWatchOutput'], root)
apps.forEach((id, i) => {
  const env = readFileSync(join(root, 'apps', id, '.env'), 'utf8')
  const url = /^APP_URL=(.*)$/m.exec(env)?.[1]
  console.log(`\x1b[${COLOURS[i % COLOURS.length]}m${id}\x1b[0m ${url ?? ''}`)
  run(id, COLOURS[i % COLOURS.length], 'npm', ['run', 'dev'], join(root, 'apps', id))
})

const stop = () => {
  for (const child of children) child.kill('SIGTERM')
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
