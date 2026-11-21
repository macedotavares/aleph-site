// The site's bullets are the app's: the same circles and the same path data
// as `BulletShape.tsx`, read from its text (docs/plans/website.md, decision 22).

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DOT, HALO, SEARCH, TAG } from '../src/lib/glyphs.ts'
import { SITE } from './source.ts'

const SHAPE = readFileSync(resolve(SITE, '../desktop/src/components/BulletShape.tsx'), 'utf8')

function circle(pattern: RegExp) {
  const match = pattern.exec(SHAPE)
  expect(match, String(pattern)).not.toBeNull()
  return { cx: Number(match![1]), cy: Number(match![2]), r: Number(match![3]) }
}

function path(glyph: string): string {
  const match = new RegExp(`\\n\\s*${glyph}: <path d="([^"]+)"`).exec(SHAPE)
  expect(match, glyph).not.toBeNull()
  return match![1]!
}

describe("the app's glyphs", () => {
  it('draws the dot as the app does', () => {
    expect(DOT).toEqual(circle(/dot: <circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/))
  })
  it('draws the halo as the app does', () => {
    expect(HALO).toEqual(circle(/bullet-halo" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/))
  })
  it('draws the tag as the app does', () => {
    expect(TAG).toBe(path('tag'))
  })
  it('draws the search as the app does', () => {
    expect(SEARCH).toBe(path('search'))
  })
})
