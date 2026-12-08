// The site's tokens file shares the app's declarations word for word
// (docs/plans/website.md, decision 21): its first part copies them from the
// app's `tokens.css`, and this test fails once either side changes alone.
// Its second part is the site's own, and names nothing the app declares.

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { APP_TOKENS_PATH, rules, sourceFiles, TOKENS_PATH, type Rule } from './source.ts'
import { present } from '@aleph/shared'

const SITE_TOKENS = readFileSync(TOKENS_PATH, 'utf8')
const APP_TOKENS = readFileSync(APP_TOKENS_PATH, 'utf8')
const MARKER = '/* ══ Part 2'

/** The five blocks the site copies, by where they sit in the app. */
const BLOCKS = {
  root: (path: string[]) => path.length === 1 && path[0] === ':root',
  dark: (path: string[]) => path[0] === '@media (prefers-color-scheme: dark)',
  reducedTransparency: (path: string[]) => path[0] === '@media (prefers-reduced-transparency: reduce)',
  hidpi: (path: string[]) => path[0] === '@media (min-resolution: 2dppx)',
  reducedMotion: (path: string[]) => path[0] === '@media (prefers-reduced-motion: reduce)',
}
type Block = keyof typeof BLOCKS

function declarations(all: Rule[], block: Block): Map<string, string> {
  const out = new Map<string, string>()
  for (const rule of all.filter((r) => BLOCKS[block](r.path))) for (const [k, v] of rule.declarations) out.set(k, v)
  return out
}

const at = SITE_TOKENS.indexOf(MARKER)
const shared = rules(SITE_TOKENS.slice(0, at))
const own = rules(SITE_TOKENS.slice(at))
const app = rules(APP_TOKENS)
const appNames = new Set(app.flatMap((r) => [...r.declarations.keys()]))

describe('the shared part', () => {
  it('has its marker between the two parts', () => {
    expect(at).toBeGreaterThan(0)
  })

  for (const block of Object.keys(BLOCKS) as Block[]) {
    it(`copies the app's ${block} block word for word`, () => {
      const site = declarations(shared, block)
      const theirs = declarations(app, block)
      expect(site.size, `the site copies something from the app's ${block} block`).toBeGreaterThan(0)
      for (const [name, value] of site) {
        expect(theirs.has(name), `${name} is in the app's ${block} block`).toBe(true)
        expect(value, name).toBe(theirs.get(name))
      }
    })
  }

  it('copies the dark, reduced-transparency, 2× and reduced-motion values of every name it shares', () => {
    const root = declarations(shared, 'root')
    for (const block of ['dark', 'reducedTransparency', 'hidpi', 'reducedMotion'] as const) {
      const theirs = declarations(app, block)
      const site = declarations(shared, block)
      for (const name of [...root.keys()].filter((n) => theirs.has(n))) {
        expect(site.get(name), `${name} in the ${block} block`).toBe(theirs.get(name))
      }
    }
  })
})

describe("the site's own part", () => {
  it('names nothing the app declares', () => {
    for (const rule of own) for (const name of rule.declarations.keys()) expect(appNames.has(name), name).toBe(false)
  })
})

describe('every token the site reads', () => {
  it('is declared in tokens.css', () => {
    const declared = new Set([...shared, ...own].flatMap((r) => [...r.declarations.keys()]))
    const missing: string[] = []
    for (const file of sourceFiles()) {
      for (const match of file.text.matchAll(/var\(\s*(--[\w-]+)/g)) {
        if (!declared.has(present(match[1]))) missing.push(`${file.name}: ${match[1]}`)
      }
    }
    expect(missing).toEqual([])
  })
})
