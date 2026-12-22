import { readFileSync } from 'node:fs'
import { posix, relative, resolve, dirname } from 'node:path'
import { defineConfig } from 'astro/config'
import { BASE, SITE } from './site.config.mjs'

const PAGES = resolve('src/pages')
const ILLUSTRATIONS = resolve('src/illustrations')
const PUBLIC = resolve('public')

// A PNG's width and height, from its header, so a screenshot keeps its own shape while it loads.
function pngSize(file) {
  const head = readFileSync(file).subarray(16, 24)
  return { width: head.readUInt32BE(0), height: head.readUInt32BE(4) }
}

// What a Markdown link or picture becomes, so you write the simplest address:
// - [Download](./download), [Roadmap](roadmap.md) or [Guide](/guide) all reach the page, whatever the
//   site's address is (a link relative to the page, with or without .md, or from the site's root);
// - a link to another site opens in a new tab;
// - a link titled "primary" or "secondary" is drawn as a button: [Download](./download "primary");
// - a picture titled "art" is one of the illustrations in src/illustrations/, drawn into the page so it takes
//   the site's fonts and the theme's colours: ![What it shows](illustrations/blocks "art"). They are made by
//   scripts/illustrations.mjs.
function links() {
  const external = url => /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(url)
  return (tree, file) => {
    const dir = posix.dirname(relative(PAGES, file.path).split('\\').join('/'))
    const walk = node => {
      if (node.type === 'image' && node.title === 'art') {
        const alt = String(node.alt ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;')
        const svg = readFileSync(resolve(ILLUSTRATIONS, posix.basename(node.url) + '.svg'), 'utf8')
        node.type = 'html'
        node.value = `<span class="art">${svg.trim().replace('<svg ', `<svg role="img" aria-label="${alt}" `)}</span>`
        return
      }
      if (node.type === 'link' || node.type === 'image') {
        const url = node.url
        const props = {}
        if (external(url)) {
          if (node.type === 'link' && /^https?:|^\/\//i.test(url)) Object.assign(props, { target: '_blank', rel: 'noopener noreferrer' })
        } else if (!url.startsWith('#')) {
          const [path, hash] = url.split('#')
          let to = path.startsWith('/') ? path : '/' + posix.normalize(posix.join(dir === '.' ? '' : dir, path))
          to = to.replace(/\.md$/, '').replace(/\/index$/, '/')
          if (!to.startsWith(BASE + '/') && to !== BASE) to = BASE + to
          node.url = to + (hash === undefined ? '' : '#' + hash)
        }
        if (node.type === 'image' && (node.title === 'shot' || node.title === 'crop')) {
          // A screenshot: ![What it shows](screenshots/graph "shot") draws public/screenshots/graph-light.png,
          // and graph-dark.png when the theme is dark (the visitor's choice in the top bar, or else their screen's).
          // Titled "crop", it is a close-up: it sits on a tinted panel, and a click opens it large.
          const alt = String(node.alt ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;')
          const size = theme => {
            const { width, height } = pngSize(resolve(PUBLIC, node.url.slice(BASE.length + 1) + `-${theme}.png`))
            return `width="${width}" height="${height}"`
          }
          const kind = node.title === 'crop' ? 'shot crop' : 'shot'
          node.type = 'html'
          node.value = `<span class="${kind}"><img class="for-light" src="${node.url}-light.png" alt="${alt}" ${size('light')} loading="lazy"><img class="for-dark" src="${node.url}-dark.png" alt="${alt}" ${size('dark')} loading="lazy"></span>`
          return
        }
        if (node.type === 'image' && node.title === 'clip') {
          // A silent recording: ![What it shows](clips/clone "clip") plays public/clips/clone-light.mp4, or the dark
          // one, with clone-light.png as its still. The layout's script plays the one in use while it's on screen.
          const alt = String(node.alt ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;')
          const video = theme => {
            const { width, height } = pngSize(resolve(PUBLIC, node.url.slice(BASE.length + 1) + `-${theme}.png`))
            return `<video class="for-${theme}" src="${node.url}-${theme}.mp4" poster="${node.url}-${theme}.png" width="${width}" height="${height}" aria-label="${alt}" muted loop playsinline preload="none"></video>`
          }
          node.type = 'html'
          node.value = `<span class="shot clip">${video('light')}${video('dark')}<button type="button" class="clip-button" hidden></button></span>`
          return
        }
        if (node.type === 'link' && (node.title === 'primary' || node.title === 'secondary')) {
          props.className = ['button', node.title]
          node.title = null
        }
        if (Object.keys(props).length > 0) node.data = { ...node.data, hProperties: { ...node.data?.hProperties, ...props } }
      }
      for (const child of node.children ?? []) walk(child)
    }
    walk(tree)
  }
}

// An accordion: a part of a page that folds each of its sections into a question you open. Write
// <!-- accordion --> before the first heading; the headings that follow at that heading's level become
// the lines you click, and what sits under each, up to the next one, is its answer. The accordion ends at
// <!-- /accordion -->, at a heading of a higher level, or at the end of the page. The markers are
// comments, so the Markdown still reads plainly anywhere else. Each question is a <details>, so it works
// with scripts off and from the keyboard, and the browser's find opens the answer it finds text in.
function accordion() {
  const marker = (node, word) => node.type === 'html' && new RegExp(`^<!--\\s*${word}\\s*-->$`).test(node.value.trim())
  return tree => {
    const out = []
    let level = null // the heading level of the questions, while inside an accordion
    let pending = false // after <!-- accordion -->, until its first heading
    let open = null // the question being filled
    for (const node of tree.children) {
      if (marker(node, 'accordion')) {
        pending = true
        level = null
        open = null
        continue
      }
      if (marker(node, '/accordion')) {
        pending = false
        level = null
        open = null
        continue
      }
      if (node.type === 'heading' && pending) {
        level = node.depth
        pending = false
      }
      if (node.type === 'heading' && level !== null && node.depth < level) {
        level = null
        open = null
      }
      if (node.type === 'heading' && node.depth === level) {
        open = { type: 'accordionItem', data: { hName: 'details', hProperties: { className: ['question'] } }, children: [] }
        open.children.push({ type: 'accordionLabel', data: { hName: 'summary' }, children: [node] })
        out.push(open)
      } else if (open) open.children.push(node)
      else out.push(node)
    }
    tree.children = out
  }
}

// Points, on the home page and Features: inside <div class="points">, each illustration or close-up and the heading and text after it
// become one point, <div class="point">, with the heading and text together in <div class="point-text">, so the
// stylesheet can set the picture beside its words. A point needs no picture: a heading alone starts one.
function points() {
  const isArt = node => node.type === 'paragraph' && node.children.length === 1 && node.children[0].type === 'image' && ['art', 'crop'].includes(node.children[0].title)
  const opens = node => node.type === 'html' && /^<div class="points">$/.test(node.value.trim())
  const closes = node => node.type === 'html' && node.value.trim() === '</div>'
  const point = () => {
    const text = { type: 'pointText', data: { hName: 'div', hProperties: { className: ['point-text'] } }, children: [] }
    return { node: { type: 'point', data: { hName: 'div', hProperties: { className: ['point'] } }, children: [text] }, text }
  }
  return tree => {
    const out = []
    let inside = false
    let open = null // the point being filled
    for (const node of tree.children) {
      if (!inside) {
        out.push(node)
        inside = opens(node)
        continue
      }
      if (closes(node)) {
        out.push(node)
        inside = false
        open = null
      } else if (isArt(node)) {
        open = point()
        open.node.children.unshift(node)
        out.push(open.node)
      } else if (node.type === 'heading') {
        if (open === null || open.text.children.some(n => n.type === 'heading')) {
          open = point()
          out.push(open.node)
        }
        open.text.children.push(node)
      } else if (open) open.text.children.push(node)
      else out.push(node)
    }
    tree.children = out
  }
}

// Static HTML into dist/.
export default defineConfig({
  output: 'static',
  site: SITE,
  base: BASE,
  markdown: { remarkPlugins: [points, links, accordion] },
})
