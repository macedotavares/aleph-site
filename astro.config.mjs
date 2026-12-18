// The site builds to static HTML with no integrations (docs/plans/website.md,
// decision 9). It reads `@aleph/shared` and `@aleph/org` from their source,
// so Vite may serve files from the sibling `aleph` checkout (this repository's
// parent folder holds both), and from this package's `node_modules`, where pnpm
// keeps the fonts the pages load.
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'astro/config'
import { BASE_PATH, SITE_URL } from './site.config.ts'

export default defineConfig({
  output: 'static',
  site: SITE_URL,
  base: BASE_PATH,
  vite: {
    server: {
      fs: {
        allow: [fileURLToPath(new URL('..', import.meta.url)), fileURLToPath(new URL('./node_modules', import.meta.url))],
      },
    },
  },
})
