// The domain GitHub Pages serves the site at, read from the file called CNAME at the site's root. Every deploy replaces
// the whole gh-pages branch, so the build writes the file each time: without it GitHub would drop the domain.
import { SITE } from '../../site.config.mjs'
import { reply } from '../lib/site.mjs'
export const GET = () => reply(new URL(SITE).host + '\n', 'text/plain')
