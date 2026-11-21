import type { Glyph } from './glyphs.ts'

/** A row of a drawn outline: its text, its bullet, and the rows under it. */
export interface OutlineRowData {
  text: string
  glyph?: Glyph
  /** Closed, with more inside: drawn with the halo, its rows hidden. */
  halo?: boolean
  children?: OutlineRowData[]
}
