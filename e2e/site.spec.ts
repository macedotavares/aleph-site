// The site in the browser (docs/plans/website.md, Part 1): the specimen
// loads, nothing is fetched from another address, its screenshots are kept
// for review, and the mark draws the icon's colours.

import { expect, test, type Page } from '@playwright/test'
import { centreBelow, colourDistance, elementInk, mainColour, textInk, type Rgb } from '../../desktop/e2e/ink.ts'
import { SITE_NAME } from '../site.config.ts'
import { FACTS, PAGES } from './cms.ts'
import { present } from '@aleph/shared'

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
  const box = present(await page.locator('.hero .mark').boundingBox())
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
  const origin = new URL(present(baseURL)).origin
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

// ── Pages from the CMS (docs/plans/website.md, Part 5) ─────────────────────

/** A page's path under the site's base, as `pageHref` writes it. */
const path = (route: string) => (route === '/' ? '' : `${route.slice(1)}/`)

async function openPage(page: Page, route: string, reducedMotion: 'reduce' | 'no-preference' = 'reduce') {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion })
  const response = await page.goto(path(route))
  expect(response?.status(), route).toBe(200)
  await page.evaluate(() => document.fonts.ready)
}

test('every internal link and anchor resolves', async ({ page, request, baseURL }) => {
  const origin = new URL(present(baseURL)).origin
  const html = new Map<string, string>()
  const failures: string[] = []
  const read = async (url: URL) => {
    const inPage = <T>(v: T | null | undefined): T => {
      if (v === null || v === undefined) throw new Error('expected a value')
      return v
    }
    const key = url.origin + url.pathname
    if (!html.has(key)) {
      const response = await request.get(key)
      if (response.status() !== 200) failures.push(`${key}: ${response.status()}`)
      html.set(key, response.status() === 200 ? await response.text() : '')
    }
    return inPage(html.get(key))
  }
  for (const p of PAGES) {
    await openPage(page, p.route)
    const hrefs = await page.locator('a[href]').evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href))
    for (const href of new Set(hrefs)) {
      const url = new URL(href)
      if (url.origin !== origin) continue
      const body = await read(url)
      if (url.hash !== '' && !body.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`)) failures.push(`${p.route}: ${href} has no such anchor`)
    }
  }
  expect(failures).toEqual([])
})

test('every page links its icons and its picture, and they answer', async ({ page, request, baseURL }) => {
  const origin = new URL(present(baseURL)).origin
  await openPage(page, '/')
  const icons = await page.evaluate(() =>
    ['link[rel="icon"]', 'link[rel="apple-touch-icon"]', 'meta[property="og:image"]'].map((selector) => {
      const el = document.querySelector(selector)
      return el?.getAttribute('href') ?? el?.getAttribute('content') ?? null
    }),
  )
  for (const address of icons) {
    expect(address).not.toBeNull()
    // The picture's address is the published one; it is served here at the same path.
    const response = await request.get(origin + new URL(present(address), origin).pathname)
    expect(response.status(), present(address)).toBe(200)
  }
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', SITE_NAME)
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image')
})

test('the caret breathes, and blinks under reduced motion', async ({ page }) => {
  await openPage(page, '/', 'no-preference')
  const caret = page.locator('.home-caret .caret')
  await expect(caret).toHaveCSS('animation-name', /breathe/)
  await openPage(page, '/', 'reduce')
  await expect(caret).toHaveCSS('animation-name', /blink/)
  await expect(caret).toHaveCSS('animation-timing-function', /steps/)
})

test.describe('list bullets', () => {
  // Measured at a Retina display's scale, where a pixel is half a CSS pixel.
  test.use({ deviceScaleFactor: 2 })

  test('each list bullet sits on its line’s capitals', async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    const offs: Record<string, number> = {}
    for (const p of PAGES) {
      await openPage(page, p.route)
      const items = page.locator('main .list > li')
      const starting: number[] = []
      // A capital with flat top and bottom is the line's reference. A round one
      // overshoots; an O in WebKit read a whole pixel off while the C and S
      // beside it read true, so the round letters are left out.
      // The line starts in plain text: a link's underline draws under the capital's ink.
      const flags = await items.evaluateAll((lis) =>
        lis.map((li) => {
          const text = li.querySelector(':scope > .list-body > p')
          return text?.firstChild?.nodeType === Node.TEXT_NODE && /^[ABDEFHIKLMNPRTVWXYZ]/.test(text.textContent ?? '')
        }),
      )
      flags.forEach((ok, i) => ok && starting.push(i))
      // A few on each page, spread down it, nested items among them.
      const step = Math.max(1, Math.floor(starting.length / 5))
      for (const i of starting.filter((_, k) => k % step === 0).slice(0, 5)) {
        const item = items.nth(i)
        await item.scrollIntoViewIfNeeded()
        const text = item.locator(':scope > .list-body > p')
        const capital = present((await text.innerText()).trim()[0])
        const off = centreBelow(await elementInk(page, item.locator(':scope > .list-mark > .bullet')), await textInk(page, text, capital))
        offs[`${p.route} #${i} ${capital}`] = Math.abs(off)
      }
    }
    info.annotations.push({ type: 'offsets', description: JSON.stringify(offs) })
    expect(Object.keys(offs).length).toBeGreaterThan(10)
    for (const [name, off] of Object.entries(offs)) expect(off, name).toBeLessThanOrEqual(0.75)
  })
})

test('the compared table: a header row, a name for each row, and its caption', async ({ page }) => {
  const compared = present(PAGES.find((p) => p.route === '/compared'))
  const table = present(compared.sections.flatMap((s) => s.blocks).find((b) => b.kind === 'table'))
  if (table.kind !== 'table') throw new Error('no table')
  await page.setViewportSize({ width: 390, height: 844 })
  await openPage(page, '/compared')
  await expect(page.locator('.table thead th[scope="col"]')).toHaveCount(table.header.filter((cell) => cell.length > 0).length)
  await expect(page.locator('.table tbody tr')).toHaveCount(table.rows.length)
  await expect(page.locator('.table tbody th[scope="row"]')).toHaveCount(table.rows.length)
  await expect(page.locator('.table caption')).toHaveText(table.note)
  // Wider than the screen, it scrolls inside its frame, not the page.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  const frame = page.locator('.table-frame')
  expect(await frame.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  await frame.focus()
  await expect(frame).toBeFocused()
})

test('the commits by month: a bar and a figure for each month, and a text table behind them', async ({ page }) => {
  await openPage(page, '/how-its-made')
  const months = FACTS.commitsByMonth
  await expect(page.locator('.chart-column')).toHaveCount(months.length)
  await expect(page.locator('.chart .visually-hidden tbody tr')).toHaveCount(months.length)
  const heights = await page.locator('.chart-bar').evaluateAll((bars) => bars.map((b) => b.getBoundingClientRect().height))
  const busiest = Math.max(...months.map((m) => m.commits))
  months.forEach((m, i) => {
    const expected = (m.commits / busiest) * present(heights[months.findIndex((x) => x.commits === busiest)])
    expect(present(heights[i]), m.month).toBeCloseTo(expected, 0)
  })
})

test('a page that states numbers ends with the day they are as of', async ({ page }) => {
  await openPage(page, '/how-its-made')
  await expect(page.locator('main .note').last()).toHaveText(/^Numbers as of \d{1,2} [A-Z][a-z]+ 20\d\d\.$/)
  await expect(page.locator('main')).not.toContainText('{{{')
  await openPage(page, '/roadmap')
  await expect(page.locator('main')).not.toContainText('Numbers as of')
})
