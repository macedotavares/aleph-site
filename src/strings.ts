// The site's fixed strings, written to docs/voice-and-words.md. The product's
// name comes from `site.config.ts`, the one place it is written.

import { SITE_NAME } from '../site.config.ts'

export const strings = {
  skipToContent: 'Skip to content',
  numbersAsOf: (date: string) => `Numbers as of ${date}.`,
  codeOnGitHub: 'The code is on GitHub',
  licence: 'GPL-3.0',
  navLabel: 'Pages',
  /** The first page's link among the pages: its title is the product's name, which the mark beside it already says. */
  navHome: 'Home',
  /** The button that opens the pages on a narrow screen. */
  menuButton: 'Pages',
  homeLink: `${SITE_NAME}, home`,
  /** A table's frame, where its row of notes gives it no caption. */
  tableLabel: 'Table',
  /** The home page's description when the CMS holds no page yet. */
  siteDescription: 'A tool for thought.',
  pageTitle: (title: string) => (title === SITE_NAME ? title : `${title} · ${SITE_NAME}`),
  /** The button under a drawing with a demo. */
  play: 'Play',
  /** Its name to a screen reader: the word it shows, then what the demo does. */
  playDemo: {
    tab: 'Play: Tab moves a row under the one above it',
    type: 'Play: what you type in one place shows in the other',
  },
} as const
