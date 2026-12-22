// A short guide to the site for language models and agents (llmstxt.org): what Aleph is, and where each page's Markdown is.
import { pages, reply, HOME } from '../lib/site.mjs'
import { REPO } from '../../site.config.mjs'
const home = pages.find(p => p.name === 'index')
export const GET = () => reply(`# Aleph

> ${home.description}

Aleph is made by one person, Miguel Tavares. The Mac app is signed and is the tested one. Builds for Windows and Linux exist: a contributor has installed and started the Linux one, and the Windows one is untested. The app is licensed under GPL-3.0-or-later. Notes are Org files, so Emacs or any text editor can open them.

## Pages

${pages.filter(p => p !== home).map(p => `- [${p.title}](${p.markdown}): ${p.description}`).join('\n')}

## Code

- [Repository](${REPO}): the source code, the issues and the releases.

## Optional

- [The whole site in one file](${HOME}llms-full.txt): every page's text, one after the other.
`, 'text/plain')
