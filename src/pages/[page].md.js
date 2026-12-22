// Every page as plain Markdown, at its address with .md after it (/features.md), for agents and other programs.
import { pages, plain, reply } from '../lib/site.mjs'
export const getStaticPaths = () => pages.map(page => ({ params: { page: page.name }, props: { page } }))
export const GET = ({ props }) => reply(plain(props.page), 'text/markdown')
