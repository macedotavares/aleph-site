// The numbers the text states, filled from `content/facts.json` (docs/plans/
// website.md, decision 18). A number in the CMS is an Org macro,
// `{{{commits}}}`; the build fills it, formatted per the copy guide: counts
// with a thousands comma ("2,011"), dates as "12 March 2026". A name the
// facts don't hold stops the build.

import raw from '../../content/facts.json'
import type { Block, Page, Piece } from './cms-types.ts'

export type Facts = Record<string, unknown>

export const FACTS: Facts = raw

const MACRO = /\{\{\{(\w+)\}\}\}/g
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/

/** A day as the copy guide writes it: "12 March 2026". */
export function formatDay(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))
}

/** One fact as the text shows it. */
export function formatFact(name: string, facts: Facts = FACTS): string {
  const value = facts[name]
  if (typeof value === 'number') return new Intl.NumberFormat('en-GB').format(value)
  if (typeof value === 'string') return ISO_DAY.test(value) ? formatDay(value) : value
  throw new Error(`The text names the number {{{${name}}}}, which content/facts.json doesn't hold.`)
}

/** Text with its macros filled. */
export function fillMacros(text: string, facts: Facts = FACTS): string {
  return text.replace(MACRO, (_, name: string) => formatFact(name, facts))
}

const piecesUse = (pieces: readonly Piece[]) => pieces.some((p) => p.kind !== 'code' && new RegExp(MACRO.source).test(p.kind === 'link' ? p.label : p.text))

function blockUses(block: Block): boolean {
  switch (block.kind) {
    case 'row':
      return piecesUse(block.pieces) || block.children.some(blockUses)
    case 'quote':
      return piecesUse(block.pieces)
    case 'table':
      return [...block.header, ...block.rows.flat()].some(piecesUse)
    default:
      return false
  }
}

/** Whether a page states a number, so that it ends with its "as of" line. */
export const pageUsesFacts = (page: Page): boolean => page.sections.some((section) => section.blocks.some(blockUses))
