// What the site reads from the workspace's CMS node, as the export writes
// it to `content/cms.json` (docs/plans/website.md, decisions 15 to 17).
// Links are resolved to the site's routes: no workspace id is kept.

import type { Emphasis } from '@aleph/shared'

export type Piece =
  | { kind: 'text'; text: string; em: Emphasis[] }
  | { kind: 'code'; text: string; em: Emphasis[] }
  | { kind: 'link'; to: string; label: string; internal: boolean; em: Emphasis[] }

export type Block =
  | { kind: 'row'; pieces: Piece[]; note: string; children: Block[] }
  | { kind: 'image'; file: string; alt: string }
  | { kind: 'insert'; name: string; alt: string }
  | { kind: 'table'; header: Piece[][]; rows: Piece[][][]; note: string }
  | { kind: 'code'; language: string | null; text: string }
  | { kind: 'quote'; pieces: Piece[] }

export interface Section {
  title: string
  slug: string
  note: string
  blocks: Block[]
}

export interface Page {
  title: string
  route: string
  note: string
  sections: Section[]
}

export interface Cms {
  pages: Page[]
}
