// The workspace's CMS node as the site's pages (docs/plans/website.md,
// decisions 15 to 17): a pure function from the parsed blocks to what the
// export writes. This is the one path by which text leaves the workspace,
// so it reads only what sits under the CMS node, and of a link to anything
// else it keeps the label the row shows, never the id.
//
// - A child of the CMS node is a page, a child of a page a section, a child
//   of a section a block; a row's children are a list under it.
// - A link line `[[id:X]]` is node X, with its children from its home; a
//   `[[ref:X]]` line is a row whose text is the link. A node placed inside
//   itself is read once.
// - A `#rascunho` node and everything under it is left out, and so is a
//   search node (with a warning), and the fields a row holds.

import type { OrgBlock } from '@aleph/org'
import { parseSolePlacementHeading } from '@aleph/org'
import { inlineFormulaText, linkPieces, present, type Emphasis, type LinkPiece } from '@aleph/shared'
import type { Block, Cms, Page, Piece, Section } from '../src/lib/cms-types.ts'
import { uniqueSlugs } from './slug.ts'

export interface ExportTags {
  insert: string
  table: string
  draft: string
}

/** An image the export copies: its path in the workspace, and its name in `content/media/`. */
export interface ImageRef {
  source: string
  file: string
}

export interface ExportResult {
  cms: Cms
  images: ImageRef[]
  /** Each insert's name, in the order the pages hold them. */
  inserts: string[]
  warnings: string[]
  /** What stops the export: the CMS node missing, a file of another kind. */
  errors: string[]
}

/** A heading of the parsed workspace with the headings under it. */
interface Heading {
  block: OrgBlock
  children: Heading[]
}

/** What a heading under the CMS reads as once its placement is followed. */
interface Node {
  id: string | null
  content: string
  /** The row's text, read; a `[[ref:…]]` line's is its one link. */
  raw: LinkPiece[]
  note: string
  tags: string[]
  kind: string | null
  codeHeader: string | null
  children: Heading[]
}

/** Kinds that hold a field's or a tag's parts, never a row of the page: left out without a word. */
const FIELD_KINDS = new Set(['value', 'fields', 'options', 'template'])
/** Kinds whose rows a query finds: the export can't know them, so they are left out with a warning. */
const QUERY_KINDS = new Set(['search', 'trail'])

const IMAGE = /^assets\/([^/\\]+\.(?:png|jpe?g|webp))$/i

/** A placeholder for a link to a node, resolved once every page is known; never written. */
const PENDING = '\u0000id:'

function tree(blocks: readonly OrgBlock[]): { homes: Map<string, Heading> } {
  const homes = new Map<string, Heading>()
  const stack: Heading[] = []
  const roots: Heading[] = []
  for (const block of blocks) {
    const heading: Heading = { block, children: [] }
    while (stack.length > 0 && present(stack.at(-1)).block.level >= block.level) stack.pop()
    ;(stack.at(-1)?.children ?? roots).push(heading)
    stack.push(heading)
    if (block.id !== null && !homes.has(block.id)) homes.set(block.id, heading)
  }
  return { homes }
}

const sameEm = (a: readonly Emphasis[], b: readonly Emphasis[]) => a.length === b.length && a.every((e, i) => e === b[i])

/** The pieces with neighbouring text of the same emphasis joined. */
function joined(pieces: Piece[]): Piece[] {
  const out: Piece[] = []
  for (const p of pieces) {
    const last = out.at(-1)
    if (p.kind === 'text' && last?.kind === 'text' && sameEm(last.em, p.em)) out[out.length - 1] = { ...last, text: last.text + p.text }
    else out.push(p)
  }
  return out
}

/** A row's text as plain text: links by their labels, a formula in a sentence as its text. */
function plain(raw: readonly LinkPiece[]): string {
  return raw.map((p) => (p.kind === 'text' || p.kind === 'code' ? p.text : p.kind === 'formula' ? inlineFormulaText(p.body) : p.label)).join('')
}

export function exportCms(blocks: readonly OrgBlock[], cmsId: string, tags: ExportTags): ExportResult {
  const { homes } = tree(blocks)
  const warnings: string[] = []
  const errors: string[] = []
  const images: ImageRef[] = []
  const inserts: string[] = []
  /** Where each node the export holds is on the site: its page's route, at its section's anchor. */
  const targets = new Map<string, string>()
  let draftsLeftOut = 0
  /** The links in titles and insert names, checked once every page is known. */
  const titleLinks: Array<{ row: string; id: string; label: string }> = []
  const titled = (raw: readonly LinkPiece[]): string => {
    const text = plain(raw).trim()
    for (const p of raw) if (p.kind === 'link') titleLinks.push({ row: text, id: p.id, label: p.label })
    return text
  }

  const cms = homes.get(cmsId)
  if (cms === undefined) {
    errors.push(`The CMS node (${cmsId}) isn't in the workspace.`)
    return { cms: { pages: [] }, images, inserts, warnings, errors }
  }

  /** A heading under the CMS as the node it is, or null when it is left out. */
  function resolve(heading: Heading, ancestors: ReadonlySet<string>): Node | null {
    const b = heading.block
    let node: Node
    const sole = b.id === null ? parseSolePlacementHeading(b.content) : null
    if (sole !== null) {
      if (heading.children.length > 0) warnings.push(`Rows under a link line to "${sole.label}" are left out: a placement shows its node's own rows.`)
      if (sole.isReference) {
        node = { id: null, content: b.content, raw: [{ kind: 'link', id: sole.uuid, label: sole.label, em: [] }], note: '', tags: [], kind: null, codeHeader: null, children: [] }
      } else {
        const home = homes.get(sole.uuid)
        if (home === undefined) {
          warnings.push(`A link line to "${sole.label}" names a node the workspace doesn't hold; left out.`)
          return null
        }
        node = fromHeading(home)
      }
    } else {
      node = fromHeading(heading)
    }
    if (node.tags.includes(tags.draft)) {
      draftsLeftOut++
      return null
    }
    if (node.kind !== null && FIELD_KINDS.has(node.kind)) return null
    if (node.kind !== null && QUERY_KINDS.has(node.kind)) {
      warnings.push(`A search node ("${plain(node.raw)}") is left out: the site shows no search results.`)
      return null
    }
    if (node.id !== null && ancestors.has(node.id)) {
      warnings.push(`"${plain(node.raw)}" is placed inside itself; read once.`)
      return null
    }
    return node
  }

  function fromHeading(h: Heading): Node {
    const b = h.block
    return {
      id: b.id,
      content: b.content,
      raw: b.kind === 'code' ? [] : linkPieces(b.content),
      note: b.note,
      tags: b.tags,
      kind: b.kind,
      codeHeader: b.codeHeader,
      children: h.children,
    }
  }

  const within = (ancestors: ReadonlySet<string>, node: Node): ReadonlySet<string> =>
    node.id === null ? ancestors : new Set([...ancestors, node.id])

  function each(headings: readonly Heading[], ancestors: ReadonlySet<string>, visit: (node: Node) => void) {
    for (const h of headings) {
      const node = resolve(h, ancestors)
      if (node !== null) visit(node)
    }
  }

  /** A row's pieces, links to nodes held as placeholders until every page is known. */
  function pieces(raw: readonly LinkPiece[]): Piece[] {
    return raw.map((p): Piece => {
      if (p.kind === 'text') return { kind: 'text', text: p.text, em: [...p.em] }
      if (p.kind === 'code') return { kind: 'code', text: p.text, em: [...p.em] }
      if (p.kind === 'web') return { kind: 'link', to: p.href, label: p.label, internal: false, em: [...p.em] }
      if (p.kind === 'file') {
        warnings.push(`A file link ("${p.label}") inside a row's text shows as its label.`)
        return { kind: 'text', text: p.label, em: [...p.em] }
      }
      // The website works no formula out: one in a sentence shows as its text.
      if (p.kind === 'formula') return { kind: 'text', text: inlineFormulaText(p.body), em: [...p.em] }
      return { kind: 'link', to: PENDING + p.id, label: p.label, internal: true, em: [...p.em] }
    })
  }

  function block(node: Node, ancestors: ReadonlySet<string>, at: string): Block | null {
    if (node.id !== null && !targets.has(node.id)) targets.set(node.id, at)
    const inner = within(ancestors, node)
    if (node.kind === 'code') {
      const language = node.codeHeader?.trim().split(/\s+/)[0] ?? ''
      return { kind: 'code', language: language === '' ? null : language, text: node.content }
    }
    if (node.kind === 'quote') return { kind: 'quote', pieces: pieces(node.raw) }
    if (node.tags.includes(tags.insert)) {
      const name = titled(node.raw)
      inserts.push(name)
      return { kind: 'insert', name, alt: node.note }
    }
    if (node.tags.includes(tags.table)) {
      const lines: Piece[][][] = []
      each(node.children, inner, (row) => {
        if (row.id !== null && !targets.has(row.id)) targets.set(row.id, at)
        const cells: Piece[][] = []
        each(row.children, within(inner, row), (cell) => {
          if (cell.id !== null && !targets.has(cell.id)) targets.set(cell.id, at)
          cells.push(pieces(cell.raw))
        })
        lines.push(cells)
      })
      return { kind: 'table', header: lines[0] ?? [], rows: lines.slice(1), note: node.note }
    }
    const shown = node.raw.filter((p) => !(p.kind === 'text' && p.text.trim() === ''))
    const only = shown.length === 1 ? shown[0] : undefined
    if (only?.kind === 'file') {
      const path = only.path
      const image = IMAGE.exec(path)
      if (image === null) {
        errors.push(`The row "${only.label}" names ${path}: the site takes PNG, JPEG and WebP images from assets/.`)
        return null
      }
      const file = present(image[1])
      if (!images.some((i) => i.source === path)) images.push({ source: path, file })
      return { kind: 'image', file, alt: node.note }
    }
    const children: Block[] = []
    each(node.children, inner, (child) => {
      const b = block(child, inner, at)
      if (b !== null) children.push(b)
    })
    return { kind: 'row', pieces: pieces(node.raw), note: node.note, children }
  }

  const pages: Page[] = []
  const routeOf = uniqueSlugs('page')
  const top = new Set([cmsId])
  each(cms.children, top, (pageNode) => {
    const title = titled(pageNode.raw)
    const route = pages.length === 0 ? '/' : `/${routeOf(title)}`
    if (pageNode.id !== null && !targets.has(pageNode.id)) targets.set(pageNode.id, route)
    const inPage = within(top, pageNode)
    const anchorOf = uniqueSlugs('section')
    const sections: Section[] = []
    each(pageNode.children, inPage, (sectionNode) => {
      const heading = titled(sectionNode.raw)
      const anchor = anchorOf(heading)
      const at = `${route}#${anchor}`
      if (sectionNode.id !== null && !targets.has(sectionNode.id)) targets.set(sectionNode.id, at)
      const inSection = within(inPage, sectionNode)
      const blocks: Block[] = []
      each(sectionNode.children, inSection, (child) => {
        const b = block(child, inSection, at)
        if (b !== null) blocks.push(b)
      })
      sections.push({ title: heading, slug: anchor, note: sectionNode.note, blocks })
    })
    pages.push({ title, route, note: pageNode.note, sections })
  })

  if (draftsLeftOut > 0) warnings.push(`${draftsLeftOut} ${draftsLeftOut === 1 ? 'draft' : 'drafts'} (#${tags.draft}) left out.`)

  // Each link to a node: to its place on the site when the export holds it,
  // else its label as text, so no outside id leaves the workspace.
  const outside = (row: string, label: string) =>
    warnings.push(`"${row}": a link to a node outside CMS publishes its label as text: ${label}`)
  /** A row's text as it reads before its links settle, to name it in a warning. */
  const named = (list: readonly Piece[]) => list.map((p) => (p.kind === 'link' ? p.label : p.text)).join('').trim()
  const settle = (list: Piece[]): Piece[] =>
    joined(
      list.map((p): Piece => {
        if (p.kind !== 'link' || !p.to.startsWith(PENDING)) return p
        const to = targets.get(p.to.slice(PENDING.length))
        if (to !== undefined) return { ...p, to }
        outside(named(list), p.label)
        return { kind: 'text', text: p.label, em: p.em }
      }),
    )
  const settleBlock = (b: Block): Block => {
    if (b.kind === 'row') return { ...b, pieces: settle(b.pieces), children: b.children.map(settleBlock) }
    if (b.kind === 'quote') return { ...b, pieces: settle(b.pieces) }
    if (b.kind === 'table') return { ...b, header: b.header.map(settle), rows: b.rows.map((r) => r.map(settle)) }
    return b
  }
  // A title or an insert's name is plain text: a link in it to a node outside CMS is named too.
  for (const { row, id, label } of titleLinks) if (!targets.has(id)) outside(row, label)
  for (const page of pages) for (const section of page.sections) section.blocks = section.blocks.map(settleBlock)

  return { cms: { pages }, images, inserts, warnings, errors }
}
