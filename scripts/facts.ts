// The numbers the site states, each from one source by a stated method
// (docs/plans/website.md, The facts, decisions 29 and 30). Of the workspace
// it counts headings; of Claude Code's transcripts it keeps counts by day.
// No text of either leaves this file.

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import type { OrgBlock } from '@aleph/org'
import { present } from '@aleph/shared'

export interface Facts {
  asOf: string
  commits: number
  firstCommit: string
  activeDays: number
  fixCommits: number
  featCommits: number
  perfCommits: number
  plans: number
  itemsFiled: number
  bugsFixed: number
  improvementsShipped: number
  featuresShipped: number
  answers: number
  prompts: number
  promptsSince: string
  unitTestFiles: number
  e2eSpecs: number
  codeLines: number
  testLines: number
  commitsByMonth: Array<{ month: string; commits: number }>
}

/** The prompt ledger, `content/prompts.json`: typed prompts by day. */
export interface PromptLedger {
  days: Record<string, number>
}

// --- git ---------------------------------------------------------------------------

const git = (repo: string, args: string[]): string =>
  execFileSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })

/** The repository's root, from any folder inside it. */
export function repoRoot(from: string): string {
  return git(from, ['rev-parse', '--show-toplevel']).trim()
}

/** The main checkout's folder, also when `from` is a worktree: the one Claude Code names the transcripts after. */
export function mainCheckout(from: string): string {
  return dirname(git(from, ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim())
}

const COMMIT_TYPE = (type: string) => new RegExp(`^${type}(\\([^)]*\\))?!?:`)

/** A test file: a unit test, or a spec of a browser suite. */
const isTest = (path: string) => /\.test\.tsx?$/.test(path) || /\.spec\.tsx?$/.test(path)

export type GitFacts = Pick<
  Facts,
  'commits' | 'firstCommit' | 'activeDays' | 'fixCommits' | 'featCommits' | 'perfCommits' | 'plans' | 'unitTestFiles' | 'e2eSpecs' | 'codeLines' | 'testLines' | 'commitsByMonth'
>

/** Commits per month, every month from the first to the last, none left out. */
function monthSeries(byMonth: ReadonlyMap<string, number>): GitFacts['commitsByMonth'] {
  const months = [...byMonth.keys()].sort()
  const commitsByMonth: GitFacts['commitsByMonth'] = []
  if (months.length > 0) {
    let [y, m] = present(months[0]).split('-').map(Number) as [number, number]
    const last = present(months.at(-1))
    for (;;) {
      const month = `${y}-${String(m).padStart(2, '0')}`
      commitsByMonth.push({ month, commits: byMonth.get(month) ?? 0 })
      if (month === last) break
      if (m === 12) {
        m = 1
        y++
      } else m++
    }
  }
  return commitsByMonth
}

/** The lines of the tracked TypeScript files under `packages`, tests and code apart. */
function lineCounts(repo: string, tracked: readonly string[]): { codeLines: number; testLines: number } {
  let codeLines = 0
  let testLines = 0
  for (const path of tracked) {
    if (!/^packages\/.*\.tsx?$/.test(path)) continue
    const full = join(repo, path)
    if (!existsSync(full) || !statSync(full).isFile()) continue
    const lines = readFileSync(full, 'utf8').split('\n').length - 1
    if (isTest(path)) testLines += lines
    else codeLines += lines
  }
  return { codeLines, testLines }
}

/** The numbers git gives, for the branch `main`, and the tracked files of the checkout at `repo`. */
export function gitFacts(repo: string, branch = 'main'): GitFacts {
  const commits = Number(git(repo, ['rev-list', '--count', branch]).trim())
  const dates = git(repo, ['log', '--format=%as', branch]).split('\n').filter((d) => d !== '')
  const subjects = git(repo, ['log', '--format=%s', branch]).split('\n')
  const count = (type: string) => subjects.filter((s) => COMMIT_TYPE(type).test(s)).length

  const byMonth = new Map<string, number>()
  for (const d of dates) byMonth.set(d.slice(0, 7), (byMonth.get(d.slice(0, 7)) ?? 0) + 1)
  const commitsByMonth = monthSeries(byMonth)

  const tracked = git(repo, ['ls-files', '-z']).split('\0').filter((p) => p !== '')
  const plansDir = join(repo, 'docs/plans')
  const plans = existsSync(plansDir) ? readdirSync(plansDir).filter((n) => !n.startsWith('.')).length : 0
  const { codeLines, testLines } = lineCounts(repo, tracked)

  return {
    commits,
    firstCommit: dates.at(-1) ?? '',
    activeDays: new Set(dates).size,
    fixCommits: count('fix'),
    featCommits: count('feat'),
    perfCommits: count('perf'),
    plans,
    unitTestFiles: tracked.filter((p) => /\.test\.tsx?$/.test(p)).length,
    e2eSpecs: tracked.filter((p) => /^packages\/desktop\/e2e\/[^/]+\.spec\.ts$/.test(p)).length,
    codeLines,
    testLines,
    commitsByMonth,
  }
}

// --- the backlog -------------------------------------------------------------------

const ITEM_TAGS = ['bug', 'improvement', 'feature', 'question', 'chore'] as const

export type BacklogFacts = Pick<Facts, 'itemsFiled' | 'bugsFixed' | 'improvementsShipped' | 'featuresShipped' | 'answers'>

/** The backlog's counts, from the workspace's parsed headings: each node once, by its id. */
export function backlogFacts(blocks: readonly OrgBlock[]): BacklogFacts {
  const seen = new Set<string>()
  const out: BacklogFacts = { itemsFiled: 0, bugsFixed: 0, improvementsShipped: 0, featuresShipped: 0, answers: 0 }
  for (const b of blocks) {
    if (b.id === null || seen.has(b.id)) continue
    seen.add(b.id)
    if (b.content.startsWith('Your answer')) out.answers++
    if (!ITEM_TAGS.some((t) => b.tags.includes(t))) continue
    out.itemsFiled++
    if (b.task !== 'done') continue
    if (b.tags.includes('bug')) out.bugsFixed++
    if (b.tags.includes('improvement')) out.improvementsShipped++
    if (b.tags.includes('feature')) out.featuresShipped++
  }
  return out
}

// --- prompts -----------------------------------------------------------------------

/** What the counter keeps of a transcript record: never more than these. */
export interface PromptRecord {
  type: unknown
  isSidechain: boolean
  isMeta: boolean
  /** The content's kinds: `string` for plain text, else each part's `type`. */
  kinds: string[]
  /** The text's first 40 characters, for the markers. */
  head: string
  /** The timestamp's day, UTC. */
  day: string | null
}

const NOT_TYPED = [
  '<command-name>',
  '<command-message>',
  '<local-command',
  '<bash-',
  '<task-notification>',
  '<system-reminder>',
  'Caveat:',
  '[Request interrupted',
  'This session is being continued',
]

/** The part kinds of a message's content and the first text in it. */
function contentOf(content: unknown): { kinds: string[]; text: string } {
  const kinds: string[] = []
  let text = ''
  if (typeof content === 'string') {
    kinds.push('string')
    text = content
  } else if (Array.isArray(content)) {
    for (const part of content as Array<{ type?: unknown; text?: unknown } | null | undefined>) {
      kinds.push(typeof part?.type === 'string' ? part.type : 'unknown')
      if (text === '' && part?.type === 'text' && typeof part.text === 'string') text = part.text
    }
  }
  return { kinds, text }
}

/** A transcript line as the little the counter keeps, or null when it isn't a record. */
export function promptRecord(line: string): PromptRecord | null {
  let raw: unknown
  try {
    raw = JSON.parse(line)
  } catch {
    // why: a line that isn't JSON isn't a record, which the null says.
    return null
  }
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as { type?: unknown; isSidechain?: unknown; isMeta?: unknown; timestamp?: unknown; message?: { content?: unknown } }
  const content = r.message?.content
  const { kinds, text } = contentOf(content)
  const stamp = typeof r.timestamp === 'string' ? new Date(r.timestamp) : null
  return {
    type: r.type,
    isSidechain: r.isSidechain === true,
    isMeta: r.isMeta === true,
    kinds,
    head: text.trimStart().slice(0, 40),
    day: stamp !== null && !Number.isNaN(stamp.getTime()) ? stamp.toISOString().slice(0, 10) : null,
  }
}

/** Whether a record is a prompt typed by a person (The facts, under its table). */
export function isTypedPrompt(r: PromptRecord): boolean {
  if (r.type !== 'user' || r.isSidechain || r.isMeta || r.day === null) return false
  if (r.kinds.includes('tool_result')) return false
  if (!r.kinds.some((k) => k === 'string' || k === 'text') || r.head === '') return false
  return !NOT_TYPED.some((m) => r.head.startsWith(m))
}

/** The transcript folders Claude Code keeps for a checkout: its own, and each of its worktrees'. */
export function transcriptFolders(checkout: string, projects = join(homedir(), '.claude/projects')): string[] {
  if (!existsSync(projects)) return []
  const name = checkout.replace(/[/.]/g, '-')
  return readdirSync(projects)
    .filter((n) => n === name || n.startsWith(`${name}--claude-worktrees-`))
    .map((n) => join(projects, n))
}

/** Typed prompts by day, from the top-level `*.jsonl` files of each folder. */
export function countPrompts(folders: readonly string[]): Map<string, number> {
  const days = new Map<string, number>()
  for (const folder of folders) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.jsonl')) countFile(join(folder, entry.name), days)
    }
  }
  return days
}

function countFile(file: string, days: Map<string, number>): void {
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (line === '') continue
    const r = promptRecord(line)
    if (r !== null && isTypedPrompt(r)) days.set(present(r.day), (days.get(present(r.day)) ?? 0) + 1)
  }
}

/** The ledger with today's counts: each day the larger count, days before `from` left out, days in order. */
export function mergeLedger(ledger: PromptLedger, counted: ReadonlyMap<string, number>, from: string): PromptLedger {
  const merged = new Map<string, number>()
  for (const [day, n] of [...Object.entries(ledger.days), ...counted]) {
    if (day < from) continue
    merged.set(day, Math.max(merged.get(day) ?? 0, n))
  }
  return { days: Object.fromEntries([...merged].sort(([a], [b]) => (a < b ? -1 : 1))) }
}

export const promptsIn = (ledger: PromptLedger): number => Object.values(ledger.days).reduce((a, n) => a + n, 0)
