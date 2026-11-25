// The app's bullet glyphs, each in a 16 × 16 box, as `BulletShape.tsx` draws
// them; `test/glyphs.test.ts` holds each equal to the app's text. The phone's
// one glyph of its own comes last.

/** The dot: every node's bullet. */
export const DOT = { cx: 8, cy: 8, r: 3 } as const

/** The diamond: a node's bullet on each of its places, once it has two or more. */
export const DIAMOND = { x: 8, y: 4, width: 5.657, height: 5.657, transform: 'rotate(45 8 4)' } as const

/** The disc behind a bullet whose node holds more inside: a round element the size of the glyph's box, as the app draws it (`BulletShape`, `outliner.css`). */
export const HALO = { size: 16, opacity: 0.3 } as const

/** A tag's bullet, and its chip's glyph. */
export const TAG =
  'M10.071 4a2 2 0 0 1 2 2v2.121a2 2 0 0 1-.586 1.414L8.95 12.071a2 2 0 0 1-2.828 0L3.999 9.949a2 2 0 0 1 0-2.828l2.537-2.535A2 2 0 0 1 7.95 4zM7.851 5.005a1 1 0 0 0-.608.288L4.707 7.828a1 1 0 0 0 0 1.414l2.122 2.122.075.068a1 1 0 0 0 1.263 0l.076-.068 2.535-2.536a1 1 0 0 0 .293-.707V6a1 1 0 0 0-1-1H7.95zM9.25 6a.75.75 0 1 1 0 1.5a.75.75 0 0 1 0-1.5'

/** The tag glyph alone, cropped to its shape, as the chip draws it (`TagIcon`). */
export const TAG_CROP = '2.75 3.25 10 10'

/** A search node's bullet. */
export const SEARCH =
  'M8 4a4 4 0 0 1 3.158 6.451l1.48 1.48a.5.5 0 0 1-.707.708l-1.48-1.48A4 4 0 1 1 8 4m0 1a3 3 0 1 0 0 6a3 3 0 0 0 0-6'

/** A Free field's bullet, drawn in 1px lines: a circle's arc behind a square. */
export const FIELD_FREE = {
  arc: 'M9.24 6.5A3 3 0 1 0 6.5 9.24',
  square: { x: 7.75, y: 7.75, width: 5, height: 5, rx: 1.25 },
} as const

/** A Number field's bullet, drawn in 1px lines. */
export const FIELD_NUMBER = 'M6.75 3.5L5 12.5M11 3.5l-1.75 9M4.25 6h8.25M3.5 10h8.25'

/** A Date field's bullet, Fluent's calendar at 12px moved into the box; the phone's Pick a date. */
export const CALENDAR = {
  transform: 'translate(2 2)',
  d: 'M3 5.5a.5.5 0 1 1 1 0a.5.5 0 0 1-1 0M3.5 7a.5.5 0 1 0 0 1a.5.5 0 0 0 0-1M5 5.5a.5.5 0 1 1 1 0a.5.5 0 0 1-1 0M5.5 7a.5.5 0 1 0 0 1a.5.5 0 0 0 0-1M7 5.5a.5.5 0 1 1 1 0a.5.5 0 0 1-1 0m-6-2A2.5 2.5 0 0 1 3.5 1h5A2.5 2.5 0 0 1 11 3.5v5A2.5 2.5 0 0 1 8.5 11h-5A2.5 2.5 0 0 1 1 8.5zM3.5 2a1.5 1.5 0 0 0-1.415 1h7.83A1.5 1.5 0 0 0 8.5 2zM10 4H2v4.5A1.5 1.5 0 0 0 3.5 10h5A1.5 1.5 0 0 0 10 8.5z',
} as const

/**
 * The phone's bullet for a capture the Mac hasn't filed yet: a clock, which
 * the phone draws with the system's symbol (`Bullet.swift`, `.pending`).
 * Drawn here in the box's 1px lines; no path of the app's to hold it to.
 */
export const PENDING = { cx: 8, cy: 8, r: 4.5, hands: 'M8 5.5V8l1.75 1.25' } as const

export type Glyph = 'dot' | 'diamond' | 'tag' | 'search' | 'field-free' | 'field-number' | 'pending'

/** Whether a glyph is drawn in lines: it rests one ink step up, as the app's do (`isLineGlyph`). */
export const isLineGlyph = (glyph: Glyph): boolean => glyph !== 'dot' && glyph !== 'diamond'
