// The site's settings, in one place (docs/plans/website.md, Part 1).

import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

/**
 * The product's name, as visitors read it: the mark's label, the page
 * titles, the footer and every fixed string read it from here, and
 * `test/literals.test.ts` holds every other file under `src/` free of it.
 * The name is open (the plan's question 7): a rename changes this line.
 */
export const SITE_NAME = 'Aleph'

/** The workspace node whose children are the site's pages. */
export const CMS_NODE_ID = '01a1fe92-758f-7446-beaa-9f7aa6a123dc'

/** The tags the export reads, by their names in the workspace. */
export const TAGS = { insert: 'insert', table: 'table', draft: 'rascunho' } as const

/** Where the site is served: GitHub's address until a domain is bought. */
export const SITE_URL = 'https://macedotavares.github.io'
export const BASE_PATH = '/aleph'

export const REPO_URL = 'https://github.com/macedotavares/aleph'

/** The backlog's repository, whose issues the facts count beside the workspace's items (`owner/name`). */
export const BACKLOG_REPO = 'macedotavares/aleph-backlog'

/** The first day the kept transcripts cover without gaps (decision 30). */
export const PROMPTS_COUNTED_FROM = '2026-10-01'

/**
 * The workspace the export reads: `--workspace <folder>` when the command
 * names one, else the one in iCloud Drive, as `scripts/backlog.ts` reads it.
 */
export function defaultWorkspace(argv: readonly string[] = process.argv): string {
  const at = argv.indexOf('--workspace')
  const named = at >= 0 ? argv[at + 1] : undefined
  if (named !== undefined) return resolve(named.replace(/^~/, homedir()))
  return join(homedir(), 'Library/Mobile Documents/com~apple~CloudDocs/showoff')
}
