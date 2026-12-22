// Draws the site's illustrations into src/illustrations/, one SVG for each, then checks them.
// Run: pnpm illustrations
//
// A page shows one with ![What it shows](illustrations/blocks "art"). The SVG goes into the page itself,
// so its text is set in the site's own fonts and its colours come from the --ill-* values in
// public/style.css, which change with the theme.
//
// The look is the logo's: gradient discs with a light core and a glow in their own colours, and frosted
// glass where one thing lies over another. What the pictures show of the app is taken from the app:
// - the bullet glyphs are BulletShape.tsx's paths (packages/desktop/src/components in the aleph repository);
// - a task is its row's bullet, then a 14px checkbox, then the text (TaskCheckbox.tsx, the Calendar screenshot);
// - "Link this" is the app's plain button (primitives.css, .btn), as "Copy Link" is in the screenshots;
// - the names, tags and Org text come from the mock workspace (mock-workspace/), which the screenshots show.
//
// A headless browser loads the site's fonts from node_modules and measures every label before anything is
// placed after it, and the capitals' height, so a row's text is centred on its bullet as the app centres it.
// Then it draws each picture with public/style.css, in both themes, and reads the pixels: a row whose
// checkbox or text sits more than MAX_OFF from its bullet, or a row that runs past its card, stops the script.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const OUT = new URL('../src/illustrations/', import.meta.url)
const FONTS = new URL('../node_modules/@fontsource-variable/', import.meta.url)
const STYLE = new URL('../public/style.css', import.meta.url)
const W = 480
const H = 320
// How far a row's text or checkbox may sit from its bullet, in the pictures' units: 0.3 is about half a
// device pixel on the home page, under the 0.75 px a mark beside text may be off.
const MAX_OFF = 0.3

// Every colour is one of the --ill-* values in public/style.css; `deep` is for text on a tint of `c`.
const v = name => `var(--ill-${name})`
const hue = name => ({ c: v(name), deep: v(`${name}-deep`) })
const t = {
  card: v('card'), edge: v('edge'), ink: v('ink'), muted: v('muted'), tint: v('tint'), shadow: v('shadow'), glow: v('glow'),
  teal: hue('teal'), sky: hue('sky'), blue: hue('blue'), violet: hue('violet'),
  orchid: hue('orchid'), magenta: hue('magenta'), coral: hue('coral'),
}
// The logo's own colours, the same in both themes, as the logo is.
const logo = name => v(`logo-${name}`)

const FAMILY = {
  sans: "'Geist Variable', system-ui, sans-serif",
  serif: "'Source Serif 4 Variable', Georgia, serif",
  mono: "'Geist Mono Variable', ui-monospace, Menlo, monospace",
}
const FONT_VAR = { sans: 'var(--font)', serif: 'var(--title)', mono: 'var(--mono)' }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

// Measurements come from the browser on the second pass; the first pass records what is asked for.
let measured = null
const asked = new Map()
function ask(kind, s, size, weight, font) {
  const key = JSON.stringify([kind, s, size, weight, font])
  if (!measured) {
    asked.set(key, { kind, s, size, weight, font })
    return kind === 'width' ? s.length * size * 0.5 : size * 0.72
  }
  return measured.get(key)
}
const width = (s, { size = 12, weight = 400, font = 'sans' } = {}) => ask('width', s, size, weight, font)
// The baseline that centres a line's capitals on `centre`, as the app centres a row's text on its bullet.
const capBaseline = (centre, { size = 12, weight = 400, font = 'sans' } = {}) => centre + ask('cap', 'H', size, weight, font) / 2
// Stops the script when something would run past the edge it must stay inside.
function fits(right, limit, what) {
  if (measured && right > limit) throw new Error(`${what} ends at ${right.toFixed(1)}, past ${limit}`)
}

function text(x, y, s, { size = 12, fill, weight = 400, font = 'sans', anchor = 'start', spacing, opacity } = {}) {
  width(s, { size, weight, font })
  const style = `font-family:${FONT_VAR[font]};fill:${fill}${opacity === undefined ? '' : `;fill-opacity:${opacity}`}`
  return `<text xml:space="preserve" x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" style="${style}"${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}${spacing ? ` letter-spacing="${spacing}"` : ''}>${esc(s)}</text>`
}

// Paint goes in a style attribute, since only CSS reads var().
const paint = o => `style="${Object.entries(o).map(([k, val]) => `${k}:${val}`).join(';')}"`

// The rows the check reads: in each, the first mark is the bullet the others are measured from.
const probes = []
let scene = ''
const probe = (name, marks) => { if (measured) probes.push({ scene, name, marks }) }
// The first capital of a run of text, from its top to its baseline, for the check.
const capBox = (x, baseline, s, o) => [x - 0.5, baseline - 11, x + width(s[0], o) + 0.5, baseline + 0.5]

// The bullet glyphs, copied from BulletShape.tsx, each in a 16×16 box. `line` glyphs are drawn as strokes.
const GLYPH = {
  dot: { d: '<circle cx="8" cy="8" r="3"/>' },
  diamond: { d: '<rect x="8" y="4" width="5.657" height="5.657" transform="rotate(45 8 4)"/>' },
  search: { d: '<path d="M8 4a4 4 0 0 1 3.158 6.451l1.48 1.48a.5.5 0 0 1-.707.708l-1.48-1.48A4 4 0 1 1 8 4m0 1a3 3 0 1 0 0 6a3 3 0 0 0 0-6"/>' },
  tag: { d: '<path d="M10.071 4a2 2 0 0 1 2 2v2.121a2 2 0 0 1-.586 1.414L8.95 12.071a2 2 0 0 1-2.828 0L3.999 9.949a2 2 0 0 1 0-2.828l2.537-2.535A2 2 0 0 1 7.95 4zM7.851 5.005a1 1 0 0 0-.608.288L4.707 7.828a1 1 0 0 0 0 1.414l2.122 2.122.075.068a1 1 0 0 0 1.263 0l.076-.068 2.535-2.536a1 1 0 0 0 .293-.707V6a1 1 0 0 0-1-1H7.95zM9.25 6a.75.75 0 1 1 0 1.5a.75.75 0 0 1 0-1.5"/>' },
  formula: { d: '<path transform="translate(2 2) scale(.5)" d="M12.19 4.14a1.5 1.5 0 0 0-2.4 1.13L9.7 7H12a1 1 0 1 1 0 2H9.62l-.39 8.85a3.5 3.5 0 0 1-5.8 2.48l-.09-.08a1 1 0 0 1 1.32-1.5l.09.07c.94.83 2.43.2 2.48-1.06L7.63 9H6a1 1 0 0 1 0-2h1.71l.08-1.82a3.5 3.5 0 0 1 5.6-2.64l.21.16a1 1 0 1 1-1.2 1.6zm.9 8.9a.5.5 0 0 1 .69.23l.8 1.73-3.29 3.3a1 1 0 0 0 1.42 1.4l2.78-2.78.78 1.66a2.5 2.5 0 0 0 3.86.86l.5-.42a1 1 0 1 0-1.27-1.54l-.5.42a.5.5 0 0 1-.78-.17L17 15.42l2.7-2.71a1 1 0 1 0-1.4-1.42l-2.2 2.2-.52-1.07a2.5 2.5 0 0 0-3.46-1.13l-.6.33a1 1 0 0 0 .96 1.76z"/>' },
  'field-free': { line: true, d: '<path d="M9.24 6.5A3 3 0 1 0 6.5 9.24"/><rect x="7.75" y="7.75" width="5" height="5" rx="1.25"/>' },
  'field-date': { d: '<path transform="translate(2 2)" d="M3 5.5a.5.5 0 1 1 1 0a.5.5 0 0 1-1 0M3.5 7a.5.5 0 1 0 0 1a.5.5 0 0 0 0-1M5 5.5a.5.5 0 1 1 1 0a.5.5 0 0 1-1 0M5.5 7a.5.5 0 1 0 0 1a.5.5 0 0 0 0-1M7 5.5a.5.5 0 1 1 1 0a.5.5 0 0 1-1 0m-6-2A2.5 2.5 0 0 1 3.5 1h5A2.5 2.5 0 0 1 11 3.5v5A2.5 2.5 0 0 1 8.5 11h-5A2.5 2.5 0 0 1 1 8.5zM3.5 2a1.5 1.5 0 0 0-1.415 1h7.83A1.5 1.5 0 0 0 8.5 2zM10 4H2v4.5A1.5 1.5 0 0 0 3.5 10h5A1.5 1.5 0 0 0 10 8.5z"/>' },
  'field-boolean': { d: '<path transform="translate(2 2)" d="M8.354 5.104a.5.5 0 1 0-.708-.708L5.5 6.543L4.354 5.396a.5.5 0 1 0-.708.708l1.5 1.5a.5.5 0 0 0 .708 0zM6 1a5 5 0 1 0 0 10A5 5 0 0 0 6 1M2 6a4 4 0 1 1 8 0a4 4 0 0 1-8 0"/>' },
  'field-number': { line: true, d: '<path d="M6.75 3.5L5 12.5M11 3.5l-1.75 9M4.25 6h8.25M3.5 10h8.25"/>' },
}

// The logo's gradients, for the discs. Each runs from top left to bottom right, as the logo's disc does.
const GRADIENTS = {
  disc: ['teal', 'sky', 'blue', 'violet'],
  pill: ['coral', 'magenta', 'orchid'],
  sea: ['mint', 'sky'],
  dusk: ['blue', 'violet', 'orchid'],
  ice: ['ice', 'blue'],
  rose: ['magenta', 'violet'],
}

// The filters' areas are fixed in the picture's own units and reach well past its edges. An area sized
// from each shape (the default) is too small for a small disc's glow, which then shows cut off square.
function defs(id) {
  const stops = names => names.map((n, i) => `<stop offset="${i / (names.length - 1)}" ${paint({ 'stop-color': logo(n) })}/>`).join('')
  return `<defs>
${Object.entries(GRADIENTS).map(([name, names]) => `<linearGradient id="${id}-${name}" x1="0.15" y1="0.1" x2="0.85" y2="0.95">${stops(names)}</linearGradient>`).join('\n')}
<linearGradient id="${id}-core" x1="0.2" y1="0.1" x2="0.8" y2="0.9"><stop offset="0" stop-color="#ffffff"/><stop offset="1" ${paint({ 'stop-color': logo('core') })}/></linearGradient>
<filter id="${id}-shadow" filterUnits="userSpaceOnUse" x="-120" y="-120" width="${W + 240}" height="${H + 240}">
<feDropShadow dx="0" dy="6" stdDeviation="9" ${paint({ 'flood-color': '#000', 'flood-opacity': t.shadow })}/>
</filter>
<filter id="${id}-glow" filterUnits="userSpaceOnUse" x="-120" y="-120" width="${W + 240}" height="${H + 240}">
<feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b"/><feOffset in="b" dy="5" result="o"/>
<feComponentTransfer in="o"><feFuncA type="linear" slope="0.5"/></feComponentTransfer>
</filter>
<filter id="${id}-frost" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="${id}-blur" filterUnits="userSpaceOnUse" x="-200" y="-200" width="${W + 400}" height="${H + 400}"><feGaussianBlur stdDeviation="34"/></filter>
</defs>`
}

// The soft glow of the logo's colours behind a picture.
const haze = (id, cx, cy, rx, ry) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id}-disc)" ${paint({ opacity: t.glow })} filter="url(#${id}-blur)"/>`

// Frosted glass: what lies behind a shape, blurred and seen through it, then the shape's own fill over it,
// part clear. SVG has no backdrop blur, so the things behind are drawn again, blurred, inside the shape.
let clips = 0
function frost(id, shape, behind, fill, clarity) {
  const clip = `${id}-clip-${clips++}`
  return `<clipPath id="${clip}">${shape('')}</clipPath>` +
    `<g clip-path="url(#${clip})"><g filter="url(#${id}-frost)">${behind}</g></g>` +
    shape(`fill="${fill}" ${paint({ opacity: clarity })}`)
}

// A bullet drawn as the logo draws its own: the glyph in a light core on a gradient disc, which is the
// bullet's halo at full strength. The glyph keeps its place in its 16 box, so it sits as it does in a row.
const discOf = (id, d) => `<circle cx="${d.cx}" cy="${d.cy}" r="${d.r}" fill="url(#${id}-${d.gradient})"/>`
function glyphOf(id, d) {
  const g = GLYPH[d.glyph]
  const ink = g.line
    ? `fill="none" stroke="url(#${id}-core)" stroke-width="1.05" stroke-linecap="round"`
    : `fill="url(#${id}-core)"`
  return `<g transform="translate(${d.cx - d.r} ${d.cy - d.r}) scale(${(2 * d.r) / 16})" ${ink}>${g.d}</g>`
}
// Discs in the order they are stacked: one that lies over an earlier one is frosted glass.
function discs(id, list) {
  let s = list.map(d => `<g filter="url(#${id}-glow)">${discOf(id, d)}</g>`).join('')
  list.forEach((d, i) => {
    const under = list.slice(0, i).filter(e => Math.hypot(e.cx - d.cx, e.cy - d.cy) < e.r + d.r)
    if (under.length === 0) s += discOf(id, d)
    else {
      const behind = under.map(e => discOf(id, e) + glyphOf(id, e)).join('')
      s += frost(id, attrs => `<circle cx="${d.cx}" cy="${d.cy}" r="${d.r}" ${attrs}/>`, behind, `url(#${id}-${d.gradient})`, 0.74)
      s += `<circle cx="${d.cx}" cy="${d.cy}" r="${d.r - 0.5}" fill="none" stroke="#fff" stroke-opacity="0.18" stroke-width="1"/>`
    }
    s += glyphOf(id, d)
  })
  return s
}
// A disc leaning on another: at `angle` degrees from its centre, overlapping it by `overlap`.
const lean = (on, angle, r, overlap) => {
  const a = (angle * Math.PI) / 180
  const d = on.r + r - overlap
  return { cx: on.cx + Math.cos(a) * d, cy: on.cy + Math.sin(a) * d, r }
}

// A smooth curve from one point to another, leaving and arriving level, in the logo's gradient.
const join = (id, ax, ay, bx, by) => {
  const pull = Math.max(24, Math.abs(bx - ax) * 0.6)
  return `<path d="M${ax} ${ay} C${ax + pull} ${ay} ${bx - pull} ${by} ${bx} ${by}" fill="none" stroke="url(#${id}-disc)" stroke-width="2.2" stroke-linecap="round"/>` +
    `<circle cx="${ax}" cy="${ay}" r="3.5" ${paint({ fill: logo('violet') })}/><circle cx="${bx}" cy="${by}" r="3.5" ${paint({ fill: logo('violet') })}/>`
}

// The parts of a row, at the size the pictures draw them.
const card = (id, x, y, w, h) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${paint({ fill: t.card, stroke: t.edge })} filter="url(#${id}-shadow)"/>`
// A row's bullet: its glyph in the row's colour.
const bullet = (x, y, col, glyph = 'dot') => `<g transform="translate(${x - 8} ${y - 8})" ${paint({ fill: col })}>${GLYPH[glyph].d}</g>`
const bulletBox = (x, y) => [x - 6, y - 6, x + 6, y + 6]
// A task's checkbox: 14px, a 1.5px border, filled with the accent and ticked when done.
const checkbox = (x, y, done) => done
  ? `<rect x="${x}" y="${y - 7}" width="14" height="14" rx="3.5" ${paint({ fill: t.violet.c })}/><path d="M${x + 3.6} ${y + 0.2}l2.3 2.3 4.6-4.9" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
  : `<rect x="${x + 0.75}" y="${y - 6.25}" width="12.5" height="12.5" rx="3" ${paint({ fill: 'none', stroke: t.muted, 'stroke-opacity': 0.55 })} stroke-width="1.5"/>`
// A chip: a tint of the tag's colour, the tag glyph and the name, centred on `y`.
function chip(x, y, label, col, { size = 10.5 } = {}) {
  const o = { size, weight: 500 }
  const w = 20 + width(label, o) + 7
  const glyph = `<g transform="translate(${x + 2.5} ${y - 8.5}) scale(0.95)" ${paint({ fill: col.deep })}>${GLYPH.tag.d}</g>`
  return { w, svg: `<rect x="${x}" y="${y - 9}" width="${w}" height="18" rx="5" ${paint({ fill: col.c, 'fill-opacity': t.tint })}/>${glyph}${text(x + 19, capBaseline(y, o), label, { ...o, fill: col.deep })}` }
}
// The app's plain button: the surface's colour, a thin rule round it, the text in ink, centred on `y`.
function button(x, y, label) {
  const o = { size: 11, weight: 500 }
  const w = width(label, o) + 20
  return { w, svg: `<rect x="${x}" y="${y - 11}" width="${w}" height="22" rx="6" ${paint({ fill: t.card, stroke: t.ink, 'stroke-opacity': 0.16 })}/>${text(x + 10, capBaseline(y, o), label, { ...o, fill: t.ink })}` }
}
const title = (x, y, s, size = 15) => text(x, y, s, { size, weight: 600, fill: t.ink, font: 'serif' })
// A run of text in which some words are a link: the link in its target's tag colour, underlined.
function runs(x, y, parts, { size = 12, fill = t.ink } = {}) {
  let out = ''
  for (const [s, link] of parts) {
    out += text(x, y, s, { size, fill: link ? link.deep : fill })
    const w = width(s, { size })
    if (link) out += `<line x1="${x}" y1="${y + 2.5}" x2="${x + w}" y2="${y + 2.5}" ${paint({ stroke: link.deep, 'stroke-opacity': 0.35 })} stroke-width="1"/>`
    x += w
  }
  return { svg: out, end: x }
}

// 1. Everything is a block: the bullets of every kind of block, drawn as the logo draws its own, leaning on
// the plain dot in the middle and on each other, frosted where they lie over another.
function blocks(id) {
  let s = haze(id, 240, 165, 200, 120)
  const dot = { cx: 205, cy: 160, r: 56, glyph: 'dot', gradient: 'disc' }
  const diamond = { ...lean(dot, 215, 36, 16), glyph: 'diamond', gradient: 'pill' }
  const tag = { ...lean(dot, 320, 32, 14), glyph: 'tag', gradient: 'dusk' }
  const formula = { ...lean(dot, 30, 40, 16), glyph: 'formula', gradient: 'rose' }
  const boolean = { ...lean(dot, 135, 30, 12), glyph: 'field-boolean', gradient: 'ice' }
  const search = { ...lean(tag, 10, 26, -14), glyph: 'search', gradient: 'sea' }
  const date = { ...lean(formula, 20, 28, 10), glyph: 'field-date', gradient: 'pill' }
  const number = { ...lean(boolean, 70, 22, -8), glyph: 'field-number', gradient: 'dusk' }
  const free = { ...lean(diamond, 200, 20, 8), glyph: 'field-free', gradient: 'rose' }
  // centred and enlarged on the canvas: the group spans about x 77–357 and y 80–276 before this
  s += `<g transform="translate(240 160) scale(1.2) translate(-217 -178)">`
  s += discs(id, [dot, diamond, tag, formula, boolean, search, date, number, free])
  return s + '</g>'
}

// 2. Plain files you own: a stylized window on calendar/2026-12.org, as Emacs shows the file when it opens
// it (drawers and the rows under a heading folded to "..."), frosted over the logo's disc and pill. The lines
// are the mock workspace's 17 December from "Hours on the catalogue this week" on, and the two days after it.
function files(id) {
  let s = haze(id, 240, 165, 210, 120)
  const discShape = `<circle cx="404" cy="74" r="58" fill="url(#${id}-disc)"/>`
  const pillShape = `<rect x="30" y="160" width="28" height="132" rx="14" fill="url(#${id}-pill)"/>`
  s += `<g filter="url(#${id}-glow)">${discShape}${pillShape}</g>${discShape}${pillShape}`
  const x = 50, y = 30, w = 380, h = 262
  // The window's shadow, under its glass: what shows through the glass is only the blurred copy.
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${paint({ fill: t.card })} filter="url(#${id}-shadow)"/>`
  s += frost(id, attrs => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${attrs}/>`, discShape + pillShape, t.card, 0.74)
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" ${paint({ fill: 'none', stroke: t.edge })}/>`
  s += `<path d="M${x} ${y + 14}a14 14 0 0 1 14-14h${w - 28}a14 14 0 0 1 14 14v18H${x}z" ${paint({ fill: t.ink, 'fill-opacity': 0.045 })}/>`
  ;['coral', 'magenta', 'violet'].forEach((n, i) => { s += `<circle cx="${x + 18 + i * 15}" cy="${y + 16}" r="4.5" ${paint({ fill: logo(n) })}/>` })
  s += text(x + w / 2, y + 20, 'calendar/2026-12.org', { size: 11, fill: t.muted, font: 'mono', anchor: 'middle' })
  const o = { size: 13.5, font: 'mono' }
  const level = [null, t.blue.deep, t.violet.deep, t.teal.deep]
  const lines = [
    [['** ', 2], ['Hours on the catalogue this week', 2]],
    [[':PROPERTIES:', 'm'], ['...', 'm']],
    [['*** ', 3], ['Monday ', 3], ['=3.5', 'f'], ['...', 'm']],
    [['*** ', 3], ['Tuesday ', 3], ['=4', 'f'], ['...', 'm']],
    [['*** ', 3], ['Wednesday ', 3], ['=2.5', 'f'], ['...', 'm']],
    [['*** ', 3], ['Thursday ', 3], ['=5', 'f'], ['...', 'm']],
    [['*** ', 3], ['Total ', 3], ['=SUM(ABOVE)', 'f'], ['...', 'm']],
    [['** ', 2], ['TODO', 'todo'], [' Bought oranges', 2], ['...', 'm']],
    [['* ', 1], ['2026-12-18 Friday', 1], ['...', 'm']],
    [['* ', 1], ['2026-12-19 Saturday', 1], ['...', 'm']],
  ]
  const colour = k => ({ m: t.muted, f: t.orchid.deep, todo: t.coral.deep })[k] ?? level[k]
  lines.forEach((parts, i) => {
    let lx = x + 24
    const ly = y + 62 + i * 20.5
    for (const [str, k] of parts) {
      const weight = k === 'todo' ? 700 : 400
      s += text(lx, ly, str, { ...o, fill: colour(k), weight })
      lx += width(str, { ...o, weight })
    }
    fits(lx, x + w - 20, `files line ${i + 1}`)
  })
  return s
}

// 3. One block, many places: the same task under a project and under a day, joined.
function places(id) {
  let s = haze(id, 240, 170, 200, 115)
  const cw = 214
  const box = (x, y, head, top, rows) => {
    const h = top + (rows.length - 1) * 32 + 30
    let c = card(id, x, y, cw, h) + head(x, y)
    rows.forEach(([name, kind], i) => {
      const ry = y + top + i * 32
      const task = kind !== 'note'
      const shared = kind === 'shared'
      if (shared) c += `<rect x="${x + 9}" y="${ry - 14}" width="${cw - 18}" height="28" rx="8" ${paint({ fill: t.violet.c, 'fill-opacity': t.tint })} stroke="url(#${id}-disc)" stroke-width="1.5"/>`
      c += bullet(x + 24, ry, shared ? t.violet.c : t.muted, shared ? 'diamond' : 'dot')
      const tx = task ? x + 58 : x + 38
      if (task) c += checkbox(x + 37, ry, kind === 'done')
      const o = { weight: shared ? 500 : 400 }
      const base = capBaseline(ry, o)
      c += text(tx, base, name, { ...o, fill: kind === 'done' ? t.muted : t.ink })
      const end = tx + width(name, o)
      if (kind === 'done') c += `<line x1="${tx}" y1="${ry}" x2="${end}" y2="${ry}" ${paint({ stroke: t.muted })} stroke-width="1"/>`
      fits(end, x + cw - 14, `places row ${name}`)
      const marks = [{ what: 'bullet', box: bulletBox(x + 24, ry) }]
      if (task) marks.push({ what: 'checkbox', box: [x + 36, ry - 8, x + 52, ry + 8] })
      if (kind !== 'done') marks.push({ what: 'text', box: capBox(tx, base, name, o) })
      probe(name, marks)
    })
    return c
  }
  const a = { x: 20, y: 26, top: 86 }
  const b = { x: 246, y: 118, top: 64 }
  s += box(a.x, a.y, (x, y) =>
    title(x + 18, y + 33, 'Quiet Rooms catalogue', 14.5) + chip(x + 18, y + 54, 'project', t.teal).svg,
  a.top, [['Choose the paper stock', 'done'], ['Pick up the proof', 'shared'], ['Lay out the spreads', 'task']])
  s += box(b.x, b.y, (x, y) => title(x + 18, y + 33, 'Saturday, 19 December', 14.5),
  b.top, [['Market, then the long walk', 'note'], ['Pick up the proof', 'shared'], ['Rain all afternoon', 'note']])
  // the join: one block, two places
  s += join(id, a.x + cw - 9, a.y + a.top + 32, b.x + 9, b.y + b.top + 32)
  return s
}

// 4. Notes turn up where you need them: a person's page with its References, and the graph around it.
function surface(id) {
  let s = haze(id, 200, 165, 210, 120)
  const x = 200, y = 14, w = 266, h = 292
  // the graph: glossy nodes, the person at its centre
  const C = [150, 160]
  const nodes = [
    { at: [58, 70], r: 13, g: 'disc' }, { at: [34, 170], r: 10, g: 'ice' }, { at: [72, 262], r: 15, g: 'sea' },
    { at: [120, 104], r: 7, g: 'dusk' }, { at: [140, 286], r: 8, g: 'pill' }, { at: [20, 236], r: 6, g: 'dusk' },
    { at: [118, 30], r: 8, g: 'rose' },
  ]
  const edges = [[0, C], [1, C], [2, C], [3, C], [4, 2], [5, 2], [5, 1], [6, 0], [3, 0]]
  for (const [a, b] of edges) {
    const [x1, y1] = nodes[a].at
    const [x2, y2] = Array.isArray(b) ? b : nodes[b].at
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${paint({ stroke: t.ink, 'stroke-opacity': 0.16 })} stroke-width="1.4"/>`
  }
  s += `<line x1="${C[0]}" y1="${C[1]}" x2="${x}" y2="${C[1]}" stroke="url(#${id}-disc)" stroke-width="2"/>`
  for (const n of nodes) s += `<g filter="url(#${id}-glow)"><circle cx="${n.at[0]}" cy="${n.at[1]}" r="${n.r}" fill="url(#${id}-${n.g})"/></g><circle cx="${n.at[0]}" cy="${n.at[1]}" r="${n.r}" fill="url(#${id}-${n.g})"/><circle cx="${n.at[0]}" cy="${n.at[1]}" r="${n.r * 0.375}" fill="url(#${id}-core)"/>`
  s += discs(id, [{ cx: C[0], cy: C[1], r: 24, glyph: 'dot', gradient: 'ice' }])
  // the page
  s += card(id, x, y, w, h)
  s += title(x + 18, y + 33, 'Marta Okonkwo', 16)
  s += chip(x + 18, y + 54, 'person', t.sky).svg
  let cy = y + 92
  s += text(x + 18, cy, 'REFERENCES', { size: 9.5, fill: t.muted, weight: 600, spacing: 0.8 })
  // A group's heading sits nearer its own rows than the rows above it.
  let afterHeading = false
  const group = (name, count) => {
    cy += cy === y + 92 ? 22 : 26
    afterHeading = true
    const o = { size: 11, weight: 600 }
    const base = capBaseline(cy, o)
    const chevron = `<path d="M${x + 17} ${cy - 1.75}l3.5 3.5 3.5-3.5" fill="none" ${paint({ stroke: t.muted })} stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`
    probe(`heading ${name}`, [{ what: 'chevron', box: [x + 15, cy - 4, x + 26, cy + 4] }, { what: 'text', box: capBox(x + 29, base, name, o) }])
    return chevron + text(x + 29, base, name, { ...o, fill: t.muted }) +
      text(x + 29 + width(name, o) + 4, base, `(${count})`, { size: 11, fill: t.muted, opacity: 0.6 })
  }
  const row = (parts, extra) => {
    cy += afterHeading ? 27 : 24
    afterHeading = false
    const base = capBaseline(cy)
    const r = runs(x + 38, base, parts)
    let out = bullet(x + 24, cy, t.muted) + r.svg
    let end = r.end
    if (extra) {
      const e = extra(end + 8, cy)
      out += e.svg
      end += 8 + e.w
    }
    fits(end, x + w - 14, `surface row ${parts.map(p => p[0]).join('')}`)
    probe(parts.map(p => p[0]).join(''), [{ what: 'bullet', box: bulletBox(x + 24, cy) }, { what: 'text', box: capBox(x + 38, base, parts[0][0], {}) }])
    return out
  }
  s += group('Mentioned in', 2)
  s += row([['Catalogue call with '], ['Marta Okonkwo', t.sky]])
  s += row([['Lunch with '], ['Marta Okonkwo', t.sky]])
  s += group('Appears as Client', 1)
  s += row([['Quiet Rooms catalogue']], (bx, by) => chip(bx, by, 'project', t.teal))
  s += group('Unlinked mentions', 1)
  s += row([['Called Marta Okonkwo']], (bx, by) => button(bx, by, 'Link this'))
  fits(cy + 18, y + h, 'surface page height')
  return s
}

const scenes = { blocks, files, places, surface }
const draw = () => Object.fromEntries(Object.entries(scenes).map(([name, draw]) => {
  scene = name
  clips = 0
  return [name, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">\n${defs(name)}\n${draw(name)}\n</svg>\n`]
}))

const face = (family, file, style = 'normal') =>
  `@font-face{font-family:'${family}';src:url('${new URL(file, FONTS).href}') format('woff2');font-weight:100 900;font-style:${style}}`
const FACES = `${face('Geist Variable', 'geist/files/geist-latin-wght-normal.woff2')}
${face('Geist Mono Variable', 'geist-mono/files/geist-mono-latin-wght-normal.woff2')}
${face('Source Serif 4 Variable', 'source-serif-4/files/source-serif-4-latin-opsz-normal.woff2')}`

// First pass: learn what needs measuring. Then measure it in the site's fonts.
draw()
const browser = await chromium.launch()
const page = await browser.newPage()
await page.goto(new URL(FONTS).href)
await page.setContent(`<style>${FACES}</style>`)
const list = [...asked.entries()]
const results = await page.evaluate(async ({ list, FAMILY }) => {
  await Promise.all(Object.values(FAMILY).flatMap(f => [400, 500, 600, 700].map(w => document.fonts.load(`${w} 12px ${f}`))))
  // SVG text, as the page sets it: a canvas ignores the serif's optical size and measures it narrower.
  const svg = document.body.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'))
  const ctx = document.createElement('canvas').getContext('2d')
  return list.map(([key, m]) => {
    if (m.kind === 'cap') {
      // the capitals' height, from the ink of an H
      ctx.font = `${m.weight} ${m.size}px ${FAMILY[m.font]}`
      return [key, ctx.measureText(m.s).actualBoundingBoxAscent]
    }
    const el = svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'text'))
    el.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve')
    el.setAttribute('font-size', m.size)
    el.setAttribute('font-weight', m.weight)
    el.style.fontFamily = FAMILY[m.font]
    el.textContent = m.s
    return [key, el.getComputedTextLength()]
  })
}, { list, FAMILY })
const missing = await page.evaluate(() => [...document.fonts].filter(f => f.status !== 'loaded').map(f => f.family))
if (missing.length) throw new Error(`fonts not loaded: ${missing.join(', ')}`)
measured = new Map(results)

const pictures = draw()
mkdirSync(OUT, { recursive: true })
for (const [name, svg] of Object.entries(pictures)) writeFileSync(new URL(`${name}.svg`, OUT), svg)
console.log('drew', Object.keys(pictures).length, 'pictures into', fileURLToPath(OUT))

// The check: each picture drawn four times its size with the site's stylesheet, in both themes, and every
// probed row read from the pixels. A mark's centre is the middle of its ink, the pixels at least half as far
// from the background as its strongest.
const SCALE = 4
const css = readFileSync(STYLE, 'utf8').replace(/@import[^;]+;/g, '')
const failures = []
for (const theme of ['light', 'dark']) {
  for (const [name, svg] of Object.entries(pictures)) {
    const rows = probes.filter(p => p.scene === name)
    if (rows.length === 0) continue
    await page.setViewportSize({ width: W * SCALE, height: H * SCALE })
    await page.setContent(`<html data-theme="${theme}"><head><style>${FACES}\n${css}\nbody{margin:0}</style></head><body><div style="width:${W * SCALE}px">${svg.replace('<svg ', `<svg width="${W * SCALE}" height="${H * SCALE}" `)}</div></body></html>`)
    await page.evaluate(() => document.fonts.ready)
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: W * SCALE, height: H * SCALE } })
    const centres = await page.evaluate(async ({ bytes, rows, SCALE }) => {
      const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
      const c = document.createElement('canvas'); c.width = bitmap.width; c.height = bitmap.height
      const ctx = c.getContext('2d'); ctx.drawImage(bitmap, 0, 0)
      const centre = ([x0, y0, x1, y1]) => {
        const X = Math.round(x0 * SCALE), Y = Math.round(y0 * SCALE)
        const w = Math.round((x1 - x0) * SCALE), h = Math.round((y1 - y0) * SCALE)
        const d = ctx.getImageData(X, Y, w, h).data
        const diff = i => Math.max(Math.abs(d[i] - d[0]), Math.abs(d[i + 1] - d[1]), Math.abs(d[i + 2] - d[2]))
        let most = 0
        for (let i = 0; i < d.length; i += 4) most = Math.max(most, diff(i))
        let top = null, bottom = null
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (diff((y * w + x) * 4) >= most / 2) { if (top === null) top = y; bottom = y }
        return top === null ? null : (Y + (top + bottom + 1) / 2) / SCALE
      }
      return rows.map(r => r.marks.map(m => centre(m.box)))
    }, { bytes: [...png], rows, SCALE })
    rows.forEach((r, i) => {
      const [ref, ...rest] = centres[i]
      rest.forEach((c, j) => {
        const off = c === null || ref === null ? NaN : c - ref
        if (!(Math.abs(off) <= MAX_OFF)) failures.push(`${name}, ${theme}: "${r.name}" ${r.marks[j + 1].what} is ${off.toFixed(2)} from its ${r.marks[0].what}`)
      })
    })
  }
}
await browser.close()
if (failures.length) throw new Error(`marks out of line:\n${failures.join('\n')}`)
console.log(`checked ${probes.length} rows in both themes: every mark within ${MAX_OFF} of its bullet`)
