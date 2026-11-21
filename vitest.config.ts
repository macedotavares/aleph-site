import { defineConfig } from 'vitest/config'

// The unit tests alone; `e2e/` is Playwright's.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
  },
})
