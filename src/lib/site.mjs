// What the machine-readable files share: every page, its address, and its text as plain Markdown.
import { BASE, SITE } from '../../site.config.mjs'

const files = import.meta.glob('../pages/*.md', { eager: true, query: '?raw', import: 'default' })
// The lines between a page's --- marks, read from its text. Importing the page for them would load the layout, which
// loads this file, and the preview server fails on that circle.
const matter = raw => Object.fromEntries([...(raw.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '').matchAll(/^(\w+):\s*(.*?)\s*$/gm)].map(([, key, value]) => [key, value.replace(/^(["'])(.*)\1$/, '$2')]))

export const HOME = SITE + BASE + '/'
// The home page first, then the pages in the footer's order.
export const pages = Object.keys(files)
  .map(path => {
    const name = path.split('/').at(-1).replace(/\.md$/, '')
    const info = matter(files[path])
    return { name, title: info.title, description: info.description ?? '', order: name === 'index' ? 0 : Number(info.footer ?? 99), raw: files[path], url: name === 'index' ? HOME : HOME + name, markdown: HOME + name + '.md' }
  })
  .sort((a, b) => a.order - b.order)

// A page as Markdown anyone can read: no layout tags or markers, whole addresses, and pictures by what they show.
export function plain(page) {
  const whole = url => (/^([a-z][a-z0-9+.-]*:|#)/i.test(url) ? url : HOME + url.replace(/^\.?\//, '').replace(/\.md(?=#|$)/, ''))
  const text = page.raw
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replace(/!\[([^\]]*)\]\(([^)\s]+)(?: "(\w+)")?\)/g, (_, alt, url, kind) => {
      if (kind === 'art') return `(Drawing: ${alt})`
      if (kind === 'shot' || kind === 'crop') return `![${alt}](${whole(url)}-light.png)`
      if (kind === 'clip') return `[Recording: ${alt}](${whole(url)}-light.mp4)`
      return `![${alt}](${whole(url)})`
    })
    .replace(/(?<!!)\[([^\]]+)\]\(([^)\s]+)(?: "\w+")?\)/g, (_, words, url) => `[${words}](${whole(url)})`)
    .replace(/<a href="([^"]+)">([^<]*)<\/a>/g, (_, url, words) => `[${words}](${whole(url)})`)
    .replace(/<br>/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/?(?:div|span|p|small)[^>]*>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return text + '\n'
}

export const reply = (body, type) => new Response(body, { headers: { 'content-type': type + '; charset=utf-8' } })
