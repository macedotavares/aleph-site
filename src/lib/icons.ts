// The app's interface icons the drawings use: Fluent UI System Icons, as the
// app ships them (`packages/desktop/src/assets/icons/fluent-icons.ts`), each
// with its box. `test/glyphs.test.ts` holds each equal to the app's.

export interface IconDrawing {
  /** The square box the path is drawn in. */
  size: number
  d: string
}

/** play, 16, filled: the drawings' Play button. */
export const PLAY: IconDrawing = { size: 16, d: 'M6.24 2.2A1.5 1.5 0 0 0 4 3.5v9a1.5 1.5 0 0 0 2.24 1.3l8-4.5a1.5 1.5 0 0 0 0-2.6z' }

/** search, 20, regular: the phone's Search button. */
export const SEARCH_ICON: IconDrawing = {
  size: 20,
  d: 'M13.73 14.44a6.5 6.5 0 1 1 .7-.7l3.42 3.4a.5.5 0 0 1-.63.77l-.07-.06zm-.71-.71A5.5 5.5 0 0 0 15 9.5a5.5 5.5 0 1 0-1.98 4.23',
}

/** edit, 16, regular: the phone's Capture button. */
export const EDIT: IconDrawing = {
  size: 16,
  d: 'M14.24 1.76a2.6 2.6 0 0 0-3.71 0L2.66 9.64q-.57.57-.78 1.35l-.86 3.39a.5.5 0 0 0 .6.6l3.39-.86q.78-.21 1.35-.78l7.88-7.87a2.6 2.6 0 0 0 0-3.7m-3 .71a1.62 1.62 0 1 1 2.29 2.3l-.78.77-2.3-2.29zM9.75 3.96l2.3 2.29-6.4 6.39q-.37.37-.89.5l-2.57.67.66-2.57q.14-.52.51-.9z',
}

/**
 * The Play button's other face while a demo plays: a rounded square, Fluent's
 * stop at its 16 px size. The app ships no stop icon, so this one is drawn here.
 */
export const STOP: IconDrawing = { size: 16, d: 'M4.5 3h7A1.5 1.5 0 0 1 13 4.5v7a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 11.5v-7A1.5 1.5 0 0 1 4.5 3' }
