// The site's bullets are the app's: the same circles and the same path data
// as `BulletShape.tsx`, read from its text (docs/plans/website.md, decision 22).
// Its interface icons are the app's Fluent drawings, read from
// `fluent-icons.ts`.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CALENDAR, DIAMOND, DOT, FIELD_FREE, FIELD_NUMBER, HALO, SEARCH, TAG, TAG_CROP } from '../src/lib/glyphs.ts'
import { EDIT, PLAY, SEARCH_ICON, type IconDrawing } from '../src/lib/icons.ts'
import { SITE } from './source.ts'
import { present } from '@aleph/shared'

const SHAPE = readFileSync(resolve(SITE, '../aleph/packages/desktop/src/components/BulletShape.tsx'), 'utf8')
const OUTLINER_CSS = readFileSync(resolve(SITE, '../aleph/packages/desktop/src/styles/outliner.css'), 'utf8')
const FLUENT = readFileSync(resolve(SITE, '../aleph/packages/desktop/src/assets/icons/fluent-icons.ts'), 'utf8')

function circle(pattern: RegExp) {
  const match = pattern.exec(SHAPE)
  expect(match, String(pattern)).not.toBeNull()
  return { cx: Number(present(match)[1]), cy: Number(present(match)[2]), r: Number(present(match)[3]) }
}

function path(glyph: string): string {
  const match = new RegExp(`\\n\\s*${glyph}: <path d="([^"]+)"`).exec(SHAPE)
  expect(match, glyph).not.toBeNull()
  return present(present(match)[1])
}

/** The text of a glyph's entry in `GLYPHS`, up to the next entry's comment or key. */
function entry(glyph: string): string {
  const at = SHAPE.indexOf(`'${glyph}': `)
  expect(at, glyph).toBeGreaterThan(0)
  return SHAPE.slice(at, SHAPE.indexOf('\n  //', at))
}

/** An icon's path in the app's Fluent set, by name, size and variant. */
function fluent(name: string, icon: IconDrawing, variant: 'regular' | 'filled'): string {
  const at = FLUENT.indexOf(`\n  ${name}: {`)
  expect(at, name).toBeGreaterThan(0)
  const line = present(FLUENT.slice(at).split('\n').find((l) => l.trimStart().startsWith(`${icon.size}: {`)))
  const match = new RegExp(`${variant}: \\['([^']+)'`).exec(line)
  expect(match, `${name} ${icon.size} ${variant}`).not.toBeNull()
  return present(present(match)[1])
}

describe("the app's glyphs", () => {
  it('draws the dot as the app does', () => {
    expect(DOT).toEqual(circle(/dot: <circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/))
  })
  it('draws the halo as the app does', () => {
    expect(SHAPE).toContain('<span className="outline-item-bullet-halo"')
    const css = /\.outline-item-bullet-halo \{([^}]*)\}/.exec(OUTLINER_CSS)
    expect(css).not.toBeNull()
    expect(present(css)[1]).toContain(`width: ${HALO.size}px`)
    expect(present(css)[1]).toContain('border-radius: 50%')
    expect(present(css)[1]).toContain(`opacity: ${HALO.opacity}`)
  })
  it('draws the tag as the app does', () => {
    expect(TAG).toBe(path('tag'))
  })
  it('draws the search as the app does', () => {
    expect(SEARCH).toBe(path('search'))
  })
  it('draws the diamond as the app does', () => {
    const match = /diamond: <rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" transform="([^"]+)"/.exec(SHAPE)
    expect(match).not.toBeNull()
    expect(DIAMOND).toEqual({ x: Number(present(match)[1]), y: Number(present(match)[2]), width: Number(present(match)[3]), height: Number(present(match)[4]), transform: present(match)[5] })
  })
  it('draws the Free field as the app does', () => {
    const free = entry('field-free')
    expect(free).toContain(`<path d="${FIELD_FREE.arc}" />`)
    const s = FIELD_FREE.square
    expect(free).toContain(`<rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" rx="${s.rx}" />`)
  })
  it('draws the Number field as the app does', () => {
    expect(entry('field-number')).toContain(`d="${FIELD_NUMBER}"`)
  })
  it('draws the Date field as the app does', () => {
    expect(SHAPE).toContain(`const DATE_GLYPH = <path transform="${CALENDAR.transform}" d="${CALENDAR.d}" />`)
  })
  it('crops the chip’s tag as the app does', () => {
    expect(SHAPE).toContain(`viewBox="${TAG_CROP}"`)
  })
})

describe("the app's icons", () => {
  it('draws Play, Search and Edit as the app’s Fluent set does', () => {
    expect(PLAY.d).toBe(fluent('play', PLAY, 'filled'))
    expect(SEARCH_ICON.d).toBe(fluent('search', SEARCH_ICON, 'regular'))
    expect(EDIT.d).toBe(fluent('edit', EDIT, 'regular'))
  })
})
