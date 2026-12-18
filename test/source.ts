// Reading the site's source for the tests that hold it to its rules.

import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { present } from '@aleph/shared'

export const SITE = resolve(import.meta.dirname, '..')
export const SRC = join(SITE, 'src')
export const TOKENS_PATH = join(SRC, 'styles/tokens.css')
/** A synthetic workspace for the export's tests, with the corpus's invented names. */
export const FIXTURE = join(SITE, 'test/fixture-workspace')
export const APP_TOKENS_PATH = resolve(SITE, '../aleph/packages/desktop/src/styles/tokens.css')

export interface SourceFile {
  /** The path from `src/`, as a test names it. */
  name: string
  text: string
}

/** Every `.astro`, `.css` and `.ts` file under `src/`. */
export function sourceFiles(dir = SRC): SourceFile[] {
  const out: SourceFile[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...sourceFiles(path))
    else if (/\.(astro|css|ts)$/.test(entry.name)) out.push({ name: relative(SRC, path), text: readFileSync(path, 'utf8') })
  }
  return out
}

export const stripCssComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '')

/** A file's text with its comments taken out: CSS's, HTML's, and line comments. */
export function stripComments(text: string): string {
  return stripCssComments(text)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
}

/** A rule's custom properties, with the at-rules and selectors it sits in. */
export interface Rule {
  path: string[]
  declarations: Map<string, string>
}

/** The rules of a stylesheet and the custom properties each declares, whitespace normalised. */
export function rules(css: string): Rule[] {
  const text = stripCssComments(css)
  const out: Rule[] = []
  const stack: Rule[] = [{ path: [], declarations: new Map() }]
  let buffer = ''
  let depth = 0
  for (const ch of text) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (depth > 0 || ch === '(' || ch === ')') {
      buffer += ch
      continue
    }
    if (ch === '{') {
      const rule: Rule = { path: [...present(stack.at(-1)).path, buffer.trim().replace(/\s+/g, ' ')], declarations: new Map() }
      buffer = ''
      stack.push(rule)
      out.push(rule)
      continue
    }
    if (ch === ';' || ch === '}') {
      const match = /^(--[\w-]+)\s*:\s*([\s\S]+)$/.exec(buffer.trim())
      if (match) present(stack.at(-1)).declarations.set(present(match[1]), present(match[2]).replace(/\s+/g, ' ').trim())
      buffer = ''
      if (ch === '}') stack.pop()
      continue
    }
    buffer += ch
  }
  return out
}
