// The app's bullet glyphs, each in a 16 × 16 box, as `BulletShape.tsx` draws
// them; `test/glyphs.test.ts` holds each equal to the app's text.

/** The dot: every node's bullet. */
export const DOT = { cx: 8, cy: 8, r: 3 } as const

/** The disc behind a bullet whose node holds more inside. */
export const HALO = { cx: 8, cy: 8, r: 8 } as const

/** A tag's bullet, and its chip's glyph. */
export const TAG =
  'M10.071 4a2 2 0 0 1 2 2v2.121a2 2 0 0 1-.586 1.414L8.95 12.071a2 2 0 0 1-2.828 0L3.999 9.949a2 2 0 0 1 0-2.828l2.537-2.535A2 2 0 0 1 7.95 4zM7.851 5.005a1 1 0 0 0-.608.288L4.707 7.828a1 1 0 0 0 0 1.414l2.122 2.122.075.068a1 1 0 0 0 1.263 0l.076-.068 2.535-2.536a1 1 0 0 0 .293-.707V6a1 1 0 0 0-1-1H7.95zM9.25 6a.75.75 0 1 1 0 1.5a.75.75 0 0 1 0-1.5'

/** A search node's bullet. */
export const SEARCH =
  'M8 4a4 4 0 0 1 3.158 6.451l1.48 1.48a.5.5 0 0 1-.707.708l-1.48-1.48A4 4 0 1 1 8 4m0 1a3 3 0 1 0 0 6a3 3 0 0 0 0-6'

export type Glyph = 'dot' | 'tag' | 'search'
