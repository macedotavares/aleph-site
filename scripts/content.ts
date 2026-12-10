// `pnpm --filter @aleph/site content [--workspace <folder>] [--watch]`
// (docs/plans/website.md, Part 2, decision 12): reads the workspace, read
// only, and the backlog's issues through `gh api`, and writes the site's
// content to `packages/site/content/`:
// `cms.json`, `facts.json`, `prompts.json` and `media/`. What it writes is
// committed, so what leaves the workspace is a diff read before each push.
// It writes nothing anywhere else.

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, watch, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { BACKLOG_REPO, CMS_NODE_ID, defaultWorkspace, PROMPTS_COUNTED_FROM, TAGS } from '../site.config.ts'
import type { Cms } from '../src/lib/cms-types.ts'
import { INSERT_NAMES } from '../src/inserts/names.ts'
import { exportCms } from './cms-export.ts'
import {
  backlogFacts,
  countPrompts,
  gitFacts,
  mainCheckout,
  mergeLedger,
  promptsIn,
  readBacklogIssues,
  repoRoot,
  transcriptFolders,
  type BacklogFacts,
  type BacklogIssue,
  type Facts,
  type PromptLedger,
} from './facts.ts'
import { readWorkspace, readZone } from './read-workspace.ts'
import { present } from '@aleph/shared'

const SITE = resolve(fileURLToPath(new URL('..', import.meta.url)))

export interface ContentOptions {
  /** The workspace folder, read only. */
  workspace: string
  /** Where the content goes: `packages/site/content/`, or a test's folder. */
  out: string
  /** The repository the git facts are read from. */
  repo: string
  /** Claude Code's transcript folders; by default the ones named after the main checkout. */
  transcripts?: readonly string[]
  /** The names the site draws (`src/inserts/names.ts`). */
  insertNames?: readonly string[]
  /** The backlog's issues; by default read through `gh api`, once for a watch. */
  issues?: () => readonly BacklogIssue[]
  now?: Date
  log?: (line: string) => void
}

/** The magic bytes of each image kind the site takes. */
function imageKind(bytes: Buffer): 'png' | 'jpeg' | 'webp' | null {
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg'
  if (bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp'
  return null
}

const extKind = (file: string) => {
  const ext = file.toLowerCase().split('.').pop()
  return ext === 'jpg' ? 'jpeg' : ext
}

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`
const number = (n: number) => n.toLocaleString('en-GB')

/** Whether `path` sits inside `folder`, or is it. */
const inside = (folder: string, path: string) => {
  const rel = relative(resolve(folder), resolve(path))
  return rel === '' || (!rel.startsWith('..') && !rel.startsWith(sep) && !/^[a-z]:/i.test(rel))
}

/** Today's date in the workspace's zone, ISO. */
function today(now: Date, zone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

/** One export. Returns the exit code: 0 when written, 1 when something stops it (and nothing is written). */
export function runContent(o: ContentOptions): number {
  const log = o.log ?? ((line: string) => { console.log(line) })
  const insertNames = o.insertNames ?? INSERT_NAMES
  if (inside(o.workspace, o.out)) {
    log(`The content folder (${o.out}) is inside the workspace. The export writes nothing there.`)
    return 1
  }

  const blocks = readWorkspace(o.workspace)
  const result = exportCms(blocks, CMS_NODE_ID, TAGS)
  const { cms, images, inserts } = result
  const warnings = [...result.warnings]
  const errors = [...result.errors]

  for (const name of inserts) {
    if (insertNames.includes(name)) continue
    if (insertNames.length === 0) warnings.push(`The insert "${name}" has no drawing yet.`)
    else errors.push(`The insert "${name}" isn't one the site draws (src/inserts/names.ts).`)
  }
  const sources = new Map<string, Buffer>()
  for (const image of images) {
    const path = join(o.workspace, image.source)
    if (!existsSync(path) || !statSync(path).isFile()) {
      errors.push(`The image ${image.source} isn't in the workspace.`)
      continue
    }
    const bytes = readFileSync(path)
    if (imageKind(bytes) !== extKind(image.file)) {
      errors.push(`The image ${image.source} isn't the ${String(extKind(image.file)?.toUpperCase())} its name says.`)
      continue
    }
    sources.set(image.file, bytes)
  }

  const shownWarnings = () => {
    if (warnings.length === 0) return
    log('Warnings:')
    for (const w of warnings) log(`  ${w}`)
  }
  if (errors.length > 0) {
    shownWarnings()
    log('Stopped, nothing written:')
    for (const e of errors) log(`  ${e}`)
    return 1
  }

  // The facts.
  const zone = readZone(o.workspace)
  const ledgerPath = join(o.out, 'prompts.json')
  const before: PromptLedger = existsSync(ledgerPath) ? (JSON.parse(readFileSync(ledgerPath, 'utf8')) as PromptLedger) : { days: {} }
  const folders = o.transcripts ?? transcriptFolders(mainCheckout(o.repo))
  let ledger: PromptLedger
  if (folders.length === 0) {
    warnings.push("No transcripts found: the prompt ledger stays as it is.")
    ledger = mergeLedger(before, new Map(), PROMPTS_COUNTED_FROM)
  } else {
    ledger = mergeLedger(before, countPrompts(folders), PROMPTS_COUNTED_FROM)
  }
  const fromGit = gitFacts(o.repo)
  const factsPath = join(o.out, 'facts.json')
  let backlog: BacklogFacts
  try {
    backlog = backlogFacts(blocks, (o.issues ?? (() => readBacklogIssues(BACKLOG_REPO)))())
  } catch (e) {
    // why: offline, or gh signed out, the export still runs, and the counts never fall for it.
    const last = existsSync(factsPath) ? (JSON.parse(readFileSync(factsPath, 'utf8')) as Facts) : null
    backlog = last ?? backlogFacts(blocks)
    const reason = (e as Error).message.split('\n')[0] ?? ''
    warnings.push(`The backlog's issues couldn't be read (${reason}). ${last === null ? 'Its counts are the workspace\'s alone.' : 'Its counts stay as the last export wrote them.'}`)
  }
  const facts: Facts = {
    asOf: today(o.now ?? new Date(), zone),
    commits: fromGit.commits,
    firstCommit: fromGit.firstCommit,
    activeDays: fromGit.activeDays,
    fixCommits: fromGit.fixCommits,
    featCommits: fromGit.featCommits,
    perfCommits: fromGit.perfCommits,
    plans: fromGit.plans,
    itemsFiled: backlog.itemsFiled,
    bugsFixed: backlog.bugsFixed,
    improvementsShipped: backlog.improvementsShipped,
    featuresShipped: backlog.featuresShipped,
    answers: backlog.answers,
    prompts: promptsIn(ledger),
    promptsSince: PROMPTS_COUNTED_FROM,
    unitTestFiles: fromGit.unitTestFiles,
    e2eSpecs: fromGit.e2eSpecs,
    codeLines: fromGit.codeLines,
    testLines: fromGit.testLines,
    commitsByMonth: fromGit.commitsByMonth,
  }

  // What changed since the last export.
  const cmsPath = join(o.out, 'cms.json')
  const previous: Cms = existsSync(cmsPath) ? (JSON.parse(readFileSync(cmsPath, 'utf8')) as Cms) : { pages: [] }
  const routes = new Set(cms.pages.map((p) => p.route))
  const was = new Set(previous.pages.map((p) => p.route))

  // Writing: the content folder alone.
  const media = join(o.out, 'media')
  mkdirSync(media, { recursive: true })
  writeFileSync(cmsPath, json(cms))
  writeFileSync(factsPath, json(facts))
  writeFileSync(ledgerPath, json(ledger))
  for (const [file, bytes] of sources) {
    const to = join(media, file)
    if (!existsSync(to) || !readFileSync(to).equals(bytes)) copyFileSync(join(o.workspace, present(images.find((i) => i.file === file)).source), to)
  }
  const gone = readdirSync(media).filter((f) => !f.startsWith('.') && !sources.has(f))
  for (const f of gone) rmSync(join(media, f))

  // The printout.
  let rows = 0
  const count = (b: Cms['pages'][number]['sections'][number]['blocks'][number]): void => {
    if (b.kind === 'row') {
      rows++
      b.children.forEach(count)
    }
  }
  cms.pages.forEach((p) => { p.sections.forEach((s) => { s.blocks.forEach(count) }) })
  if (cms.pages.length === 0) log('CMS has no pages yet.')
  else {
    log('Pages:')
    for (const p of cms.pages) log(`  ${p.route}  ${p.title}, ${p.sections.length} ${p.sections.length === 1 ? 'section' : 'sections'}`)
  }
  log(`Rows ${rows}, images ${images.length}, inserts ${inserts.length}${inserts.length > 0 ? `: ${inserts.join(', ')}` : ''}.`)
  shownWarnings()
  const added = [...routes].filter((r) => !was.has(r))
  const removed = [...was].filter((r) => !routes.has(r))
  if (added.length > 0) log(`Routes added: ${added.join(', ')}`)
  if (removed.length > 0) log(`Routes gone: ${removed.join(', ')}`)
  if (gone.length > 0) log(`Media removed: ${gone.join(', ')}`)
  log(
    `Facts as of ${facts.asOf}: ${number(facts.commits)} commits since ${facts.firstCommit}, ${number(facts.itemsFiled)} backlog items, ` +
      `${number(facts.answers)} answers, ${number(facts.prompts)} prompts since ${facts.promptsSince}.`,
  )
  log(`Wrote ${relative(process.cwd(), o.out) || '.'}: cms.json, facts.json, prompts.json, media (${sources.size}).`)
  return 0
}

function main(argv: readonly string[]): void {
  const workspace = defaultWorkspace(argv)
  if (!existsSync(join(workspace, 'home.org'))) {
    console.log(`No workspace at ${workspace}: a workspace folder holds home.org.`)
    process.exit(1)
  }
  // Read once: a watch's every run counts the same issues.
  let issues: readonly BacklogIssue[] | null = null
  const options: ContentOptions = { workspace, out: join(SITE, 'content'), repo: repoRoot(SITE), issues: () => (issues ??= readBacklogIssues(BACKLOG_REPO)) }
  const code = runContent(options)
  if (!argv.includes('--watch')) process.exit(code)

  console.log(`Watching ${workspace}. Press Ctrl+C to stop.`)
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(workspace, { recursive: true }, () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      console.log(`\n${new Date().toLocaleTimeString('en-GB')}`)
      try {
        runContent(options)
      } catch (e) {
        console.error(`The export failed: ${(e as Error).message}`)
      }
    }, 500)
  })
}

if ((process.argv[1] as string | undefined) !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main(process.argv.slice(2))
