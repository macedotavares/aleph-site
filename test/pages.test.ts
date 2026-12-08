// The site's pages as the CMS gives them (docs/plans/website.md, Part 5):
// the routes are one each, the first at `/`, every insert the CMS names has a
// drawing and the other way round, every number its text states is a fact,
// and an empty CMS still builds a home page.

import { describe, expect, it } from 'vitest'
import { SITE_NAME } from '../site.config.ts'
import { inserts } from '../src/inserts/index.ts'
import { INSERT_NAMES } from '../src/inserts/names.ts'
import type { Block, Page, Piece } from '../src/lib/cms-types.ts'
import { cms, pagesOf, routeParam } from '../src/lib/cms.ts'
import { FACTS, fillMacros } from '../src/lib/facts.ts'
import { present } from '@aleph/shared'

function walk(blocks: Block[], visit: (block: Block) => void) {
  for (const block of blocks) {
    visit(block)
    if (block.kind === 'row') walk(block.children, visit)
  }
}
const blocksOf = (page: Page) => page.sections.flatMap((s) => s.blocks)
const textOf = (pieces: Piece[]) => pieces.map((p) => (p.kind === 'link' ? p.label : p.text)).join('')

describe('the CMS’s pages', () => {
  it('has the first at `/` and a route to each, none twice', () => {
    expect(cms.pages.length).toBeGreaterThan(0)
    expect(present(cms.pages[0]).route).toBe('/')
    const routes = cms.pages.map((p) => p.route)
    expect(new Set(routes).size).toBe(routes.length)
    expect(cms.pages.slice(1).every((p) => /^\/[a-z0-9-]+$/.test(p.route))).toBe(true)
  })

  it('gives the router no parameter for `/` and the route without its slash for the rest', () => {
    expect(routeParam('/')).toBeUndefined()
    expect(routeParam('/what-it-does')).toBe('what-it-does')
  })

  it('names, in its inserts, only drawings the site has', () => {
    const named = new Set<string>()
    for (const page of cms.pages) walk(blocksOf(page), (b) => b.kind === 'insert' && named.add(b.name))
    expect(named.size).toBeGreaterThan(0)
    for (const name of named) expect(INSERT_NAMES, name).toContain(name)
  })

  it('states only numbers the facts hold', () => {
    const texts: string[] = []
    for (const page of cms.pages) {
      walk(blocksOf(page), (b) => {
        if (b.kind === 'row') texts.push(textOf(b.pieces))
      })
    }
    for (const text of texts) expect(() => fillMacros(text, FACTS)).not.toThrow()
  })
})

describe('the inserts', () => {
  it('draw every name the export takes, and no other', () => {
    expect(Object.keys(inserts).sort()).toEqual([...INSERT_NAMES].sort())
  })
})

describe('an empty CMS', () => {
  it('builds the home page alone, with the product’s name and a description', () => {
    const pages = pagesOf({ pages: [] })
    expect(pages).toHaveLength(1)
    expect(pages[0]).toMatchObject({ route: '/', title: SITE_NAME, sections: [] })
    expect(present(pages[0]).note).not.toBe('')
  })

  it('keeps the pages it has', () => {
    expect(pagesOf(cms)).toBe(cms.pages)
  })
})
