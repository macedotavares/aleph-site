// Every page's address, for search engines.
import { pages, reply } from '../lib/site.mjs'
export const GET = () => reply(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(p => `  <url><loc>${p.url}</loc></url>`).join('\n')}
</urlset>
`, 'application/xml')
