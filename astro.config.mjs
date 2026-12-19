import { defineConfig } from 'astro/config'
import { BASE, SITE } from './site.config.mjs'

// A link or picture written in Markdown with an address starting with "/" gets the site's base
// path put in front, so authors write [Download](/download) whatever the site's address is.
function withBase() {
  const fix = url => (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') && !url.startsWith(BASE + '/') ? BASE + url : url)
  const walk = node => {
    if (node.type === 'link' || node.type === 'image') node.url = fix(node.url)
    for (const child of node.children ?? []) walk(child)
  }
  return tree => walk(tree)
}

// Static HTML into dist/.
export default defineConfig({
  output: 'static',
  site: SITE,
  base: BASE,
  markdown: { remarkPlugins: [withBase] },
})
