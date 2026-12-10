// The export writes nothing in the workspace (docs/plans/website.md,
// decision 14): the whole command, run over a read-only copy of the
// fixture, leaves every file's bytes as they were, and the folder's
// listing too.

import { chmodSync, cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { runContent } from '../scripts/content.ts'
import { repoRoot } from '../scripts/facts.ts'
import { FIXTURE, SITE } from './source.ts'

/** Every file and folder under `dir`, by its path inside it, with a file's bytes. */
function snapshot(dir: string, under = ''): Map<string, Buffer | 'folder'> {
  const out = new Map<string, Buffer | 'folder'>()
  for (const entry of readdirSync(join(dir, under), { withFileTypes: true })) {
    const path = under === '' ? entry.name : `${under}/${entry.name}`
    if (entry.isDirectory()) {
      out.set(path, 'folder')
      for (const [p, v] of snapshot(dir, path)) out.set(p, v)
    } else out.set(path, readFileSync(join(dir, path)))
  }
  return out
}

/** Every file and folder under `dir`, itself included, set to `file` and `folder` modes. */
function chmodTree(dir: string, file: number, folder: number) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) chmodTree(path, file, folder)
    else chmodSync(path, file)
  }
  chmodSync(dir, folder)
}

describe('the export reads the workspace only', () => {
  const root = mkdtempSync(join(tmpdir(), 'aleph-site-readonly-'))
  const workspace = join(root, 'workspace')
  const out = join(root, 'content')
  cpSync(FIXTURE, workspace, { recursive: true })
  chmodTree(workspace, 0o444, 0o555)

  afterAll(() => {
    chmodTree(workspace, 0o644, 0o755)
    rmSync(root, { recursive: true, force: true })
  })

  it('leaves every byte of a read-only workspace as it was', () => {
    const before = snapshot(workspace)
    const modes = [...before.keys()].map((p) => statSync(join(workspace, p)).mode)
    const lines: string[] = []
    const code = runContent({
      workspace,
      out,
      repo: repoRoot(SITE),
      transcripts: [],
      issues: () => [],
      now: new Date('2026-11-21T12:00:00Z'),
      log: (l) => lines.push(l),
    })

    expect(code, lines.join('\n')).toBe(0)
    expect(snapshot(workspace)).toEqual(before)
    expect([...before.keys()].map((p) => statSync(join(workspace, p)).mode)).toEqual(modes)
  })

  it('writes the content folder alone', () => {
    expect(readdirSync(out).sort()).toEqual(['cms.json', 'facts.json', 'media', 'prompts.json'])
    expect(readdirSync(join(out, 'media'))).toEqual(['pic.png'])
    expect(readFileSync(join(out, 'media/pic.png'))).toEqual(readFileSync(join(FIXTURE, 'assets/pic.png')))
    expect(readFileSync(join(out, 'cms.json'), 'utf8').endsWith('}\n')).toBe(true)
    expect((JSON.parse(readFileSync(join(out, 'facts.json'), 'utf8')) as { asOf: string }).asOf).toBe('2026-11-21')
    expect(JSON.parse(readFileSync(join(out, 'prompts.json'), 'utf8'))).toEqual({ days: {} })
  })

  it('refuses a content folder inside the workspace, writing nothing', () => {
    const before = snapshot(workspace)
    const lines: string[] = []
    expect(runContent({ workspace, out: join(workspace, 'content'), repo: repoRoot(SITE), transcripts: [], log: (l) => lines.push(l) })).toBe(1)
    expect(existsSync(join(workspace, 'content'))).toBe(false)
    expect(snapshot(workspace)).toEqual(before)
  })
})
