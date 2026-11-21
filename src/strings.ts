// The site's fixed strings, written to docs/voice-and-words.md. The product's
// name comes from `site.config.ts`, the one place it is written.

import { SITE_NAME } from '../site.config.ts'

export const strings = {
  skipToContent: 'Skip to content',
  numbersAsOf: (date: string) => `Numbers as of ${date}.`,
  codeOnGitHub: 'The code is on GitHub',
  licence: 'GPL-3.0',
  navLabel: 'Pages',
  homeLink: `${SITE_NAME}, home`,
  pageTitle: (title: string) => (title === SITE_NAME ? title : `${title} · ${SITE_NAME}`),
} as const
