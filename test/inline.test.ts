// A row's text as the page draws it (docs/plans/website.md, decisions 17 and
// 18): each emphasis, code, both link kinds, escaping, and the numbers its
// macros name, filled from the facts and formatted as the copy guide asks.

import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { beforeAll, describe, expect, it } from 'vitest'
import Inline from '../src/components/Inline.astro'
import type { Block, Piece } from '../src/lib/cms-types.ts'
import { fillMacros, formatFact, pageUsesFacts } from '../src/lib/facts.ts'
import { pageHref } from '../src/lib/routes.ts'

let container: AstroContainer
beforeAll(async () => {
  container = await AstroContainer.create()
})

const render = (pieces: Piece[]) => container.renderToString(Inline, { props: { pieces } })
const text = (t: string, em: Piece['em'] = []): Piece => ({ kind: 'text', text: t, em })

describe('a row’s pieces as HTML', () => {
  it('draws plain text as text', async () => {
    expect(await render([text('Every line is a node.')])).toBe('Every line is a node.')
  })

  it.each([
    ['bold', 'strong'],
    ['italic', 'em'],
    ['underline', 'u'],
    ['strike', 's'],
    ['highlight', 'mark'],
  ] as const)('draws %s as <%s>', async (emphasis, tag) => {
    expect(await render([text('a '), text('word', [emphasis]), text(' here')])).toBe(`a <${tag}>word</${tag}> here`)
  })

  it('nests the emphasis a piece carries, in the export’s order', async () => {
    expect(await render([text('both', ['bold', 'italic'])])).toBe('<strong><em>both</em></strong>')
  })

  it('draws inline code as <code>', async () => {
    expect(await render([text('Run '), { kind: 'code', text: 'pnpm install', em: [] }])).toBe('Run <code>pnpm install</code>')
  })

  it('draws a link elsewhere as it is', async () => {
    const html = await render([{ kind: 'link', to: 'https://obsidian.md', label: 'Obsidian', internal: false, em: [] }])
    expect(html).toBe('<a href="https://obsidian.md">Obsidian</a>')
  })

  it('draws a link to a page of the site at the page’s address, with its anchor', async () => {
    const html = await render([{ kind: 'link', to: '/what-it-does#one-node-many-places', label: 'One node', internal: true, em: [] }])
    expect(html).toBe(`<a href="${pageHref('/what-it-does')}#one-node-many-places">One node</a>`)
    expect(await render([{ kind: 'link', to: '/try-aleph', label: 'Try', internal: true, em: [] }])).toBe(`<a href="${pageHref('/try-aleph')}">Try</a>`)
  })

  it('keeps a link’s emphasis inside it', async () => {
    const html = await render([{ kind: 'link', to: 'https://logseq.com', label: 'Logseq', internal: false, em: ['bold'] }])
    expect(html).toBe('<a href="https://logseq.com"><strong>Logseq</strong></a>')
  })

  it('escapes markup in the text: nothing is written as HTML', async () => {
    const html = await render([text('<img src=x onerror=alert(1)> & <b>')])
    expect(html).toBe('&lt;img src=x onerror=alert(1)&gt; &amp; &lt;b&gt;')
  })

  it('fills a macro from the facts', async () => {
    const html = await render([text('It has taken {{{commits}}} commits since {{{firstCommit}}}.')])
    expect(html).toMatch(/^It has taken [\d,]+ commits since \d{1,2} [A-Z][a-z]+ 20\d\d\.$/)
  })

  it('stops on a macro the facts don’t hold', async () => {
    await expect(render([text('{{{nonsense}}} commits')])).rejects.toThrow(/nonsense/)
  })
})

describe('the numbers the text states', () => {
  const facts = { commits: 2011, firstCommit: '2026-03-12', asOf: '2026-11-21', label: 'plain', commitsByMonth: [{ month: '2026-03', commits: 46 }] }

  it('writes a count with its thousands comma', () => {
    expect(formatFact('commits', facts)).toBe('2,011')
    expect(fillMacros('{{{commits}}} commits', facts)).toBe('2,011 commits')
  })

  it('writes a day as the copy guide does', () => {
    expect(fillMacros('Since {{{firstCommit}}}, as of {{{asOf}}}.', facts)).toBe('Since 12 March 2026, as of 21 November 2026.')
  })

  it('keeps a text that is no date as it is', () => {
    expect(formatFact('label', facts)).toBe('plain')
  })

  it('leaves text with no macro as it is, braces and all', () => {
    expect(fillMacros('{{ two }} {one}', facts)).toBe('{{ two }} {one}')
  })

  it('throws on an unknown name, naming it', () => {
    expect(() => fillMacros('{{{nonsense}}}', facts)).toThrow(/nonsense/)
  })

  it('finds the pages that state a number', () => {
    const row = (t: string, children: Block[] = []): Block => ({ kind: 'row', pieces: [text(t)], note: '', children })
    const page = (blocks: Block[]) => ({ title: 'T', route: '/t', note: '', sections: [{ title: 'S', slug: 's', note: '', blocks }] })
    expect(pageUsesFacts(page([row('No numbers here.')]))).toBe(false)
    expect(pageUsesFacts(page([row('{{{commits}}} of them.')]))).toBe(true)
    expect(pageUsesFacts(page([row('Outer', [row('Inner {{{commits}}}')])]))).toBe(true)
    const table: Block = { kind: 'table', header: [[text('A')]], rows: [[[text('{{{commits}}}')]]], note: '' }
    expect(pageUsesFacts(page([table]))).toBe(true)
  })
})
