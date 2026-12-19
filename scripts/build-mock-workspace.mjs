// Rebuilds the mock workspace used for the website's screenshots, from nothing.
//
//   node scripts/build-mock-workspace.mjs [--out <folder>] [--repo <aleph checkout>]
//
// It writes an empty starting workspace (the four anchor files Aleph makes for a new one, with
// no tips and no notes), then runs scripts/mock-workspace-ops.json over it through Aleph's own
// services (scripts/mock-workspace-driver.ts, the repo's backlog tool plus a few ops), so every
// heading is written as Aleph writes it. Edit the content in mock-workspace-ops.gen.mjs, run it
// to refresh the JSON, then run this. Ids and a few times differ at each rebuild.

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? fallback : process.argv[i + 1]
}
const out = resolve(arg('out', join(here, '../mock-workspace')))
const repo = resolve(arg('repo', process.env.ALEPH_REPO ?? new URL('../../aleph', import.meta.url).pathname))

// Clear a previous build, keeping the README. Only a folder that looks like a workspace is touched.
if (existsSync(out)) {
  if (!existsSync(join(out, 'home.org'))) throw new Error(`${out} exists and holds no home.org: not clearing it`)
  for (const name of readdirSync(out)) if (name !== 'README.md') rmSync(join(out, name), { recursive: true, force: true })
}
mkdirSync(join(out, '.aleph'), { recursive: true })

// The anchors a new workspace starts with (ids are Aleph's fixed ones).
const anchor = (id, title) => `:PROPERTIES:\n:ID: ${id}\n:CREATED: [2026-01-05 Mon 08:00]\n:END:\n#+title: ${title}\n`
writeFileSync(join(out, 'home.org'), anchor('00000000-0000-0000-0000-000000000008', 'Notebook'))
writeFileSync(join(out, 'tags.org'), anchor('00000000-0000-0000-0000-000000000004', 'Tags'))
writeFileSync(join(out, 'properties.org'), anchor('00000000-0000-0000-0000-000000000005', 'Properties'))
writeFileSync(join(out, 'favorites.org'), anchor('00000000-0000-0000-0000-000000000006', 'Favorites'))
writeFileSync(join(out, '.aleph', 'settings.json'), JSON.stringify({ numbers: { decimalMark: '.', separator: ',' }, timeZone: 'Europe/London' }, null, 2) + '\n')

execFileSync(
  'pnpm',
  ['exec', 'tsx', join(here, 'mock-workspace-driver.ts'), repo, out, join(here, 'mock-workspace-ops.json')],
  { cwd: join(repo, 'packages/desktop'), stdio: 'inherit', env: { ...process.env, NODE_NO_WARNINGS: '1' } },
)
console.log(`mock workspace written to ${out}`)
