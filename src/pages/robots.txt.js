// Every crawler is welcome, search engines and AI agents alike. Crawlers only read this file at the root of a domain,
// which is where the site is (SITE and BASE in site.config.mjs).
import { reply, HOME } from '../lib/site.mjs'
export const GET = () => reply(`User-agent: *
Allow: /

Sitemap: ${HOME}sitemap.xml
`, 'text/plain')
