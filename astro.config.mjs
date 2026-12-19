import { defineConfig } from 'astro/config'

// Static HTML into dist/. Set `site` (and `base`, for an address like
// user.github.io/repo) when the site has a home.
export default defineConfig({
  output: 'static',
})
