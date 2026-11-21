// The site in the browser (docs/plans/website.md, Part 1): the specimen
// loads, nothing is fetched from another address, its screenshots are kept
// for review, and the mark draws the icon's colours.

import { expect, test, type Page } from '@playwright/test'
import { colourDistance, mainColour, type Rgb } from '../../desktop/e2e/ink.ts'
import { SITE_NAME } from '../site.config.ts'

const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]

/** OKLab lightness, 0 to 1. */
function lightness([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const [lr, lg, lb] = [lin(r), lin(g), lin(b)]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
}

/**
 * The points of the reference image measured in the plan (Read and
 * measured), on its 1024 grid, with the colour each measured.
 */
const POINTS = {
  ground: { at: [150, 300], colour: '#f3f4eb' },
  haloStart: { at: [281, 320], colour: '#744cc1' },
  haloEnd: { at: [663, 702], colour: '#b95c9a' },
  bullet: { at: [472, 511], colour: '#f1eff1' },
  caretStart: { at: [759, 230], colour: '#fc688a' },
  caretEnd: { at: [759, 793], colour: '#e7446e' },
  overlap: { at: [735, 511], colour: '#ac2c4c' },
} as const
/** Beside the overlap: the halo to its left, the caret to its right. */
const HALO_BESIDE: readonly [number, number] = [700, 511]
const CARET_BESIDE: readonly [number, number] = [785, 511]

/** The colour the page draws at a point of the mark's 1024 grid. */
async function colourAt(page: Page, [gx, gy]: readonly [number, number]): Promise<Rgb> {
  const box = (await page.locator('.hero .mark').boundingBox())!
  // viewBox 186 200 620 622, centred in its box as SVG's default places it.
  const scale = Math.min(box.width / 620, box.height / 622)
  const x = box.x + (box.width - 620 * scale) / 2 + (gx - 186) * scale
  const y = box.y + (box.height - 622 * scale) / 2 + (gy - 200) * scale
  return mainColour(page, { x: x - 1.5, y: y - 1.5, width: 3, height: 3 })
}

async function openSpecimen(page: Page, colorScheme: 'light' | 'dark') {
  await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
  const response = await page.goto('specimen')
  expect(response?.status()).toBe(200)
  await page.evaluate(() => document.fonts.ready)
}

test('the specimen loads', async ({ page }) => {
  await openSpecimen(page, 'light')
  await expect(page.locator('h1')).toHaveText(SITE_NAME)
  await expect(page.locator('.hero .mark')).toHaveAttribute('aria-label', SITE_NAME)
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
})

test('no request leaves the site’s address', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const outside: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.protocol === 'data:' || url.protocol === 'blob:') return
    if (url.origin !== origin) outside.push(request.url())
  })
  await openSpecimen(page, 'light')
  await page.waitForLoadState('networkidle')
  expect(outside).toEqual([])
})

for (const scheme of ['light', 'dark'] as const) {
  test(`a screenshot of the specimen, ${scheme}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, scheme)
    await page.screenshot({ path: info.outputPath(`specimen-${scheme}.png`), fullPage: true, animations: 'disabled' })
  })
}

test('the mark draws the icon’s colours, light', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'light')
  const distances: Record<string, number> = {}
  for (const [name, point] of Object.entries(POINTS)) {
    distances[name] = colourDistance(await colourAt(page, point.at), hex(point.colour))
  }
  info.annotations.push({ type: 'distances', description: JSON.stringify(distances) })
  for (const [name, d] of Object.entries(distances)) {
    // The overlap is the blend's (decision 23), checked below: no CSS blend
    // gives the reference's colour there.
    if (name === 'overlap') continue
    expect(d, name).toBeLessThan(0.03)
  }
  // Where the caret crosses the halo, it darkens.
  const overlap = lightness(await colourAt(page, POINTS.overlap.at))
  expect(overlap).toBeLessThan(lightness(await colourAt(page, HALO_BESIDE)))
  expect(overlap).toBeLessThan(lightness(await colourAt(page, CARET_BESIDE)))
})

test('the mark draws the icon’s colours, dark', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'dark')
  for (const name of ['haloStart', 'haloEnd', 'bullet', 'caretStart', 'caretEnd'] as const) {
    const point = POINTS[name]
    expect(colourDistance(await colourAt(page, point.at), hex(point.colour)), name).toBeLessThan(0.03)
  }
  // Where the caret crosses the halo, it lightens.
  const overlap = lightness(await colourAt(page, POINTS.overlap.at))
  expect(overlap).toBeGreaterThan(lightness(await colourAt(page, HALO_BESIDE)))
  expect(overlap).toBeGreaterThanOrEqual(lightness(await colourAt(page, CARET_BESIDE)) - 0.005)
})
