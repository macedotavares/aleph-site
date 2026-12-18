// The site's frame in the browser: the eight pages of the map load with
// nothing fetched from another address and no accessibility violation, the
// header floats on its glass as the page scrolls under it, the current
// page's link carries the caret, the menu opens and closes below the
// breakpoint, and every mark beside text sits on its line's capitals.

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { centreBelow, elementInk, textInk } from '../../aleph/packages/desktop/e2e/ink.ts'
import { PAGES } from './cms.ts'
import { present } from '@aleph/shared'

/** A page's path under the site's base, as `pageHref` writes it. */
const path = (route: string) => (route === '/' ? '' : `${route.slice(1)}/`)
const INNER = present(PAGES[4])

async function open(page: Page, route: string, colorScheme: 'light' | 'dark' = 'light') {
  await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
  const response = await page.goto(path(route))
  expect(response?.status(), route).toBe(200)
  await page.evaluate(() => document.fonts.ready)
}

/** How far a mark's ink centre sits from the centre of the capital starting `label`, in CSS px. */
async function offCapital(page: Page, mark: Locator, label: Locator): Promise<number> {
  const capital = present((await label.innerText()).trim()[0])
  return Math.abs(centreBelow(await elementInk(page, mark), await textInk(page, label, capital)))
}

for (const p of PAGES) {
  test(`${p.route} loads with nothing from another address`, async ({ page, baseURL }) => {
    const origin = new URL(present(baseURL)).origin
    const outside: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.protocol === 'data:' || url.protocol === 'blob:') return
      if (url.origin !== origin) outside.push(request.url())
    })
    await open(page, p.route)
    await page.waitForLoadState('networkidle')
    await expect(page.locator('h1')).toHaveCount(1)
    // A page's h1 is its title; the home page's is its description, the
    // display line of its hero.
    await expect(page.locator('h1')).toHaveText(p.route === '/' ? p.note : p.title)
    await expect(page.locator('h2')).toHaveCount(p.sections.length)
    for (const s of p.sections) await expect(page.locator(`h2#${s.slug}`)).toHaveText(s.title)
    expect(outside).toEqual([])
  })

  test(`${p.route}: the current page's link carries the caret`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await open(page, p.route)
    const links = page.locator('.nav-link')
    await expect(links).toHaveCount(PAGES.length)
    const current = page.locator('.nav-link[aria-current="page"]')
    await expect(current).toHaveCount(1)
    await expect(current.locator('.caret')).toHaveCount(1)
    await expect(current.locator('.bullet')).toHaveCount(0)
    await expect(page.locator('.nav-link:not([aria-current]) .bullet-halo')).toHaveCount(PAGES.length - 1)
    await expect(page.locator('.nav-link:not([aria-current]) .caret')).toHaveCount(0)
  })

  for (const scheme of ['light', 'dark'] as const) {
    test(`${p.route}: axe finds no violations, ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await open(page, p.route, scheme)
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
    })
  }
}

test('the header stays at the top on its glass as the page scrolls under it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, INNER.route)
  const bar = page.locator('.header-bar')
  const top = present(await bar.boundingBox()).y
  expect(top).toBeGreaterThan(0)
  await page.evaluate(() => {
    window.scrollTo(0, 600)
  })
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500)
  expect(present(await bar.boundingBox()).y).toBeCloseTo(top, 0)
  const glass = await bar.evaluate((el) => {
    const s = getComputedStyle(el) as CSSStyleDeclaration & { webkitBackdropFilter?: string }
    return { filter: s.backdropFilter || s.webkitBackdropFilter || 'none', background: s.backgroundColor }
  })
  expect(glass.filter).not.toBe('none')
  expect(glass.filter).toContain('blur(')
  // The tint lets the page through.
  expect(glass.background).toMatch(/\/ 0\.\d+\)|rgba\(.*, 0\.\d+\)/)
  // What lies under the bar is the page's, scrolled there.
  const under = await page.evaluate(() => {
    const inPage = <T>(v: T | null | undefined): T => {
      if (v === null || v === undefined) throw new Error('expected a value')
      return v
    }
    const b = inPage(document.querySelector('.header-bar')).getBoundingClientRect()
    return document.elementsFromPoint(b.left + b.width / 2, b.top + b.height / 2).some((el) => el.closest('main') !== null)
  })
  expect(under).toBe(true)
})

test('a link jumps to its heading clear of the header', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, INNER.route)
  const slug = present(INNER.sections.at(-2)).slug
  await page.goto(`${path(INNER.route)}#${slug}`)
  const heading = present(await page.locator(`h2#${slug}`).boundingBox())
  const bar = present(await page.locator('.header-bar').boundingBox())
  expect(heading.y).toBeGreaterThan(bar.y + bar.height)
})

test('below the breakpoint the pages open in a menu on the glass', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, INNER.route)
  const button = page.getByRole('button', { name: 'Pages' })
  const panel = page.locator('.nav-panel')
  await expect(button).toBeVisible()
  await expect(panel).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

  await button.click()
  await expect(panel).toBeVisible()
  await expect(panel.locator('.nav-link')).toHaveCount(PAGES.length)
  await expect(panel.locator('.nav-link[aria-current="page"] .caret')).toHaveCount(1)
  const filter = await panel.evaluate((el) => {
    const s = getComputedStyle(el) as CSSStyleDeclaration & { webkitBackdropFilter?: string }
    return s.backdropFilter || s.webkitBackdropFilter || 'none'
  })
  expect(filter).toContain('blur(')
  // Tab goes from the button into the links. Safari's Tab reaches links
  // with Option held, unless "Press Tab to highlight each item" is on.
  await button.focus()
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
  await expect(panel.locator('.nav-link').first()).toBeFocused()
  // Esc closes it.
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()

  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
})

test('where the links don’t fit the bar they fold into the menu', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, INNER.route)
  await expect(page.locator('.nav')).not.toHaveClass(/is-folded/)
  await expect(page.getByRole('button', { name: 'Pages' })).toBeHidden()
  const tops = await page.locator('.nav-item').evaluateAll((items) => new Set(items.map((i) => (i as HTMLElement).offsetTop)).size)
  expect(tops).toBe(1)

  await page.setViewportSize({ width: 900, height: 900 })
  await expect(page.locator('.nav')).toHaveClass(/is-folded/)
  await expect(page.getByRole('button', { name: 'Pages' })).toBeVisible()
  await expect(page.locator('.nav-panel')).toBeHidden()
  const bar = present(await page.locator('.header-bar').boundingBox())
  expect(bar.height).toBeLessThan(80)
})

test('each mark beside text sits on its line’s capitals', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page, INNER.route)
  const offs: Record<string, number> = {}
  for (const link of await page.locator('.nav-link').all()) {
    const label = link.locator('span').last()
    offs[`nav ${await label.innerText()}`] = await offCapital(page, link.locator('.nav-mark > *'), label)
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Pages' }).click()
  await expect(page.locator('.nav-panel')).toBeVisible()
  await expect(page.locator('.nav-panel')).toHaveCSS('opacity', '1')
  // The ink is read against a plain ground: the glass shows the page's words
  // under it, which read as ink. Its geometry stays as it is.
  await page.locator('.nav-panel').evaluate((el) => {
    el.style.background = 'var(--surface)'
    el.style.backdropFilter = 'none'
  })
  for (const link of await page.locator('.nav-panel .nav-link').all()) {
    const label = link.locator('span').last()
    offs[`menu ${await label.innerText()}`] = await offCapital(page, link.locator('.nav-mark > *'), label)
  }
  const button = page.locator('.nav-button')
  offs.button = await offCapital(page, button.locator('.nav-mark > *'), button.locator('span').last())
  await page.keyboard.press('Escape')

  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, '/')
  const appWindow = page.locator('.app-window')
  await appWindow.scrollIntoViewIfNeeded()
  for (const row of await appWindow.locator('.outline-row').all()) {
    const text = row.locator(':scope > .outline-text')
    offs[`row ${await text.innerText()}`] = await offCapital(page, row.locator(':scope > .outline-mark > *'), text)
  }

  test.info().annotations.push({ type: 'offsets', description: JSON.stringify(offs) })
  for (const [name, off] of Object.entries(offs)) expect(off, name).toBeLessThanOrEqual(0.75)
})

for (const scheme of ['light', 'dark'] as const) {
  for (const [width, height, name] of [
    [1280, 900, 'desktop'],
    [390, 844, 'phone'],
  ] as const) {
    test(`screenshots of the home page and an inner page, ${name}, ${scheme}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height })
      for (const [route, slug] of [
        ['/', 'home'],
        [INNER.route, 'inner'],
      ] as const) {
        await open(page, route, scheme)
        await page.screenshot({ path: info.outputPath(`${slug}-${name}-${scheme}.png`), animations: 'disabled' })
        // Scrolled, the page under the glass.
        await page.evaluate(() => {
          window.scrollTo(0, 900)
        })
        await page.screenshot({ path: info.outputPath(`${slug}-${name}-${scheme}-scrolled.png`), animations: 'disabled' })
        await page.screenshot({ path: info.outputPath(`${slug}-${name}-${scheme}-full.png`), fullPage: true, animations: 'disabled' })
      }
    })
  }
}

for (const scheme of ['light', 'dark'] as const) {
  test(`screenshots of every page, desktop, ${scheme}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    for (const p of PAGES) {
      await open(page, p.route, scheme)
      const name = p.route === '/' ? 'home' : p.route.slice(1)
      await page.screenshot({ path: info.outputPath(`page-${name}-${scheme}.png`), fullPage: true, animations: 'disabled' })
    }
  })
}
