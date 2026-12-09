// The site's icon: the mark, as a file of its own (docs/plans/website.md,
// Part 5). A browser draws it outside the page, where tokens.css can't reach,
// so this endpoint writes the file at build from the mark's tokens, and no
// geometry or colour is written a second time. Where the caret crosses the
// halo it multiplies in a light tab and screens in a dark one, as the mark
// does on the page.

import type { APIRoute } from 'astro'
import tokens from '../styles/tokens.css?raw'
import { present } from '@aleph/shared'

/** Every value `--name` is given in tokens.css, in order of appearance. */
const values = (name: string): string[] => [...tokens.matchAll(new RegExp(`${name}:\\s*([^;]+);`, 'g'))].map((m) => present(m[1]).trim())
const token = (name: string): string => {
  const found = values(name)[0] as string | undefined
  if (found === undefined) throw new Error(`tokens.css declares no ${name}.`)
  return found
}

export const GET: APIRoute = () => {
  const [light, dark] = values('--mark-overlap-blend')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="186 200 620 622">
  <defs>
    <linearGradient id="halo" x1="0.1464" y1="0.1464" x2="0.8536" y2="0.8536">
      <stop offset="0" stop-color="${token('--mark-halo-start')}"/>
      <stop offset="1" stop-color="${token('--mark-halo-end')}"/>
    </linearGradient>
    <linearGradient id="caret" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${token('--mark-caret-start')}"/>
      <stop offset="1" stop-color="${token('--mark-caret-end')}"/>
    </linearGradient>
  </defs>
  <style>.caret{mix-blend-mode:${light}}@media (prefers-color-scheme:dark){.caret{mix-blend-mode:${dark}}}</style>
  <circle cx="${token('--mark-cx')}" cy="${token('--mark-cy')}" r="${token('--mark-halo-r')}" fill="url(#halo)"/>
  <circle cx="${token('--mark-cx')}" cy="${token('--mark-cy')}" r="${token('--mark-bullet-r')}" fill="${token('--mark-bullet')}"/>
  <rect class="caret" x="${token('--mark-caret-x')}" y="${token('--mark-caret-y')}" width="${token('--mark-caret-w')}" height="${token('--mark-caret-h')}" rx="${token('--mark-caret-r')}" fill="url(#caret)"/>
</svg>
`
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } })
}
