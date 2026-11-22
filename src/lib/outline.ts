import type { Glyph } from './glyphs.ts'

/** A field of a drawn row, as the app's property table shows it: its name and its values. */
export interface FieldData {
  name: string
  glyph: Extract<Glyph, 'field-free' | 'field-number'>
  values: string[]
}

/** A row of a drawn outline: its text, its bullet, and the rows under it. */
export interface OutlineRowData {
  text: string
  glyph?: Glyph
  /** Closed, with more inside: drawn with the halo, its rows hidden. */
  halo?: boolean
  /** Its tags, drawn as chips after its text, by name. */
  tags?: string[]
  /** Its fields, in a table under its text. */
  fields?: FieldData[]
  /** The caret stands at the end of its text. */
  caret?: boolean
  /** Text a demo types at the end of the row, a character a step; empty until it plays. */
  typed?: string
  /** Faded: a capture the phone holds that the Mac hasn't filed yet. */
  pending?: boolean
  /** The name a demo finds the row by (`data-row`). */
  name?: string
  children?: OutlineRowData[]
}
