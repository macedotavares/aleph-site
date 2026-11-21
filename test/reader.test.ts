// The export of the fixture workspace (docs/plans/website.md, Part 2,
// decisions 15 to 17): the pages it gives, and what it never lets out.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Emphasis } from '@aleph/shared'
import { describe, expect, it } from 'vitest'
import { CMS_NODE_ID, TAGS } from '../site.config.ts'
import type { Cms, Piece } from '../src/lib/cms-types.ts'
import { exportCms } from '../scripts/cms-export.ts'
import { readWorkspace } from '../scripts/read-workspace.ts'
import { FIXTURE } from './source.ts'

const t = (text: string, em: Emphasis[] = []): Piece => ({ kind: 'text', text, em })
const row = (text: string, children: Cms['pages'][number]['sections'][number]['blocks'] = [], note = '') => ({
  kind: 'row' as const,
  pieces: [t(text)],
  note,
  children,
})

const EXPECTED: Cms = {
  pages: [
    {
      title: 'Harbour Notes',
      route: '/',
      note: 'A notebook for the harbour, kept in plain text.',
      sections: [
        {
          title: 'What it is',
          slug: 'what-it-is',
          note: 'The short answer first.',
          blocks: [
            {
              kind: 'row',
              pieces: [
                t('A '),
                t('bold', ['bold']),
                t(' claim, an '),
                t('italic', ['italic']),
                t(' aside, '),
                { kind: 'code', text: 'a_code', em: [] },
                t(', a '),
                { kind: 'link', to: 'https://example.org/tide', label: 'tide table', internal: false, em: [] },
                t(', '),
                { kind: 'link', to: '/about-the-harbour#where-it-starts', label: 'where it starts', internal: true, em: [] },
                // The link to a node outside the CMS: its label, as text.
                t(', and a note kept elsewhere.'),
              ],
              note: 'A quieter line under it.',
              children: [row('A child item', [row('A grandchild item')])],
            },
            // A tagged row filed in the Library, by its link line.
            row('Gulls follow the boats in'),
            // A `[[ref:…]]` line: a row whose text is the link.
            {
              kind: 'row',
              pieces: [{ kind: 'link', to: '/about-the-harbour#where-it-starts', label: 'The first boat left at dawn.', internal: true, em: [] }],
              note: '',
              children: [],
            },
            // A file link inside running text: its label.
            row('The chart is in the harbour chart.'),
          ],
        },
        {
          title: 'Pieces of the page',
          slug: 'pieces-of-the-page',
          note: '',
          blocks: [
            {
              kind: 'table',
              header: [[t('Boat')], [t('Crew')]],
              rows: [
                [[t('Heron')], [t('Four', ['bold'])]],
                [[t('Petrel')], [t('Unclear')]],
              ],
              note: 'Checked on 1 November 2026.',
            },
            { kind: 'insert', name: 'Outline window', alt: 'A window with a page of rows.' },
            { kind: 'image', file: 'pic.png', alt: 'A small grey square.' },
          ],
        },
        {
          title: 'Kinds of rows',
          slug: 'kinds-of-rows',
          note: '',
          // The search node is left out, and so is the section's placement inside itself.
          blocks: [
            { kind: 'code', language: 'python', text: 'def tide(hour):\n    return hour % 12' },
            { kind: 'quote', pieces: [t('The sea keeps its own hours.')] },
          ],
        },
        // The #rascunho section is left out, with what it holds.
      ],
    },
    {
      title: 'About the Harbour',
      route: '/about-the-harbour',
      note: '',
      sections: [
        { title: 'Where it starts', slug: 'where-it-starts', note: '', blocks: [row('The first boat left at dawn.')] },
        { title: 'Where it starts', slug: 'where-it-starts-2', note: '', blocks: [] },
      ],
    },
  ],
}

describe('the CMS export', () => {
  const result = exportCms(readWorkspace(FIXTURE), CMS_NODE_ID, TAGS)
  const out = JSON.stringify(result.cms)

  it("gives the fixture's pages", () => {
    expect(result.errors).toEqual([])
    expect(result.cms).toEqual(EXPECTED)
    expect(result.images).toEqual([{ source: 'assets/pic.png', file: 'pic.png' }])
    expect(result.inserts).toEqual(['Outline window'])
  })

  it('leaves out the draft, with everything under it', () => {
    const library = readFileSync(join(FIXTURE, 'library/2026-11.org'), 'utf8')
    expect(library).toContain("The lighthouse keeper's diary stays in the workspace.")
    expect(out).not.toContain('lighthouse')
    expect(out).not.toContain('Notes not ready')
    expect(result.warnings).toContain('1 draft (#rascunho) left out.')
  })

  it("keeps nothing of a node outside the CMS but the label the row shows", () => {
    expect(out).not.toContain('Marsh ledger')
    expect(out).not.toContain('Quillon')
    expect(out).not.toContain('forty shillings')
    expect(out).not.toContain('01a1f000-0000-7000-8000-000000000090')
    expect(out).toContain('a note kept elsewhere')
  })

  it('warns of each link to a node outside CMS, with the label it publishes', () => {
    const warned = result.warnings.filter((w) => w.includes('a link to a node outside CMS'))
    expect(warned).toEqual([
      '"A bold claim, an italic aside, a_code, a tide table, where it starts, and a note kept elsewhere.": a link to a node outside CMS publishes its label as text: a note kept elsewhere',
    ])
  })

  it('writes no workspace id, and nothing from outside the CMS node', () => {
    expect(out).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
    expect(out).not.toContain('id:')
    expect(out).not.toContain('\u0000')
    for (const outside of ["Ana's reading list", 'Website', 'CMS', 'rascunho', 'Header', 'First', 'Second']) {
      expect(out).not.toContain(`"${outside}"`)
    }
  })

  it('leaves out a search node with a warning, and reads a node placed inside itself once', () => {
    expect(out).not.toContain('gull"')
    expect(out).not.toContain('Every row about gulls')
    expect(result.warnings).toContain('A search node ("Every row about gulls") is left out: the site shows no search results.')
    expect(result.warnings).toContain('"Kinds of rows" is placed inside itself; read once.')
    expect(result.warnings).toContain(`A file link ("the harbour chart") inside a row's text shows as its label.`)
  })

  it('stops on a CMS node the workspace lacks', () => {
    const missing = exportCms(readWorkspace(FIXTURE), '01a1f000-0000-7000-8000-0000000000ff', TAGS)
    expect(missing.cms).toEqual({ pages: [] })
    expect(missing.errors).toHaveLength(1)
  })

  it('stops on a file of another kind named as an image', () => {
    const blocks = readWorkspace(FIXTURE).map((b) =>
      b.id === '01a1f000-0000-7000-8000-000000000021' ? { ...b, content: '[[file:assets/movie.gif][movie.gif]]' } : b,
    )
    const r = exportCms(blocks, CMS_NODE_ID, TAGS)
    expect(r.errors).toEqual(['The row "movie.gif" names assets/movie.gif: the site takes PNG, JPEG and WebP images from assets/.'])
  })
})
