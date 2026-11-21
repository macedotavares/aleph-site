import { defineConfig, devices } from '@playwright/test'
import { BASE_PATH } from './site.config.ts'

// The built site, served by `astro preview`, in Chromium and WebKit, one
// worker. `SITE_URL` points the same specs at a site served elsewhere (the
// live one, once deployed).
// `--ignore-lock` keeps `astro preview` in the foreground, where Playwright
// can stop it: Astro 7 moves it to the background when it detects an agent.
const PORT = 4329
const live = process.env.SITE_URL
const baseURL = `${(live ?? `http://localhost:${PORT}${BASE_PATH}`).replace(/\/$/, '')}/`

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  fullyParallel: false,
  reporter: [['list']],
  use: { baseURL },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  ...(live === undefined && {
    webServer: {
      command: `pnpm build && pnpm preview --port ${PORT} --ignore-lock`,
      // Ready once a page answers; the site has no home page until Part 5.
      url: `${baseURL}specimen/`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  }),
})
