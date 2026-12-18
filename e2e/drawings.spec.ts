// The drawings in the browser (docs/plans/website.md, Part 6, steps 3 and 4),
// on `/drawings`, which shows each once whatever the CMS's pages hold:
// - every bullet, chip and caret sits on its row's capitals, within 0.75px,
//   in both schemes (measured from the pixels, `e2e/ink.ts`);
// - each demo plays when its button is pressed, the button pressed while it
//   plays, and ends in its final state; a row travels on the way;
// - under reduced motion it reaches the same state with no transform;
// - pressed again while it plays, it stops and the drawing is as it was;
// - frames sampled during each demo, a screenshot of each drawing in both
//   schemes, and each demo's frames as the screen drew them (Chromium's
//   screencast), saved for review.

import AxeBuilder from '@axe-core/playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { centreBelow, elementInk, inkIn, textInk, type Ink } from '../../aleph/packages/desktop/e2e/ink.ts'
import { SEARCH } from '../src/lib/glyphs.ts'
import { present } from '@aleph/shared'

const DEMOS = ['outline-window', 'clones'] as const
const DRAWINGS = ['outline-window', 'the-file', 'clones', 'tags-and-properties', 'search-node', 'graph', 'phone'] as const
/** Capitals with flat tops and bottoms, and digits: the line's reference (round letters overshoot). */
const FLAT = /[ABDEFHIKLMNPRTVWXYZ0-9]/

async function open(page: Page, colorScheme: 'light' | 'dark', reducedMotion: 'reduce' | 'no-preference' = 'no-preference') {
  await page.emulateMedia({ colorScheme, reducedMotion })
  const response = await page.goto('drawings/')
  expect(response?.status()).toBe(200)
  await page.evaluate(() => document.fonts.ready)
}

const drawing = (page: Page, name: string) => page.locator(`.drawing[data-drawing="${name}"]`)

/** How far a mark's ink centre sits from the centre of the first flat capital or digit in `text`, in CSS px. */
async function offText(page: Page, mark: Ink, text: Locator): Promise<number> {
  const words = await text.evaluate((el) => {
    // The row's own words, without a chip's.
    const copy = el.cloneNode(true) as HTMLElement
    copy.querySelectorAll('.tag-slot').forEach((chip) => { chip.remove() })
    return copy.textContent
  })
  const capital = Array.from(words).find((ch) => FLAT.test(ch))
  if (capital === undefined) throw new Error(`no flat capital in "${words}"`)
  return centreBelow(mark, await textInk(page, text, capital))
}

/**
 * A bullet's ink. The magnifier's is its lens: its handle hangs below it,
 * as the app's does, so the lens alone, left of the handle, is read.
 */
async function bulletInk(page: Page, svg: Locator): Promise<Ink> {
  const d = await svg.evaluate((el) => el.querySelector('path')?.getAttribute('d') ?? '')
  if (d !== SEARCH) return elementInk(page, svg)
  const b = present(await svg.boundingBox())
  const ink = await inkIn(page, { x: b.x - 2, y: b.y - 2, width: b.width * (10 / 16) + 2, height: b.height + 4 })
  if (ink === null) throw new Error('the lens draws nothing')
  return ink
}

/**
 * Sets the drawing's top on a whole pixel. Inside a drawing every offset is
 * whole (the title's leading, the paddings, the rows' 24px lines), but the
 * page's flow above it is not (the body's 28.8px lines), and Chromium paints
 * a box on whole pixels while its text keeps the fraction: a chip on a row
 * at y.25 painted 0.75px below its text. What's measured here is the
 * drawing's own geometry.
 */
async function onWholePixel(figure: Locator) {
  await figure.evaluate((el: HTMLElement) => {
    const top = el.getBoundingClientRect().top + window.scrollY
    const fraction = top - Math.floor(top)
    if (fraction > 0.001) el.style.marginTop = `${1 - fraction}px`
  })
}

/** A chip's ink: its wash, which differs from the page by less than text does. */
async function chipInk(page: Page, chip: Locator): Promise<Ink> {
  const b = present(await chip.boundingBox())
  const ink = await inkIn(page, { x: b.x - 2, y: b.y - 2, width: b.width + 4, height: b.height + 4 }, 12)
  if (ink === null) throw new Error('the chip draws nothing')
  return ink
}

test.describe('marks beside text', () => {
  test.use({ deviceScaleFactor: 2 })

  for (const scheme of ['light', 'dark'] as const) {
    test(`every bullet, chip and caret sits on its row’s capitals, ${scheme}`, async ({ page }, info) => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await open(page, scheme)
      const offs: Record<string, number> = {}
      for (const name of DRAWINGS) {
        const figure = drawing(page, name)
        await onWholePixel(figure)
        await figure.scrollIntoViewIfNeeded()
        for (const row of await figure.locator('.outline-row').all()) {
          if (!(await row.isVisible())) continue
          const text = row.locator(':scope > .outline-text')
          const label = `${name}: ${(await text.innerText()).trim()}`
          offs[`${label} bullet`] = await offText(page, await bulletInk(page, row.locator(':scope > .outline-mark > .bullet > svg')), text)
          for (const [i, chip] of (await text.locator('.tag-chip').all()).entries()) {
            offs[`${label} chip ${i}`] = await offText(page, await chipInk(page, chip), text)
          }
          const caret = text.locator('.caret')
          if ((await caret.count()) > 0) offs[`${label} caret`] = await offText(page, await elementInk(page, caret, 1), text)
        }
        for (const cell of await figure.locator('.outline-field-key, .outline-field-value').all()) {
          const text = cell.locator(':scope > :last-child')
          offs[`${name}: field ${(await text.innerText()).trim()}`] = await offText(page, await elementInk(page, cell.locator(':scope > .outline-mark > .bullet > svg')), text)
        }
      }
      info.annotations.push({ type: 'offsets', description: JSON.stringify(offs) })
      expect(Object.keys(offs).length).toBeGreaterThan(30)
      const off = Object.entries(offs).filter(([, d]) => Math.abs(d) > 0.75).map(([label, d]) => `${label}: ${d.toFixed(2)}`)
      expect(off).toEqual([])
    })
  }
})

/** Records, every frame from now on, each named row's transform and opacity, into `window.__frames`. */
async function watchFrames(page: Page, name: string) {
  await page.evaluate((name) => {
    const inPage = <T,>(v: T | null | undefined): T => { if (v === null || v === undefined) throw new Error('expected a value'); return v }
    const w = window as unknown as { __frames: Array<{ transform: string; opacity: string }>; __watching: boolean }
    w.__frames = []
    w.__watching = true
    const figure = inPage(document.querySelector(`.drawing[data-drawing="${name}"]`))
    const step = () => {
      if (!w.__watching) return
      for (const row of figure.querySelectorAll<HTMLElement>('[data-row]')) {
        const s = getComputedStyle(row)
        w.__frames.push({ transform: s.transform, opacity: s.opacity })
      }
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, name)
}

async function framesSeen(page: Page) {
  return page.evaluate(() => {
    const w = window as unknown as { __frames: Array<{ transform: string; opacity: string }>; __watching: boolean }
    w.__watching = false
    return w.__frames
  })
}

/** The state each demo ends in. */
async function expectFinal(figure: Locator, name: (typeof DEMOS)[number]) {
  if (name === 'outline-window') {
    const moved = figure.locator('[data-row="parent"] > .outline-rows > [data-row="move"]')
    await expect(moved).toHaveCount(1)
    await expect(figure.locator('[data-row="parent"] > .outline-rows > li').last()).toHaveAttribute('data-row', 'move')
    expect(await moved.evaluate((el) => [el.style.transform, getComputedStyle(el).transform, getComputedStyle(el).opacity])).toEqual(['', 'none', '1'])
  } else {
    const places = figure.locator('[data-typed]')
    await expect(places).toHaveCount(2)
    for (const place of await places.all()) expect(await place.textContent()).toBe(await place.getAttribute('data-typed'))
    const rows = figure.locator('[data-row="first"] > .outline-text, [data-row="second"] > .outline-text')
    const [a, b] = await rows.allInnerTexts()
    expect(a).toBe(b)
  }
}

/** Plays a demo, saving a screenshot of the drawing as often as it can be taken until the demo ends. */
async function playSampling(page: Page, name: string, dir: string): Promise<number> {
  const figure = drawing(page, name)
  const button = figure.getByRole('button', { name: /^Play/ })
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  mkdirSync(dir, { recursive: true })
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  let i = 0
  while ((await figure.getAttribute('data-state')) === 'playing') {
    await figure.screenshot({ path: join(dir, `frame-${String(i++).padStart(3, '0')}.png`) })
  }
  await figure.screenshot({ path: join(dir, `frame-${String(i++).padStart(3, '0')}.png`) })
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  await expect(figure).toHaveAttribute('data-state', 'done')
  return i
}

for (const name of DEMOS) {
  test(`${name}: the demo plays to its final state, a row travelling on the way`, async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await open(page, 'light')
    const figure = drawing(page, name)
    await figure.scrollIntoViewIfNeeded()
    await expect(figure).toHaveAttribute('data-state', 'still')
    await watchFrames(page, name)
    const frames = await playSampling(page, name, info.outputPath(`frames-${name}`))
    const seen = await framesSeen(page)
    expect(frames).toBeGreaterThan(2)
    await expectFinal(figure, name)
    if (name === 'outline-window') expect(seen.some((f) => f.transform !== 'none')).toBe(true)
    // Typing is still.
    else expect(seen.every((f) => f.transform === 'none')).toBe(true)
  })

  test(`${name}: under reduced motion the demo reaches its final state with no transform`, async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await open(page, 'light', 'reduce')
    const figure = drawing(page, name)
    await figure.scrollIntoViewIfNeeded()
    await watchFrames(page, name)
    await playSampling(page, name, info.outputPath(`frames-${name}-reduced`))
    const seen = await framesSeen(page)
    await expectFinal(figure, name)
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every((f) => f.transform === 'none')).toBe(true)
    // The row that moves fades out and back in.
    if (name === 'outline-window') expect(seen.some((f) => Number(f.opacity) < 1)).toBe(true)
  })

  test(`${name}: pressed while it plays, the demo stops and the drawing is as it was`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await open(page, 'light')
    const figure = drawing(page, name)
    const stage = figure.locator('.drawing-stage')
    const start = await stage.innerHTML()
    const button = figure.getByRole('button', { name: /^Play/ })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'false')
    await expect(figure).toHaveAttribute('data-state', 'still')
    expect(await stage.innerHTML()).toBe(start)
    // It stays as it was: the stopped run changes nothing after.
    await page.waitForTimeout(3000)
    expect(await stage.innerHTML()).toBe(start)
    // And plays again from the start.
    await button.click()
    await expect(figure).toHaveAttribute('data-state', 'done', { timeout: 10_000 })
    await expectFinal(figure, name)
  })
}

test('nothing in a drawing moves until its button is pressed', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await open(page, 'light')
  const animated = await page.evaluate(() => document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.target?.closest('.drawing') != null).length)
  expect(animated).toBe(0)
  for (const name of DEMOS) await expect(drawing(page, name)).toHaveAttribute('data-state', 'still')
})

for (const scheme of ['light', 'dark'] as const) {
  test(`axe finds no violations among the drawings, ${scheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await open(page, scheme, 'reduce')
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  })
}

test('at a phone’s width each drawing fits, and the page doesn’t scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'light')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  for (const name of DRAWINGS) {
    const box = present(await drawing(page, name).boundingBox())
    expect(box.x, name).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width, name).toBeLessThanOrEqual(390)
  }
})

// ── For review: screenshots and recordings (Chromium, at device scale 1) ────

test.describe('for review', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Chromium draws the glass; screenshots at its device scale 1')
  test.use({ deviceScaleFactor: 1 })

  for (const scheme of ['light', 'dark'] as const) {
    test(`a screenshot of each drawing, ${scheme}`, async ({ page }, info) => {
      for (const [width, size] of [
        [1280, 'desktop'],
        [390, 'phone'],
      ] as const) {
        await page.setViewportSize({ width, height: 900 })
        await open(page, scheme, 'reduce')
        for (const name of DRAWINGS) {
          await drawing(page, name).screenshot({ path: info.outputPath(`${name}-${size}-${scheme}.png`), animations: 'disabled' })
        }
      }
    })
  }

  for (const name of DEMOS) {
    for (const scheme of ['light', 'dark'] as const) {
      test(`a recording of the ${name} demo, ${scheme}`, async ({ page }, info) => {
        await page.setViewportSize({ width: 1280, height: 900 })
        await open(page, scheme)
        const figure = drawing(page, name)
        await figure.scrollIntoViewIfNeeded()
        const box = present(await figure.boundingBox())
        const dir = info.outputPath(`recording-${name}-${scheme}`)
        mkdirSync(dir, { recursive: true })
        const cdp = await page.context().newCDPSession(page)
        const frames: Array<{ file: string; at: number }> = []
        cdp.on('Page.screencastFrame', (frame) => {
          const file = `frame-${String(frames.length).padStart(4, '0')}.png`
          writeFileSync(join(dir, file), Buffer.from(frame.data, 'base64'))
          frames.push({ file, at: frame.metadata.timestamp ?? Date.now() / 1000 })
          void cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId }).catch(() => {})
        })
        await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 })
        await page.waitForTimeout(500)
        await figure.getByRole('button', { name: /^Play/ }).click()
        await expect(figure).toHaveAttribute('data-state', 'done', { timeout: 10_000 })
        await page.waitForTimeout(800)
        await cdp.send('Page.stopScreencast')
        writeFileSync(join(dir, 'frames.json'), JSON.stringify({ crop: box, frames }, null, 2))
        expect(frames.length).toBeGreaterThan(5)
      })
    }
  }
})
