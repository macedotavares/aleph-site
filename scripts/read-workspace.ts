// Reading the workspace folder for the site's export (docs/plans/website.md,
// Part 2, decisions 13 and 14). It opens files only to read them: no helper
// of the app's that writes (`homeTimeZone` among them) is called here.

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { joinFolder, namedByLayout, parse, type OrgBlock } from '@aleph/org'

/** The `.org` files under `folder`, by their paths inside it, skipping folders whose names start with a dot. */
export function listOrgPaths(folder: string, under = ''): string[] {
  const out: string[] = []
  for (const entry of readdirSync(join(folder, under), { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const path = under === '' ? entry.name : `${under}/${entry.name}`
    if (entry.isDirectory()) out.push(...listOrgPaths(folder, path))
    else if (entry.isFile() && entry.name.endsWith('.org')) out.push(path)
  }
  return out
}

/** The workspace's home zone, `.aleph/settings.json`'s `timeZone`, or UTC when it names none. */
export function readZone(folder: string): string {
  try {
    const settings = JSON.parse(readFileSync(join(folder, '.aleph/settings.json'), 'utf8')) as { timeZone?: unknown }
    return typeof settings.timeZone === 'string' && settings.timeZone !== '' ? settings.timeZone : 'UTC'
  } catch {
    // why: no settings file, or one that isn't JSON, names no zone; UTC stands, as documented above.
    return 'UTC'
  }
}

/** The folder's org files the layout names, joined and parsed, as a load reads them. */
export function readWorkspace(folder: string): OrgBlock[] {
  const files = new Map<string, string>()
  for (const path of listOrgPaths(folder).filter(namedByLayout)) files.set(path, readFileSync(join(folder, path), 'utf8'))
  return parse(joinFolder(files).text, readZone(folder))
}
