// Makes `public/og.png`, the picture a shared link shows. Run by hand when the
// mark or the home page's description changes:
//   MAKE_OG=1 pnpm test:e2e og.spec.ts --project=chromium
// It is skipped in an ordinary run, which would otherwise rewrite the file.

import { join } from 'node:path'
import { expect, test } from '@playwright/test'

test.skip(process.env.MAKE_OG === undefined, 'Run by hand: MAKE_OG=1')

test('makes the picture a shared link shows', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 630 })
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  const response = await page.goto('og')
  expect(response?.status()).toBe(200)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: join(import.meta.dirname, '../public/og.png'), animations: 'disabled' })
})
