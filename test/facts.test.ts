// The facts the site states (docs/plans/website.md, The facts, decisions 29
// and 30): the prompt counter, its ledger, the backlog's counts and git's.

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parse } from '@aleph/org'
import { afterAll, describe, expect, it } from 'vitest'
import { backlogFacts, countPrompts, gitFacts, mergeLedger, movedFrom, promptRecord, promptsIn, readBacklogIssues, transcriptFolders } from '../scripts/facts.ts'
import { present } from '@aleph/shared'

const root = mkdtempSync(join(tmpdir(), 'aleph-site-facts-'))
afterAll(() => { rmSync(root, { recursive: true, force: true }) })

const user = (content: unknown, at: string, more: Record<string, unknown> = {}) =>
  JSON.stringify({ type: 'user', timestamp: at, message: { role: 'user', content }, ...more })

const DAY = '2026-10-02T09:30:00.000Z'

/** One record of each kind the definition names, and the two that count. */
const RECORDS = [
  user('Build the export.', DAY), // counts
  user([{ type: 'text', text: 'And its tests, please.' }], DAY), // counts
  user([{ type: 'image', source: {} }, { type: 'text', text: 'This screenshot.' }], DAY), // counts
  user('Typed before the ledger starts.', '2026-09-30T10:00:00.000Z'), // counts, before the start
  user('From a subagent.', DAY, { isSidechain: true }),
  user('Meta.', DAY, { isMeta: true }),
  JSON.stringify({ type: 'assistant', timestamp: DAY, message: { content: [{ type: 'text', text: 'Done.' }] } }),
  user([{ type: 'tool_result', tool_use_id: 'x', content: 'ok' }], DAY),
  user([{ type: 'text', text: 'Read this.' }, { type: 'tool_result', tool_use_id: 'x', content: 'ok' }], DAY),
  user('<command-name>/clear</command-name>', DAY),
  user('<command-message>clear</command-message>', DAY),
  user('<local-command-stdout></local-command-stdout>', DAY),
  user('<bash-input>ls</bash-input>', DAY),
  user('<task-notification>done</task-notification>', DAY),
  user('<system-reminder>x</system-reminder>', DAY),
  user('Caveat: the messages below were generated', DAY),
  user('[Request interrupted by user]', DAY),
  user('This session is being continued from a previous conversation', DAY),
  user('', DAY),
  'not json',
  '',
]

describe('the prompt counter', () => {
  const projects = join(root, 'projects')
  const checkout = '/Users/someone/code/aleph'
  const main = join(projects, '-Users-someone-code-aleph')
  const worktree = join(projects, '-Users-someone-code-aleph--claude-worktrees-site')
  const other = join(projects, '-Users-someone-code-other')
  for (const dir of [main, worktree, other, join(main, 'subagents')]) mkdirSync(dir, { recursive: true })
  writeFileSync(join(main, 'a.jsonl'), RECORDS.join('\n'))
  writeFileSync(join(worktree, 'b.jsonl'), user('From the worktree.', '2026-10-03T23:30:00.000Z'))
  writeFileSync(join(other, 'c.jsonl'), user('Another project.', DAY))
  writeFileSync(join(main, 'subagents/d.jsonl'), user('A subagent file.', DAY))
  writeFileSync(join(main, 'notes.txt'), user('Not a transcript.', DAY))

  it("reads the checkout's folder and its worktrees', and no other", () => {
    expect(transcriptFolders(checkout, projects).sort()).toEqual([main, worktree])
    expect(transcriptFolders(checkout, join(root, 'none'))).toEqual([])
  })

  it('counts typed prompts by day, from top-level transcripts alone', () => {
    expect(Object.fromEntries(countPrompts(transcriptFolders(checkout, projects)))).toEqual({
      '2026-10-02': 3,
      '2026-09-30': 1,
      '2026-10-03': 1,
    })
  })

  it('keeps no more of a record than the counter needs', () => {
    const r = promptRecord(user('A long prompt that goes on well past forty characters, with detail.', DAY, { cwd: '/x', sessionId: 's' }))
    expect(Object.keys(present(r)).sort()).toEqual(['day', 'head', 'isMeta', 'isSidechain', 'kinds', 'type'])
    expect(present(r).head).toHaveLength(40)
    expect(present(r).day).toBe('2026-10-02')
  })
})

describe('the ledger', () => {
  const counted = new Map([
    ['2026-09-30', 7],
    ['2026-10-01', 2],
    ['2026-10-02', 3],
  ])

  it('keeps the larger count of each day and leaves out the days before the start', () => {
    const ledger = { days: { '2026-09-29': 9, '2026-10-01': 5, '2026-10-02': 1, '2026-10-04': 4 } }
    const merged = mergeLedger(ledger, counted, '2026-10-01')
    expect(merged).toEqual({ days: { '2026-10-01': 5, '2026-10-02': 3, '2026-10-04': 4 } })
    expect(Object.keys(merged.days)).toEqual(['2026-10-01', '2026-10-02', '2026-10-04'])
    expect(promptsIn(merged)).toBe(12)
  })

  it('never shrinks once the transcripts are gone', () => {
    const ledger = { days: { '2026-10-01': 5, '2026-10-02': 3 } }
    expect(mergeLedger(ledger, new Map(), '2026-10-01')).toEqual(ledger)
  })
})

describe('the backlog counts', () => {
  const text = `* Tasks
:PROPERTIES:
:ID: 01a1f000-0000-7000-8000-000000000100
:END:
* DONE A bug fixed  :bug:
:PROPERTIES:
:ID: 01a1f000-0000-7000-8000-000000000101
:END:
** Your answer, 2026-11-01: yes.
:PROPERTIES:
:ID: 01a1f000-0000-7000-8000-000000000102
:END:
* TODO A bug open  :bug:
:PROPERTIES:
:ID: 01a1f000-0000-7000-8000-000000000103
:END:
* DONE An improvement shipped  :improvement:
:PROPERTIES:
:ID: 01a1f000-0000-7000-8000-000000000104
:END:
* DONE A feature shipped  :feature:
:PROPERTIES:
:ID: 01a1f000-0000-7000-8000-000000000105
:END:
* A question  :question:
:PROPERTIES:
:ID: 01a1f000-0000-7000-8000-000000000106
:END:
** Your answer, 2026-11-02: no.
:PROPERTIES:
:ID: 01a1f000-0000-7000-8000-000000000107
:END:
* DONE A chore  :chore:
:PROPERTIES:
:ID: 01a1f000-0000-7000-8000-000000000108
:END:
* [[id:01a1f000-0000-7000-8000-000000000101][A bug fixed]]
* DONE A task, not an item  :tarefa:
:PROPERTIES:
:ID: 01a1f000-0000-7000-8000-000000000109
:END:
`

  it('counts each item once, by its tags and its state', () => {
    expect(backlogFacts(parse(text, 'UTC'))).toEqual({ itemsFiled: 6, bugsFixed: 1, improvementsShipped: 1, featuresShipped: 1, answers: 2 })
  })
  // The backlog's issues (backlog #179), from a fixture of GitHub's JSON, served a page at a time: a first page full
  // of issues with no type, so the reader reads on to the second.
  const api = JSON.parse(readFileSync(new URL('./fixture-backlog.json', import.meta.url), 'utf8')) as { issues: unknown[]; comments: unknown[] }
  const filler = Array.from({ length: 100 }, (_, i) => ({ number: 100 + i, state: 'open', labels: [], body: null }))
  const asked: string[] = []
  const github = (path: string): unknown[] => {
    asked.push(path)
    const page = Number(/[?&]page=(\d+)/.exec(path)?.[1])
    if (path.includes('/issues/comments')) return page === 1 ? api.comments : []
    return page === 1 ? filler : page === 2 ? api.issues : []
  }

  it('reads every issue and its comments, open and closed, page by page, leaving pull requests out', () => {
    const issues = readBacklogIssues('owner/backlog', github)
    expect(issues).toHaveLength(106)
    expect(issues.slice(100).map((i) => i.number)).toEqual([1, 2, 3, 4, 5, 6])
    expect(issues[100]).toMatchObject({ state: 'closed', stateReason: 'completed', labels: ['bug', 'area:outliner'] })
    expect(issues[100]?.comments).toHaveLength(4)
    expect(issues[103]?.stateReason).toBeNull()
    expect(issues[0]?.body).toBe('')
    expect(asked).toContain('repos/owner/backlog/issues?state=all&per_page=100&page=2')
    expect(asked).not.toContain('repos/owner/backlog/issues?state=all&per_page=100&page=3')
  })

  it('counts an issue the workspace holds once, its answers on GitHub too, and a dropped item as not shipped', () => {
    const issues = readBacklogIssues('owner/backlog', github)
    expect(movedFrom(present(issues[100]).body)).toBe('01a1f000-0000-7000-8000-000000000103')
    // Of the issues: #2 and #3 are new and #5 names an item the workspace no longer holds (3 filed); #1 ships the
    // workspace's open bug and #2 a feature, #3 was dropped, #6 was done in the workspace already; answers: two
    // comments on #1 (one labelled, one with no label), #2's body and #5's body.
    expect(backlogFacts(parse(text, 'UTC'), issues)).toEqual({ itemsFiled: 9, bugsFixed: 2, improvementsShipped: 1, featuresShipped: 2, answers: 6 })
  })
})

describe('the git facts', () => {
  const repo = join(root, 'repo')
  mkdirSync(join(repo, 'docs/plans/a-folder'), { recursive: true })
  mkdirSync(join(repo, 'packages/core/src'), { recursive: true })
  mkdirSync(join(repo, 'packages/desktop/e2e'), { recursive: true })
  const run = (args: string[], date?: string) =>
    execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.org', ...args], {
      cwd: repo,
      env: { ...process.env, ...(date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {}) },
    })
  run(['init', '-q', '-b', 'main'])
  writeFileSync(join(repo, 'docs/plans/one.md'), 'one\n')
  writeFileSync(join(repo, 'docs/plans/a-folder/two.md'), 'two\n')
  writeFileSync(join(repo, 'packages/core/src/a.ts'), 'a\nb\nc\n')
  writeFileSync(join(repo, 'packages/core/src/b.tsx'), 'a\n')
  writeFileSync(join(repo, 'packages/core/src/a.test.ts'), 'a\nb\n')
  writeFileSync(join(repo, 'packages/desktop/e2e/one.spec.ts'), 'a\n')
  writeFileSync(join(repo, 'packages/core/src/untracked.ts'), 'a\nb\nc\nd\n')
  run(['add', 'docs', 'packages/core/src/a.ts', 'packages/core/src/b.tsx', 'packages/core/src/a.test.ts', 'packages/desktop/e2e/one.spec.ts'])
  run(['commit', '-q', '-m', 'feat(core): the start'], '2026-03-12T10:00:00+00:00')
  run(['commit', '-q', '--allow-empty', '-m', 'fix: a slip'], '2026-03-12T18:00:00+00:00')
  run(['commit', '-q', '--allow-empty', '-m', 'perf!: faster'], '2026-05-01T10:00:00+00:00')
  run(['commit', '-q', '--allow-empty', '-m', 'docs: a fix in words'], '2026-05-02T10:00:00+00:00')

  it("counts main's commits by type, day and month, and the tracked files", () => {
    expect(gitFacts(repo)).toEqual({
      commits: 4,
      firstCommit: '2026-03-12',
      activeDays: 3,
      fixCommits: 1,
      featCommits: 1,
      perfCommits: 1,
      plans: 2,
      unitTestFiles: 1,
      e2eSpecs: 1,
      codeLines: 4,
      testLines: 3,
      commitsByMonth: [
        { month: '2026-03', commits: 2 },
        { month: '2026-04', commits: 0 },
        { month: '2026-05', commits: 2 },
      ],
    })
  })
})
