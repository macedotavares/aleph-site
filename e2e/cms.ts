// The pages the specs walk: the CMS's own, as the export wrote them.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Cms, Page } from '../src/lib/cms-types.ts'

export const PAGES: Page[] = (JSON.parse(readFileSync(join(import.meta.dirname, '../content/cms.json'), 'utf8')) as Cms).pages

export const FACTS = JSON.parse(readFileSync(join(import.meta.dirname, '../content/facts.json'), 'utf8')) as {
  commitsByMonth: Array<{ month: string; commits: number }>
}
