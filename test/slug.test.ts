// A title as a route or an anchor (docs/plans/website.md, decision 15).

import { describe, expect, it } from 'vitest'
import { slug, uniqueSlugs } from '../scripts/slug.ts'

describe('slug', () => {
  it('lowers the case and joins words with -', () => {
    expect(slug('What it does')).toBe('what-it-does')
    expect(slug('Try It')).toBe('try-it')
  })

  it('drops accents', () => {
    expect(slug('Ação e coração')).toBe('acao-e-coracao')
    expect(slug('Café über Ñandú')).toBe('cafe-uber-nandu')
  })

  it('makes punctuation a -, joins runs and trims the ends', () => {
    expect(slug('Search: words, & meaning!')).toBe('search-words-meaning')
    expect(slug('  -- The Graph, the Map -- ')).toBe('the-graph-the-map')
    expect(slug('Phase 1 of 5 (today)')).toBe('phase-1-of-5-today')
  })

  it('drops an apostrophe, straight or curly', () => {
    expect(slug("How it's made")).toBe('how-its-made')
    expect(slug('What it doesn’t do')).toBe('what-it-doesnt-do')
  })

  it('gives a repeat -2, -3, and a title with no letter its fallback', () => {
    const next = uniqueSlugs('section')
    expect(['Where it starts', 'Where it starts', 'where it STARTS', '…', '!'].map(next)).toEqual([
      'where-it-starts',
      'where-it-starts-2',
      'where-it-starts-3',
      'section',
      'section-2',
    ])
  })
})
