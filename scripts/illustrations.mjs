// Draws the site's illustrations into src/illustrations/, one SVG for each.
// Run: node scripts/illustrations.mjs
//
// A page shows one with ![What it shows](illustrations/blocks "art"). The SVG goes into the page itself,
// so its text is set in the site's own fonts and its colours come from the --ill-* values in
// public/style.css, which change with the theme.
//
// The pictures are built from the app's own parts (rows, bullets, tag chips, clone diamonds, the graph) in
// the app icon's colours, so they read as one set. Every label is measured in the site's fonts before a
// chip is placed after it: a headless browser loads the fonts from node_modules and sets each label as SVG text.
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const OUT = new URL('../src/illustrations/', import.meta.url)
const FONTS = new URL('../node_modules/@fontsource-variable/', import.meta.url)
const W = 480
const H = 320

// Every colour is one of the --ill-* values in public/style.css; `deep` is for text on a tint of `c`.
const v = name => `var(--ill-${name})`
const hue = name => ({ c: v(name), deep: v(`${name}-deep`) })
const t = {
  card: v('card'), edge: v('edge'), ink: v('ink'), muted: v('muted'), guide: v('guide'),
  tint: v('tint'), shadow: v('shadow'), glow: v('glow'),
  teal: hue('teal'), sky: hue('sky'), blue: hue('blue'), violet: hue('violet'),
  orchid: hue('orchid'), magenta: hue('magenta'), coral: hue('coral'),
}

const FAMILY = {
  sans: "'Geist Variable', system-ui, sans-serif",
  serif: "'Source Serif 4 Variable', Georgia, serif",
  mono: "'Geist Mono Variable', ui-monospace, Menlo, monospace",
}
const FONT_VAR = { sans: 'var(--font)', serif: 'var(--title)', mono: 'var(--mono)' }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

// Widths come from the browser on the second pass; the first pass records what is asked for.
let widths = null
const asked = new Map()
function width(s, { size = 12.5, weight = 400, font = 'sans', italic = false, spacing = 0 } = {}) {
  const key = JSON.stringify([s, size, weight, font, italic])
  if (!widths) {
    asked.set(key, { s, size, weight, font, italic })
    return s.length * size * 0.5
  }
  return widths.get(key) + spacing * s.length
}

function text(x, y, s, { size = 12.5, fill, weight = 400, font = 'sans', italic = false, anchor = 'start', spacing } = {}) {
  width(s, { size, weight, font, italic })
  const style = `font-family:${FONT_VAR[font]};fill:${fill}`
  return `<text xml:space="preserve" x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" style="${style}"${italic ? ' font-style="italic"' : ''}${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}${spacing ? ` letter-spacing="${spacing}"` : ''}>${esc(s)}</text>`
}

// Paint goes in a style attribute, since only CSS reads var().
const paint = o => `style="${Object.entries(o).map(([k, val]) => `${k}:${val}`).join(';')}"`

const card = (id, x, y, w, h) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${paint({ fill: t.card, stroke: t.edge })} filter="url(#${id}-shadow)"/>`
// A row's bullet: a dot with a soft disc around it, as the app draws one.
const bullet = (x, y, col) =>
  `<circle cx="${x}" cy="${y}" r="7.5" ${paint({ fill: col.c, opacity: 0.2 })}/><circle cx="${x}" cy="${y}" r="3.4" ${paint({ fill: col.c })}/>`
// A clone's bullet: a diamond, the app's mark for a block that lives in more than one place.
const diamond = (x, y, col) =>
  `<circle cx="${x}" cy="${y}" r="7.5" ${paint({ fill: col.c, opacity: 0.2 })}/><rect x="${x - 3.2}" y="${y - 3.2}" width="6.4" height="6.4" rx="1.2" ${paint({ fill: col.c })} transform="rotate(45 ${x} ${y})"/>`
// A chip: a tint of its colour, the tag glyph when it is a tag, and the label.
function chip(x, y, label, col, { tag = true, size = 11, font = 'sans' } = {}) {
  const pad = 7
  const lead = tag ? 20 : pad
  const w = lead + width(label, { size, weight: 500, font }) + pad
  const glyph = tag
    ? `<path d="M${x + 6.5} ${y - 4.5}h4.4l4 4a1 1 0 0 1 0 1.4l-3.2 3.2a1 1 0 0 1-1.4 0l-4-4V${y - 4.5}z" ${paint({ fill: 'none', stroke: col.deep })} stroke-width="1.2" stroke-linejoin="round"/><circle cx="${x + 9.1}" cy="${y - 1.9}" r="0.9" ${paint({ fill: col.deep })}/>`
    : ''
  return {
    w,
    svg: `<rect x="${x}" y="${y - 9}" width="${w}" height="18" rx="5" ${paint({ fill: col.c, 'fill-opacity': t.tint })}/>${glyph}${text(x + lead, y + 3.8, label, { size, fill: col.deep, weight: 500, font })}`,
  }
}
const guide = (x, y1, y2) => `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" ${paint({ stroke: t.guide })} stroke-width="1.2"/>`
const label = (x, y, s) => text(x, y, s.toUpperCase(), { size: 9.5, fill: t.muted, weight: 600, spacing: 0.8 })
const title = (x, y, s, size = 15) => text(x, y, s, { size, weight: 600, fill: t.ink, font: 'serif' })

function defs(id) {
  return `<defs>
<linearGradient id="${id}-icon" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" ${paint({ 'stop-color': t.teal.c })}/><stop offset="0.4" ${paint({ 'stop-color': t.blue.c })}/>
<stop offset="0.7" ${paint({ 'stop-color': t.violet.c })}/><stop offset="1" ${paint({ 'stop-color': t.magenta.c })}/>
</linearGradient>
<linearGradient id="${id}-pill" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" ${paint({ 'stop-color': t.coral.c })}/><stop offset="0.5" ${paint({ 'stop-color': t.magenta.c })}/><stop offset="1" ${paint({ 'stop-color': t.orchid.c })}/>
</linearGradient>
<filter id="${id}-shadow" x="-20%" y="-20%" width="140%" height="150%">
<feDropShadow dx="0" dy="6" stdDeviation="9" ${paint({ 'flood-color': '#000', 'flood-opacity': t.shadow })}/>
</filter>
<filter id="${id}-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="34"/></filter>
</defs>`
}

// The soft glow of the icon's colours behind every picture, which ties the set together.
const glow = (id, cx, cy, rx, ry) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id}-icon)" ${paint({ opacity: t.glow })} filter="url(#${id}-blur)"/>`

// 1. Everything is a block: one outline whose rows are each a different kind of block.
function blocks(id) {
  let s = glow(id, 240, 170, 170, 120) + card(id, 74, 26, 332, 270) + '<g transform="translate(34 0)">'
  s += title(64, 60, 'Reading')
  s += guide(70, 74, 280)
  // a page with its tag
  s += bullet(84, 92, t.violet) + text(98, 96.5, 'The Salt Cartographer', { fill: t.ink })
  s += chip(98 + width('The Salt Cartographer') + 8, 92, 'book', t.violet).svg
  // a task, done
  s += `<rect x="78" y="118" width="12" height="12" rx="3.5" ${paint({ fill: t.teal.c, 'fill-opacity': t.tint, stroke: t.teal.c })} stroke-width="1.3"/>`
  s += `<path d="M80.8 124.2l2.2 2.2 4.2-4.6" ${paint({ fill: 'none', stroke: t.teal.deep })} stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`
  s += text(98, 128.5, 'Order the reprint', { fill: t.muted })
  s += `<line x1="98" y1="124.5" x2="${98 + width('Order the reprint')}" y2="124.5" ${paint({ stroke: t.muted })} stroke-width="1"/>`
  // a saved search
  s += `<circle cx="83" cy="155" r="4.6" ${paint({ fill: 'none', stroke: t.sky.c })} stroke-width="1.6"/><line x1="86.4" y1="158.4" x2="89.4" y2="161.4" ${paint({ stroke: t.sky.c })} stroke-width="1.6" stroke-linecap="round"/>`
  s += text(98, 160.5, 'Books I am reading', { fill: t.ink })
  s += chip(98 + width('Books I am reading') + 8, 156, '2 results', t.sky, { tag: false }).svg
  // a quote
  s += `<rect x="81" y="178" width="3" height="22" rx="1.5" fill="url(#${id}-pill)"/>`
  s += text(98, 193.5, '“The best thing I read this year.”', { fill: t.ink, italic: true, font: 'serif', size: 13 })
  // a picture
  s += `<rect x="76" y="212" width="40" height="28" rx="5" fill="url(#${id}-icon)" opacity="0.85"/>`
  s += `<circle cx="104" cy="220" r="3.2" fill="#fff" opacity="0.85"/><path d="M76 235l11-10 8 7 6-5 15 12a5 5 0 0 1-5 1H81a5 5 0 0 1-5-5z" fill="#fff" opacity="0.55"/>`
  s += text(126, 230.5, 'cover-sketch.jpg', { fill: t.ink })
  // a formula
  s += bullet(84, 262, t.orchid) + text(98, 266.5, 'Hours this week', { fill: t.ink })
  s += chip(98 + width('Hours this week') + 8, 262, '= 36h', t.orchid, { tag: false, font: 'mono' }).svg
  return s + '</g>'
}

// 2. Plain files you own: the outline in the app, and the same notes in an Org file as Emacs shows it.
function files(id) {
  let s = glow(id, 240, 165, 200, 110)
  const rows = [['Paper Weather', 'book'], ['Small Systems', 'book'], ['Maps of Nowhere', null]]
  // the app
  s += card(id, 22, 70, 200, 178)
  s += title(40, 102, 'Reading')
  s += guide(46, 114, 232)
  rows.forEach(([name, tag], i) => {
    const y = 136 + i * 36
    s += bullet(60, y, t.violet) + text(74, y + 4.5, name, { fill: t.ink, size: 12 })
    if (tag) s += chip(74 + width(name, { size: 12 }) + 6, y, tag, t.violet, { size: 10 }).svg
  })
  // the file, its drawers folded as Emacs folds them
  const fx = 258, fw = 204
  s += card(id, fx, 34, fw, 226)
  s += `<path d="M${fx} 48a14 14 0 0 1 14-14h${fw - 28}a14 14 0 0 1 14 14v12H${fx}z" ${paint({ fill: t.ink, 'fill-opacity': 0.05 })}/>`
  s += `<path d="M${fx + 15} 42.5h4.5l2 2h7v8.5h-13.5z" ${paint({ fill: 'none', stroke: t.muted })} stroke-width="1.1" stroke-linejoin="round"/>`
  s += text(fx + 34, 51.5, 'home.org', { size: 11, fill: t.muted, font: 'mono' })
  const o = { size: 10.5, font: 'mono' }
  const line = (y, runs, tag) => {
    let x = fx + 16
    let l = ''
    for (const [str, fill] of runs) {
      l += text(x, y, str, { ...o, fill })
      x += width(str, o)
    }
    if (tag) l += text(fx + fw - 16, y, tag, { ...o, fill: t.teal.deep, anchor: 'end' })
    return l
  }
  let y = 86
  s += line(y, [['* ', t.violet.deep], ['Reading', t.ink]])
  s += line((y += 17), [['  :PROPERTIES:…', t.muted]])
  for (const [name, tag] of rows) {
    s += line((y += 26), [['** ', t.violet.deep], [name, t.ink]], tag && `:${tag}:`)
    s += line((y += 17), [['   :PROPERTIES:…', t.muted]])
  }
  // both ways between them
  s += `<path d="M228 150 C238 137 246 137 252 150" ${paint({ fill: 'none', stroke: t.violet.c })} stroke-width="2" stroke-linecap="round"/>`
  s += `<path d="M247.5 146.5l4.5 3.5 1.5-5.5" ${paint({ fill: 'none', stroke: t.violet.c })} stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
  s += `<path d="M252 168 C246 181 238 181 228 168" ${paint({ fill: 'none', stroke: t.teal.c })} stroke-width="2" stroke-linecap="round"/>`
  s += `<path d="M232.5 171.5l-4.5-3.5-1.5 5.5" ${paint({ fill: 'none', stroke: t.teal.c })} stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
  return s
}

// 3. One block, many places: the same row under a project and under a day, joined.
function places(id) {
  let s = glow(id, 240, 170, 200, 115)
  const box = (x, y, h, head, rows, shared) => {
    let c = card(id, x, y, 200, h) + head(x, y)
    rows.forEach((name, i) => {
      const ry = y + 68 + i * 34
      if (i === shared) {
        c += `<rect x="${x + 10}" y="${ry - 14}" width="180" height="28" rx="8" ${paint({ fill: t.violet.c, 'fill-opacity': t.tint })} stroke="url(#${id}-icon)" stroke-width="1.5"/>`
        c += diamond(x + 26, ry, t.violet) + text(x + 40, ry + 4.5, name, { fill: t.ink, size: 12, weight: 500 })
        c += chip(x + 40 + width(name, { size: 12, weight: 500 }) + 6, ry, '10:00', t.sky, { tag: false, size: 10 }).svg
      } else {
        c += bullet(x + 26, ry, t.teal) + text(x + 40, ry + 4.5, name, { fill: t.ink, size: 12 })
      }
    })
    return c
  }
  s += box(24, 34, 214, (x, y) =>
    title(x + 18, y + 34, 'Quiet Rooms') + chip(x + 18 + width('Quiet Rooms', { size: 15, weight: 600, font: 'serif' }) + 8, y + 29, 'project', t.teal, { size: 10 }).svg,
  ['Draft the brochure', 'Call the printer', 'Order the proofs', 'Send the files'], 1)
  s += box(256, 92, 180, (x, y) =>
    `<rect x="${x + 18}" y="${y + 22}" width="14" height="14" rx="3.5" ${paint({ fill: 'none', stroke: t.blue.c })} stroke-width="1.4"/><line x1="${x + 18}" y1="${y + 27}" x2="${x + 32}" y2="${y + 27}" ${paint({ stroke: t.blue.c })} stroke-width="1.4"/>` +
    title(x + 40, y + 34, 'Tuesday 14'),
  ['Lunch with Marta', 'Call the printer', 'Water the plants'], 1)
  // the join: one block, two places
  const ax = 214, ay = 136, bx = 266, by = 194
  s += `<path d="M${ax} ${ay} C${ax + 40} ${ay} ${bx - 40} ${by} ${bx} ${by}" fill="none" stroke="url(#${id}-icon)" stroke-width="2.2"/>`
  s += `<circle cx="${ax}" cy="${ay}" r="3.5" ${paint({ fill: t.violet.c })}/><circle cx="${bx}" cy="${by}" r="3.5" ${paint({ fill: t.violet.c })}/>`
  return s
}

// 4. Notes turn up where you need them: a person's page with what points at her, and the graph around it.
function surface(id) {
  let s = glow(id, 230, 165, 210, 120)
  const C = [196, 160]
  const nodes = [
    { at: [84, 74], r: 9, col: t.teal }, { at: [44, 154], r: 8, col: t.sky },
    { at: [92, 244], r: 10, col: t.blue }, { at: [34, 226], r: 5, col: t.violet },
    { at: [138, 104], r: 5.5, col: t.teal }, { at: [150, 280], r: 6, col: t.sky },
  ]
  const edges = [[0, C], [1, C], [2, C], [3, 2], [4, 0], [5, 2], [3, 1]]
  for (const [a, b] of edges) {
    const [x1, y1] = nodes[a].at
    const [x2, y2] = Array.isArray(b) ? b : nodes[b].at
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${paint({ stroke: t.ink, 'stroke-opacity': 0.18 })} stroke-width="1.4"/>`
  }
  // an unlinked mention: a ghost node on a dashed line
  s += `<line x1="150" y1="44" x2="${C[0]}" y2="${C[1]}" ${paint({ stroke: t.coral.c })} stroke-width="1.5" stroke-dasharray="4 4"/>`
  s += `<circle cx="150" cy="44" r="8" ${paint({ fill: t.card, stroke: t.coral.c })} stroke-width="1.5" stroke-dasharray="3 3"/>`
  for (const n of nodes) s += `<circle cx="${n.at[0]}" cy="${n.at[1]}" r="${n.r + 4}" ${paint({ fill: n.col.c, opacity: 0.2 })}/><circle cx="${n.at[0]}" cy="${n.at[1]}" r="${n.r}" ${paint({ fill: n.col.c })}/>`
  s += `<line x1="${C[0]}" y1="${C[1]}" x2="236" y2="${C[1]}" stroke="url(#${id}-icon)" stroke-width="2"/>`
  s += `<circle cx="${C[0]}" cy="${C[1]}" r="20" fill="url(#${id}-icon)" opacity="0.25"/><circle cx="${C[0]}" cy="${C[1]}" r="13" fill="url(#${id}-icon)"/><circle cx="${C[0]}" cy="${C[1]}" r="4.5" fill="#fff" opacity="0.9"/>`
  // the page
  const x = 236, y = 22, w = 226
  s += card(id, x, y, w, 276)
  s += title(x + 18, y + 34, 'Marta Silva', 16)
  s += chip(x + 18 + width('Marta Silva', { size: 16, weight: 600, font: 'serif' }) + 8, y + 29, 'person', t.orchid, { size: 10 }).svg
  const row = (ry, name, col, from) =>
    bullet(x + 26, ry, col) + text(x + 40, ry + 4.5, name, { fill: t.ink, size: 12 }) +
    (from ? text(x + w - 16, ry + 4.5, from, { fill: t.muted, size: 10.5, anchor: 'end' }) : '')
  s += label(x + 18, y + 72, 'References')
  s += row(y + 92, 'Lunch with Marta', t.teal, 'Tuesday 14') + row(y + 118, 'Kick-off call', t.sky, 'Quiet Rooms')
  s += label(x + 18, y + 152, 'Appears as Recommended by')
  s += row(y + 172, 'The Salt Cartographer', t.blue)
  s += label(x + 18, y + 206, 'Unlinked mentions')
  s += `<rect x="${x + 10}" y="${y + 214}" width="${w - 20}" height="28" rx="8" ${paint({ fill: 'none', stroke: t.coral.c })} stroke-width="1.2" stroke-dasharray="4 3"/>`
  s += text(x + 20, y + 232.5, 'Met Marta at the fair', { fill: t.ink, size: 12 })
  const link = chip(0, 0, 'Link this', t.coral, { tag: false, size: 10 })
  s += chip(x + w - 18 - link.w, y + 228, 'Link this', t.coral, { tag: false, size: 10 }).svg
  return s
}

const scenes = { blocks, files, places, surface }
const draw = () => Object.fromEntries(Object.entries(scenes).map(([name, scene]) => [name, scene(name)]))

// First pass: learn which labels need measuring. Then measure them in the site's fonts.
draw()
const face = (family, file, style = 'normal') =>
  `@font-face{font-family:'${family}';src:url('${new URL(file, FONTS).href}') format('woff2');font-weight:100 900;font-style:${style}}`
const browser = await chromium.launch()
const page = await browser.newPage()
await page.goto(new URL(FONTS).href)
await page.setContent(`<style>
${face('Geist Variable', 'geist/files/geist-latin-wght-normal.woff2')}
${face('Geist Mono Variable', 'geist-mono/files/geist-mono-latin-wght-normal.woff2')}
${face('Source Serif 4 Variable', 'source-serif-4/files/source-serif-4-latin-opsz-normal.woff2')}
${face('Source Serif 4 Variable', 'source-serif-4/files/source-serif-4-latin-opsz-italic.woff2', 'italic')}
</style>`)
const list = [...asked.entries()]
const measured = await page.evaluate(async ({ list, FAMILY }) => {
  const fams = Object.values(FAMILY)
  await Promise.all(fams.flatMap(f => [400, 500, 600].flatMap(w => [document.fonts.load(`${w} 12px ${f}`), document.fonts.load(`italic ${w} 12px ${f}`)])))
  // SVG text, as the page sets it: a canvas ignores the serif's optical size and measures it narrower.
  const svg = document.body.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'))
  return list.map(([key, m]) => {
    const t = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'text'))
    t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve')
    t.setAttribute('font-size', m.size)
    t.setAttribute('font-weight', m.weight)
    if (m.italic) t.setAttribute('font-style', 'italic')
    t.style.fontFamily = FAMILY[m.font]
    t.textContent = m.s
    return [key, t.getComputedTextLength()]
  })
}, { list, FAMILY })
const missing = await page.evaluate(() => [...document.fonts].filter(f => f.status !== 'loaded').map(f => f.family))
await browser.close()
if (missing.length) throw new Error(`fonts not loaded: ${missing.join(', ')}`)
widths = new Map(measured)

mkdirSync(OUT, { recursive: true })
for (const [name, body] of Object.entries(draw())) {
  writeFileSync(new URL(`${name}.svg`, OUT), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">\n${defs(name)}\n${body}\n</svg>\n`)
}
console.log('drew', Object.keys(scenes).length, 'pictures into', fileURLToPath(OUT))
