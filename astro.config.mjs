import { posix, relative, resolve, dirname } from 'node:path'
import { defineConfig } from 'astro/config'
import { BASE, SITE } from './site.config.mjs'

const PAGES = resolve('src/pages')

// What a Markdown link or picture becomes, so you write the simplest address:
// - [Download](./download), [Roadmap](roadmap.md) or [Guide](/guide) all reach the page, whatever the
//   site's address is (a link relative to the page, with or without .md, or from the site's root);
// - a link to another site opens in a new tab;
// - a link titled "primary" or "secondary" is drawn as a button: [Download](./download "primary").
function links() {
  const external = url => /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(url)
  return (tree, file) => {
    const dir = posix.dirname(relative(PAGES, file.path).split('\\').join('/'))
    const walk = node => {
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
        if (node.type === 'image' && node.title === 'shot') {
          // A screenshot: ![What it shows](screenshots/graph "shot") draws public/screenshots/graph-light.png,
          // and graph-dark.png when the theme is dark (the visitor's choice in the footer, or else their screen's).
          const alt = String(node.alt ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;')
          node.type = 'html'
          node.value = `<span class="shot"><img class="for-light" src="${node.url}-light.png" alt="${alt}" width="1600" height="1025" loading="lazy"><img class="for-dark" src="${node.url}-dark.png" alt="${alt}" width="1600" height="1025" loading="lazy"></span>`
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

// Static HTML into dist/.
export default defineConfig({
  output: 'static',
  site: SITE,
  base: BASE,
  markdown: { remarkPlugins: [links] },
})
