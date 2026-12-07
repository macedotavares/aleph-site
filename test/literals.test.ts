// No design value is written outside tokens.css (docs/plans/website.md,
// decisions 4 and 26), and the product's name is written in one place,
// `site.config.ts` (the plan's question 7).
//
// Outside tokens.css, under `src/`:
// - no colour literal: `#hex`, `rgb(`, `hsl(`, `oklch(`, or a named colour
//   in a style;
// - in a style, no length but `0` and `1px` (a hairline, or a grid unit made
//   a length), and no duration;
// - a `@media` with a size writes `--site-break`'s value;
// - no "Aleph" a visitor could read.
// An SVG's `d` and `viewBox` are its geometry, and exempt.

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { sourceFiles, stripComments, TOKENS_PATH } from './source.ts'
import { present } from '@aleph/shared'

const files = sourceFiles().filter((f) => f.name !== 'styles/tokens.css')
const BREAK = present(present(/--site-break:\s*([^;]+);/.exec(readFileSync(TOKENS_PATH, 'utf8')))[1]).trim()

const NAMED_COLOURS = [
  'aqua', 'beige', 'black', 'blue', 'brown', 'chocolate', 'coral', 'crimson', 'cyan', 'fuchsia', 'gold',
  'gray', 'green', 'grey', 'indigo', 'ivory', 'khaki', 'lavender', 'lime', 'magenta', 'maroon', 'navy',
  'olive', 'orange', 'orchid', 'pink', 'plum', 'purple', 'red', 'salmon', 'silver', 'tan', 'teal',
  'tomato', 'violet', 'white', 'yellow',
]

const COLOUR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/g
const LENGTH = /(?<![\w.#-])(-?\d*\.?\d+)(px|r?em|ex|ch|r?lh|[sld]?v[hw]|vmin|vmax|cm|mm|in|pt|pc|q)\b/gi
const DURATION = /(?<![\w.#-])\d*\.?\d+m?s\b/g
const MEDIA = /@media\s*([^{]*)\{/g

/** An SVG's geometry attributes taken out of the markup. */
const withoutGeometry = (text: string) => text.replace(/\s(?:d|viewBox)=(?:"[^"]*"|\{[^}]*\})/g, '')

/** The styles in a file: a stylesheet whole, an Astro file's style blocks and style attributes. */
function styles(name: string, text: string): string[] {
  if (name.endsWith('.css')) return [text]
  if (!name.endsWith('.astro')) return []
  const out = [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => present(m[1]))
  for (const m of text.matchAll(/\sstyle=(?:"([^"]*)"|\{`([^`]*)`\})/g)) out.push(m[1] ?? present(m[2]))
  return out
}

describe('literals outside tokens.css', () => {
  it('finds the files it reads', () => {
    expect(files.some((f) => f.name.endsWith('.astro'))).toBe(true)
    expect(files.some((f) => f.name === 'styles/site.css')).toBe(true)
  })

  it('writes no colour', () => {
    const found: string[] = []
    for (const f of files) {
      const text = withoutGeometry(stripComments(f.text))
      for (const m of text.matchAll(COLOUR)) found.push(`${f.name}: ${m[0]}`)
      for (const style of styles(f.name, text)) {
        for (const m of style.matchAll(/:\s*([^;{}]*)/g)) {
          for (const colour of NAMED_COLOURS) if (new RegExp(`\\b${colour}\\b`).test(present(m[1]))) found.push(`${f.name}: ${colour}`)
        }
      }
    }
    expect(found).toEqual([])
  })

  it('writes no length but 0 and 1px, and no duration, in a style', () => {
    const found: string[] = []
    for (const f of files) {
      for (const style of styles(f.name, stripComments(f.text))) {
        const body = style.replace(MEDIA, '{')
        for (const m of body.matchAll(LENGTH)) {
          if (Number(m[1]) === 0 || m[0] === '1px') continue
          found.push(`${f.name}: ${m[0]}`)
        }
        for (const m of body.matchAll(DURATION)) found.push(`${f.name}: ${m[0]}`)
      }
    }
    expect(found).toEqual([])
  })

  it("writes `--site-break`'s value in every @media with a size", () => {
    const found: string[] = []
    let sized = 0
    for (const f of files) {
      for (const style of styles(f.name, stripComments(f.text))) {
        for (const m of style.matchAll(MEDIA)) {
          for (const length of present(m[1]).matchAll(LENGTH)) {
            sized++
            if (length[0] !== BREAK) found.push(`${f.name}: @media ${present(m[1]).trim()}`)
          }
        }
      }
    }
    expect(sized).toBeGreaterThan(0)
    expect(found).toEqual([])
  })
})

describe("the product's name", () => {
  it('is written nowhere under src/ that a visitor reads', () => {
    const found = files
      .filter((f) => !f.name.endsWith('.css'))
      .flatMap((f) => [...stripComments(f.text).matchAll(/\bAleph\b/g)].map(() => f.name))
    expect(found).toEqual([])
  })
})
