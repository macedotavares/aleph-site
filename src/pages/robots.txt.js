// Every crawler is welcome, search engines and AI agents alike. Crawlers only read this file at the root of a domain,
// so it takes effect once the site has a domain of its own (SITE and BASE in site.config.mjs).
import { reply, HOME } from '../lib/site.mjs'
export const GET = () => reply(`User-agent: *
Allow: /

Sitemap: ${HOME}sitemap.xml
`, 'text/plain')
