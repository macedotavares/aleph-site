import { getViteConfig } from 'astro/config'
import type { ViteUserConfig } from 'vitest/config'

// The unit tests alone; `e2e/` is Playwright's. Run through Astro's own
// config so a test can render a component (`test/inline.test.ts`). Astro
// carries its own copy of Vite's types, which don't know `test`, so the
// config is typed by Vitest's and handed over as Astro's.
const config: ViteUserConfig = {
  test: {
    include: ['test/**/*.test.ts'],
  },
}

export default getViteConfig(config as Parameters<typeof getViteConfig>[0])
