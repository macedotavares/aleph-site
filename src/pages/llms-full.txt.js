// The whole site as one Markdown text, for a language model that wants everything at once.
import { pages, plain, reply } from '../lib/site.mjs'
export const GET = () => reply(pages.map(p => `<!-- ${p.url} -->\n\n${plain(p)}`).join('\n---\n\n'), 'text/plain')
