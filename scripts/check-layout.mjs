// Opens every built page in a real browser at phone to desktop widths and fails when the
// layout breaks: sideways scrolling, a menu or footer link wrapped onto two lines, a link
// running off the screen, an image wider than its column, or a page with no menu at all.
// Run it with `pnpm check`. It reads only the finished site in dist/.
import { createServer } from 'node:http'
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { BASE, SITE } from '../site.config.mjs'

const dist = resolve('dist')
// 704 (44rem) is the narrowest width that holds the name, the menu and the buttons on one line.
const WIDTHS = [320, 375, 390, 480, 600, 704, 768, 1024, 1440]
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.gif': 'image/gif' }

function pagesIn(dir, base = '') {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return pagesIn(path, `${base}/${name}`)
    return name === 'index.html' ? [base || '/'] : []
  })
}

if (!existsSync(dist)) {
  console.error('No dist/: run `pnpm build` first (`pnpm check` does).')
  process.exit(2)
}

const server = createServer((req, res) => {
  // The site is served under its base path, as it is published.
  const asked = decodeURIComponent(req.url.split('?')[0])
  if (asked !== BASE && !asked.startsWith(BASE + '/')) {
    res.writeHead(404).end('not found')
    return
  }
  let path = join(dist, asked.slice(BASE.length))
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html')
  if (!existsSync(path)) {
    res.writeHead(404).end('not found')
    return
  }
  res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path))
})
await new Promise(done => server.listen(0, done))
const origin = `http://localhost:${server.address().port}`

// Real scrollbars (headless hides them), so a page with one and a page without can be compared.
const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] })
const anchors = new Map()
const linkedFrom = new Map()
const problems = []
// The checks below don't depend on one another, so they run side by side.
const jobs = []
const checkPage = async page => {
  for (const scheme of ['light', 'dark']) {
    for (const width of WIDTHS) {
      const tab = await browser.newPage({ viewport: { width, height: 800 }, colorScheme: scheme })
      await tab.goto(origin + BASE + page, { waitUntil: 'networkidle' })
      const found = await tab.evaluate(() => {
        const out = []
        const doc = document.documentElement
        if (doc.scrollWidth > doc.clientWidth) out.push(`the page scrolls sideways (${doc.scrollWidth}px in ${doc.clientWidth}px)`)
        if (!document.querySelector('header nav a')) out.push('no menu: the page has no layout, or no page has a menu number')
        // The stylesheet's address changes with its content, or a browser that kept the old one draws a new page with old styles.
        if (!document.querySelector('link[rel="stylesheet"][href*="style.css?v="]')) out.push('the stylesheet is linked without its fingerprint (?v=), so browsers can keep an old copy')
        for (const a of document.querySelectorAll('header a, footer a, main .button')) {
          const r = a.getBoundingClientRect()
          const line = parseFloat(getComputedStyle(a).lineHeight) || 24
          if (!a.classList.contains('button') && r.height > line * 1.5) out.push(`link "${a.textContent.trim()}" wraps onto two lines`)
          if (r.right > doc.clientWidth + 0.5 || r.left < -0.5) out.push(`link "${a.textContent.trim()}" runs off the screen`)
        }
        // Buttons are tall enough to hit and can be read; links to other sites open in a new tab.
        const rgb = css => css.match(/[\d.]+/g).slice(0, 3).map(Number)
        const light = ([r, g, b]) => [r, g, b].map(v => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0)
        const ratio = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)
        for (const button of document.querySelectorAll('main .button')) {
          const style = getComputedStyle(button)
          if (button.getBoundingClientRect().height < 44) out.push('button "' + button.textContent.trim() + '" is under 44px tall')
          const behind = style.backgroundColor === 'rgba(0, 0, 0, 0)' ? getComputedStyle(document.body).backgroundColor : style.backgroundColor
          if (ratio(rgb(style.color), rgb(behind)) < 4.5) out.push('button "' + button.textContent.trim() + '" has too little contrast')
          if (!button.classList.contains('primary') && !button.classList.contains('secondary')) out.push('a button that is neither primary nor secondary')
        }
        for (const a of document.querySelectorAll('main a[href^="http"]'))
          if (a.target !== '_blank' || !a.rel.includes('noopener')) out.push('the link to ' + a.hostname + ' does not open in a new tab')
        for (const el of document.querySelectorAll('main img, main video, main iframe, main table, main pre')) {
          const r = el.getBoundingClientRect()
          if (r.right > doc.clientWidth + 0.5) out.push(`a ${el.tagName.toLowerCase()} is wider than the screen`)
        }
        // On one row, the name and the menu's words sit on the same centre line.
        const textBox = el => {
          const range = document.createRange()
          const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
          let last
          while (words.nextNode()) last = words.currentNode
          range.selectNodeContents(last)
          return range.getBoundingClientRect()
        }
        const nameBox = textBox(document.querySelector('header .name'))
        const menuBox = textBox(document.querySelector('header nav a'))
        if (menuBox.top < nameBox.bottom && Math.abs((nameBox.top + nameBox.bottom) / 2 - (menuBox.top + menuBox.bottom) / 2) > 0.75) out.push('the name and the menu are not on one line')
        const links = [...document.querySelectorAll('header a')].map(a => a.getBoundingClientRect())
        for (let i = 0; i < links.length; i++)
          for (let j = i + 1; j < links.length; j++) {
            const a = links[i], b = links[j]
            if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push('two header links overlap')
          }
        // The theme button shares a line: the menu's, after its last link, or the name's, at the right, where the
        // menu takes the rows below. Never a row of its own.
        const middle = el => { const r = el.getBoundingClientRect(); return (r.top + r.bottom) / 2 }
        const theme = document.querySelector('.theme')
        const lastLink = [...document.querySelectorAll('header nav a')].at(-1)
        const besideName = Math.abs(middle(theme) - middle(document.querySelector('header .name'))) < 2
        const besideMenu = Math.abs(middle(theme) - middle(lastLink)) < 2 && theme.getBoundingClientRect().left > lastLink.getBoundingClientRect().right
        if (!besideName && !besideMenu) out.push('the theme button sits on a row of its own')
        // On the name's line, the icon ends where the frame's text ends.
        const icon = [...theme.querySelectorAll('svg')].find(s => getComputedStyle(s).display !== 'none')
        const header = document.querySelector('header')
        const textEdge = header.getBoundingClientRect().right - parseFloat(getComputedStyle(header).paddingRight)
        if (besideName && !besideMenu && Math.abs(icon.getBoundingClientRect().right - textEdge) > 0.5) out.push(`the theme icon ends ${Math.round(textEdge - icon.getBoundingClientRect().right)}px short of the frame's right edge`)
        return [...new Set(out)]
      })
      // The header and the text column sit in the same place on every page.
      const spots = await tab.evaluate(() => {
        const left = sel => document.querySelector(sel)?.getBoundingClientRect().left
        return { logo: left('header .name'), menu: left('header nav a'), text: left('main > *') }
      })
      if (Math.abs(spots.logo - spots.text) > 0.5) found.push('the logo and the text do not share a left edge')
      const key = `${width}${scheme}`
      const first = anchors.get(key)
      if (first === undefined) anchors.set(key, { page, ...spots })
      else
        for (const part of ['logo', 'menu', 'text'])
          if (Math.abs(first[part] - spots[part]) > 0.5) found.push(`the ${part} sits ${Math.round(spots[part] - first[part])}px from where it sits on ${first.page} (a scrollbar shifting the layout?)`)
      // The top bar stays on screen, hides when you scroll down and returns when you scroll up (a tall filler makes any page scrollable).
      if (width === 768 && scheme === 'light') {
        await tab.setViewportSize({ width, height: 400 })
        await tab.evaluate(() => {
          const filler = document.createElement('div')
          filler.style.height = '4000px'
          document.querySelector('main').append(filler)
        })
        // A scroll, then two frames: the bar's script reads the scroll in the frame after it, so the next scroll is
        // seen as a move of its own.
        const scrollTo = y => tab.evaluate(y => {
          window.scrollTo(0, y)
          return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
        }, y)
        // The bar slides for 0.2 s, and a busy machine can hold a frame back for longer (GitHub's runner did, on
        // 2026-12-22). So the check waits up to 3 s for the bar to arrive, and only a bar that never arrives fails it.
        const barReaches = async (place, problem) => {
          const arrived = await tab.waitForFunction(place, null, { timeout: 3000 }).then(() => true, () => false)
          if (arrived) return
          const seen = await tab.evaluate(() => {
            const bar = document.querySelector('.bar')
            return `its top at ${Math.round(bar.getBoundingClientRect().top)}px, the page scrolled ${Math.round(scrollY)}px, its classes "${bar.className}"`
          })
          found.push(`${problem} (after 3 s: ${seen})`)
        }
        const top = () => document.querySelector('.bar').getBoundingClientRect().top
        await scrollTo(0)
        await barReaches(`(${top})() === 0`, 'the top bar is not at the top of the page')
        await scrollTo(300)
        await barReaches(`(${top})() < -1`, 'the top bar does not hide when scrolling down')
        await scrollTo(1500)
        await scrollTo(1450)
        await barReaches(`Math.abs((${top})()) <= 1`, 'the top bar does not return when scrolling up')
        await scrollTo(3000)
        await barReaches(`(${top})() < -1`, 'the top bar does not hide again when scrolling down')
        await tab.focus('.bar nav a')
        await barReaches(`Math.abs((${top})()) <= 1`, 'the top bar does not return when a link in it takes focus')
        await tab.setViewportSize({ width, height: 800 })
      }
      // Every link, picture and file the page names exists at the address it names (once a page).
      if (width === WIDTHS[0] && scheme === 'light') {
        const addresses = await tab.evaluate(() =>
          [...new Set([...document.querySelectorAll('a[href], img[src], link[href], source[srcset]')].map(e => e.href || e.src || new URL(e.srcset, location.href).href).filter(u => u.startsWith(location.origin)))],
        )
        linkedFrom.set(page, addresses.map(url => new URL(url).pathname.replace(/\/$/, '')))
        for (const url of addresses) {
          const reply = await tab.request.get(url.split('#')[0])
          if (!reply.ok()) found.push(`${url.replace(origin, '')} does not exist (a link or picture that is missing the site's base path, or points at a page that is not there)`)
        }
      }
      for (const f of found) problems.push(`${page} at ${width}px, ${scheme}: ${f}`)
      await tab.close()
    }
  }
}
// Three pages at a time: fast, and light enough that a busy machine still draws every frame the checks wait for.
const waitingPages = pagesIn(dist)
jobs.push(...[1, 2, 3].map(async () => { while (waitingPages.length > 0) await checkPage(waitingPages.shift()) }))
jobs.push((async () => {
// The theme button: it starts on Auto, which follows the screen; each click steps to Light, Dark and back to
// Auto. Light and Dark override the screen's scheme and stay after a reload. Each screenshot follows the theme,
// only the one in use is fetched, and the button shows the icon of the theme in use. Tried on the name's line
// (390) and after the menu (1024).
{
  const shotsPage = pagesIn(dist).find(p => /features/.test(p)) ?? pagesIn(dist)[0]
  const state = tab => tab.evaluate(() => {
    const shown = [...document.querySelectorAll('.shot img')].filter(i => getComputedStyle(i).display !== 'none')
    const button = document.querySelector('.theme')
    return {
      background: getComputedStyle(document.body).backgroundColor,
      shots: shown.map(i => (i.src.match(/-(light|dark)\.png/) ?? [])[1]),
      label: button.getAttribute('aria-label'),
      icons: [...button.querySelectorAll('svg')].filter(i => getComputedStyle(i).display !== 'none').map(i => i.getAttribute('class')),
    }
  })
  const dark = 'rgb(22, 22, 24)', light = 'rgb(250, 250, 250)'
  for (const width of [390, 1024])
    for (const screen of ['light', 'dark']) {
      const context = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: screen })
      const tab = await context.newPage()
      await tab.goto(origin + BASE + shotsPage, { waitUntil: 'networkidle' })
      const expect = (what, got, want, why) => {
        if (JSON.stringify(got) !== JSON.stringify(want)) problems.push(`theme button at ${width}px, screen ${screen}: ${what} is ${JSON.stringify(got)}, expected ${JSON.stringify(want)} (${why})`)
      }
      const follows = screen === 'dark' ? dark : light
      let s = await state(tab)
      expect('the start', [s.label, s.icons, s.background], ['Theme: Auto', ['icon-auto'], follows], 'Auto follows the screen until a choice is made')
      expect('screenshots', [...new Set(s.shots)], [screen], 'Auto follows the screen')
      for (const [choice, bg] of [['light', light], ['dark', dark]]) {
        await tab.locator('.theme').click()
        s = await state(tab)
        const name = choice[0].toUpperCase() + choice.slice(1)
        expect(`after a click to ${choice}`, [s.label, s.icons, s.background], [`Theme: ${name}`, [`icon-${choice}`], bg], 'the choice beats the screen')
        expect(`screenshots after ${choice}`, [...new Set(s.shots)], [choice], 'the pictures follow the choice')
        await tab.reload({ waitUntil: 'networkidle' })
        s = await state(tab)
        expect(`${choice} after a reload`, [s.label, s.background], [`Theme: ${name}`, bg], 'the choice is kept')
      }
      await tab.locator('.theme').click()
      s = await state(tab)
      expect('after a click back to Auto', [s.label, s.icons, s.background], ['Theme: Auto', ['icon-auto'], follows], 'Auto hands the choice back')
      await context.close()
    }
}
})())
jobs.push((async () => {
// An accordion (the FAQ): every answer starts closed, a click or Enter on its question opens and closes it,
// a link to a question opens that one alone, and the line you click is tall enough to hit.
for (const page of pagesIn(dist)) {
  const tab = await browser.newPage({ viewport: { width: 375, height: 800 } })
  await tab.goto(origin + BASE + page, { waitUntil: 'networkidle' })
  const questions = tab.locator('main details.question')
  const count = await questions.count()
  if (count > 0) {
    const fail = what => problems.push(`${page}, accordion: ${what}`)
    const opened = () => tab.evaluate(() => [...document.querySelectorAll('main details.question')].map(d => d.open))
    if ((await opened()).some(Boolean)) fail('an answer is open before anyone opens it')
    for (let i = 0; i < count; i++) {
      const summary = questions.nth(i).locator('summary')
      if ((await summary.boundingBox()).height < 44) fail(`question ${i + 1} is under 44px tall`)
      if ((await summary.locator('h1, h2, h3, h4, h5, h6').count()) !== 1) fail(`question ${i + 1} is not a heading`)
    }
    const first = questions.first().locator('summary')
    await first.click()
    if (!(await opened())[0]) fail('a click does not open the answer')
    await first.click()
    if ((await opened())[0]) fail('a second click does not close the answer')
    await first.focus()
    await tab.keyboard.press('Enter')
    if (!(await opened())[0]) fail('Enter does not open the answer')
    const id = await questions.last().locator('summary').locator('h1, h2, h3, h4, h5, h6').getAttribute('id')
    await tab.goto('about:blank')
    await tab.goto(origin + BASE + page + '#' + id, { waitUntil: 'networkidle' })
    const state = await opened()
    if (!state.at(-1) || state.slice(0, -1).some(Boolean)) fail(`a link to #${id} opens ${JSON.stringify(state)}, not the last answer alone`)
  }
  await tab.close()
}
})())
jobs.push((async () => {
// The table of contents, on a page with `contents: true`. On a wide screen (1440) its list sits in the margin, clear of the text
// and the pictures, and stays in view as you scroll; a click on a section brings that heading to the top and marks its
// link alone. On a narrower one (390, 1024) the list is hidden, and a row under the top bar's name and menu has a
// button that opens it in a panel under the bar that fits the screen. Escape closes the panel, and so does choosing a
// section, which brings that heading into view clear of the bar, going down and going back up. A page without the
// setting has neither the list nor the row.
const contentsPages = []
const nextFrames = tab => tab.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
for (const page of pagesIn(dist)) {
  const fail = what => problems.push(`${page}, table of contents: ${what}`)
  const wide = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await wide.goto(origin + BASE + page, { waitUntil: 'networkidle' })
  if ((await wide.locator('main .contents').count()) === 0) {
    if ((await wide.locator('.contents-row, .contents-panel').count()) > 0) fail('the top bar has a contents row on a page without a table of contents')
    await wide.close()
    continue
  }
  contentsPages.push(page)
  const links = wide.locator('main .contents a')
  const sections = await links.count()
  const headings = await wide.evaluate(() => [...document.querySelectorAll('main h2, main h3')].filter(h => !h.closest('.contents, .closing') && h.id !== 'footnote-label').length)
  if (sections !== headings) fail(`the list has ${sections} links for ${headings} headings`)
  const spot = await wide.evaluate(() => {
    const list = document.querySelector('main .contents nav').getBoundingClientRect()
    const content = Math.max(...[...document.querySelector('main').children].filter(e => !e.matches('.contents')).map(e => e.getBoundingClientRect().right))
    return { left: list.left, right: list.right, content, width: document.documentElement.clientWidth, row: getComputedStyle(document.querySelector('.contents-row')).display }
  })
  if (spot.left < spot.content + 16) fail(`at 1440px the list starts ${Math.round(spot.content + 16 - spot.left)}px too close to the text and pictures`)
  if (spot.right > spot.width + 0.5) fail('at 1440px the list runs off the screen')
  if (spot.row !== 'none') fail("at 1440px the top bar's contents row shows beside the list in the margin")
  const pick = Math.min(3, sections - 1)
  const id = decodeURIComponent((await links.nth(pick).getAttribute('href')).slice(1))
  await links.nth(pick).click()
  // The bar slides away and the list follows it up, both in 0.2 s.
  await wide.waitForTimeout(400)
  const after = await wide.evaluate(id => ({
    top: document.getElementById(id).getBoundingClientRect().top,
    marked: [...document.querySelectorAll('main .contents a[aria-current]')].map(a => decodeURIComponent(a.hash.slice(1))),
    list: document.querySelector('main .contents nav').getBoundingClientRect().top,
  }), id)
  if (after.top < 0 || after.top > 200) fail(`at 1440px a click on "${id}" leaves its heading at ${Math.round(after.top)}px`)
  if (JSON.stringify(after.marked) !== JSON.stringify([id])) fail(`at 1440px a click on "${id}" marks ${JSON.stringify(after.marked)}`)
  if (after.list < 0 || after.list > 120) fail(`at 1440px the list is at ${Math.round(after.list)}px after the page scrolled, out of view`)
  await wide.close()
  for (const width of [390, 1024]) {
    const at = `at ${width}px`
    const tab = await browser.newPage({ viewport: { width, height: 800 } })
    await tab.goto(origin + BASE + page, { waitUntil: 'networkidle' })
    if (await tab.locator('main .contents nav').isVisible()) fail(`${at} the list in the margin shows`)
    const button = tab.locator('.bar .contents-row .contents-button')
    if (!(await button.isVisible())) {
      fail(`${at} the top bar has no contents row`)
      await tab.close()
      continue
    }
    const open = () => tab.evaluate(() => document.querySelector('.contents-panel').matches(':popover-open'))
    // The bar comes back at a small scroll up, as it does for a reader, before the button is pressed.
    const showBar = async () => {
      await tab.evaluate(() => window.scrollBy(0, -20))
      await tab.waitForFunction(() => Math.abs(document.querySelector('.bar').getBoundingClientRect().top) <= 1, null, { timeout: 3000 }).catch(() => {})
    }
    const choose = async n => {
      await button.click()
      const target = decodeURIComponent((await tab.locator('.contents-panel a').nth(n).getAttribute('href')).slice(1))
      await tab.locator('.contents-panel a').nth(n).click()
      await tab.waitForTimeout(400)
      const seen = await tab.evaluate(id => ({ top: document.getElementById(id).getBoundingClientRect().top, bar: document.querySelector('.bar').getBoundingClientRect().bottom }), target)
      if (await open()) fail(`${at} choosing "${target}" leaves the panel open`)
      if (seen.top < Math.max(seen.bar, 0) - 1 || seen.top > Math.max(seen.bar, 0) + 200) fail(`${at} choosing "${target}" leaves its heading at ${Math.round(seen.top)}px, with the bar's bottom at ${Math.round(seen.bar)}px`)
    }
    await button.click()
    if (!(await open())) fail(`${at} the button does not open the panel`)
    const box = await tab.evaluate(() => {
      const r = document.querySelector('.contents-panel').getBoundingClientRect()
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, bar: document.querySelector('.bar').getBoundingClientRect().bottom, width: document.documentElement.clientWidth, height: innerHeight }
    })
    if (box.left < 0 || box.right > box.width + 0.5 || box.bottom > box.height + 0.5) fail(`${at} the panel runs off the screen`)
    if (box.top < box.bar) fail(`${at} the panel covers the top bar`)
    await tab.keyboard.press('Escape')
    if (await open()) fail(`${at} Escape does not close the panel`)
    await choose(Math.min(pick + 2, sections - 1))
    await showBar()
    await choose(Math.max(pick - 2, 0))
    await tab.close()
  }
}
// The mark beside the section you are reading centres on its link's capitals, measured from the pixels at 4x within
// the link's own line. Within 0.75 px, in both schemes.
for (const page of contentsPages.slice(0, 1))
  for (const scheme of ['light', 'dark']) {
    const tab = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 4, colorScheme: scheme })
    await tab.goto(origin + BASE + page, { waitUntil: 'networkidle' })
    await tab.evaluate(() => document.fonts.ready)
    const link = tab.locator('main .contents a').nth(Math.min(3, (await tab.locator('main .contents a').count()) - 1))
    await link.click()
    await tab.mouse.move(0, 0)
    await tab.waitForTimeout(400)
    // The marked link's box, the place its text starts, and the scheme's background behind it.
    const at = await link.evaluate(a => {
      const r = a.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height, text: r.x + parseFloat(getComputedStyle(a).paddingLeft) }
    })
    const shot = await tab.screenshot({ clip: { x: at.x - 2, y: at.y - 4, width: at.width + 4, height: at.height + 8 } })
    const reader = await browser.newPage()
    const centres = await reader.evaluate(async ({ base64, at }) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + base64
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const g = canvas.getContext('2d')
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, canvas.width, canvas.height).data
      const bg = [d[(canvas.width - 1) * 4], d[(canvas.width - 1) * 4 + 1], d[(canvas.width - 1) * 4 + 2]]
      const inked = (x, y) => { const i = (y * canvas.width + x) * 4; return Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 120 }
      const centre = (from, to) => {
        let top = Infinity
        let bottom = -1
        for (let y = 0; y < canvas.height; y++)
          for (let x = Math.round(from * 4); x < Math.round(to * 4); x++)
            if (inked(x, y)) { top = Math.min(top, y); bottom = Math.max(bottom, y) }
        return (top + bottom) / 2 / 4
      }
      // The mark is the link's left border (2px), from 2px into the picture; the capital is the text's first 6px.
      return { mark: centre(2, 4), capital: centre(at.text - at.x + 2, at.text - at.x + 8) }
    }, { base64: shot.toString('base64'), at })
    const off = Math.abs(centres.mark - centres.capital)
    if (!Number.isFinite(off)) problems.push(`${page}, table of contents, ${scheme}: the mark beside the marked section is missing`)
    else if (off > 0.75) problems.push(`${page}, table of contents: the mark and its link's capitals are ${off.toFixed(2)}px apart in ${scheme} (limit 0.75px)`)
    await reader.close()
    await tab.close()
  }
// The contents row's list icon and chevron share a centre line with the capitals of the word Contents between them,
// measured from the pixels at 4x within the row. Within 0.75 px, at 390 and 1024, in both schemes.
for (const page of contentsPages.slice(0, 1))
  for (const width of [390, 1024])
    for (const scheme of ['light', 'dark']) {
      const tab = await browser.newPage({ viewport: { width, height: 600 }, deviceScaleFactor: 4, colorScheme: scheme })
      await tab.goto(origin + BASE + page, { waitUntil: 'networkidle' })
      await tab.evaluate(() => document.fonts.ready)
      const at = await tab.evaluate(() => {
        const rect = e => e.getBoundingClientRect().toJSON()
        const button = document.querySelector('.contents-row .contents-button')
        const [icon, chevron] = button.querySelectorAll('svg')
        return { button: rect(button), icon: rect(icon), chevron: rect(chevron), name: rect(button.querySelector('.contents-button-text')) }
      })
      const shot = await tab.screenshot({ clip: { x: at.button.x, y: at.button.y, width: at.button.width, height: at.button.height } })
      const reader = await browser.newPage()
      const centres = await reader.evaluate(async ({ base64, at }) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + base64
        await img.decode()
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const g = canvas.getContext('2d')
        g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, canvas.width, canvas.height).data
        const bg = [d[0], d[1], d[2]]
        const inked = (x, y) => { const i = (y * canvas.width + x) * 4; return Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 90 }
        const centre = (from, to) => {
          let top = Infinity
          let bottom = -1
          for (let y = 0; y < canvas.height; y++)
            for (let x = Math.max(0, Math.round(from * 4)); x < Math.min(canvas.width, Math.round(to * 4)); x++)
              if (inked(x, y)) { top = Math.min(top, y); bottom = Math.max(bottom, y) }
          return (top + bottom) / 2 / 4
        }
        const x0 = at.button.x
        return {
          icon: centre(at.icon.x - x0, at.icon.x - x0 + at.icon.width),
          capital: centre(at.name.x - x0, at.name.x - x0 + 6),
          chevron: centre(at.chevron.x - x0, at.chevron.x - x0 + at.chevron.width),
        }
      }, { base64: shot.toString('base64'), at })
      for (const mark of ['icon', 'chevron']) {
        const off = Math.abs(centres[mark] - centres.capital)
        if (!Number.isFinite(off)) problems.push(`${page} at ${width}px, ${scheme}: the contents row's ${mark} or its word Contents is missing`)
        else if (off > 0.75) problems.push(`${page} at ${width}px, the contents row's ${mark} and the capitals of its word Contents are ${off.toFixed(2)}px apart in ${scheme} (limit 0.75px)`)
      }
      await reader.close()
      await tab.close()
    }
})())
jobs.push((async () => {
// The icon and the capital letters of the name share a centre line, measured from the pixels at 4x
// (a box proves nothing: line leading and glyph spacing sit inside it). Within 0.75 px, in both schemes.
for (const scheme of ['light', 'dark']) {
  const tab = await browser.newPage({ viewport: { width: 1200, height: 400 }, deviceScaleFactor: 4, colorScheme: scheme })
  await tab.goto(origin + BASE + '/', { waitUntil: 'networkidle' })
  await tab.evaluate(() => document.fonts.ready)
  const box = await tab.evaluate(() => document.querySelector('header .name').getBoundingClientRect().toJSON())
  const shot = await tab.screenshot({ clip: { x: box.x - 4, y: box.y - 4, width: box.width + 8, height: box.height + 8 } })
  const reader = await browser.newPage()
  const spots = await reader.evaluate(async base64 => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + base64
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const g = canvas.getContext('2d')
    g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, canvas.width, canvas.height).data
    const bg = [d[0], d[1], d[2]]
    const inked = i => Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 90
    const columns = []
    for (let x = 0; x < canvas.width; x++) {
      let on = false
      for (let y = 0; y < canvas.height && !on; y++) on = inked((y * canvas.width + x) * 4)
      columns.push(on)
    }
    const runs = []
    let start = -1
    columns.forEach((on, x) => {
      if (on && start < 0) start = x
      if (!on && start >= 0) {
        runs.push([start, x])
        start = -1
      }
    })
    const span = ([from, to]) => {
      let top = Infinity
      let bottom = -1
      for (let y = 0; y < canvas.height; y++)
        for (let x = from; x < to; x++)
          if (inked((y * canvas.width + x) * 4)) {
            top = Math.min(top, y)
            bottom = Math.max(bottom, y)
          }
      return [top, bottom]
    }
    const gap = runs.findIndex((run, i) => i > 0 && run[0] - runs[i - 1][1] > 12)
    const icon = runs.slice(0, gap).map(span)
    const letter = span(runs[gap])
    return { icon: [Math.min(...icon.map(s => s[0])), Math.max(...icon.map(s => s[1]))], letter }
  }, shot.toString('base64'))
  const off = (spots.icon[0] + spots.icon[1] - spots.letter[0] - spots.letter[1]) / 2 / 4
  if (Math.abs(off) > 0.75) problems.push(`the logo's icon and the name's capitals are ${Math.abs(off).toFixed(2)}px apart in ${scheme} (limit 0.75px)`)
  await reader.close()
  await tab.close()
}
})())
jobs.push((async () => {
// The theme icon shares a centre line with the capitals beside it: the menu's after its last link (1024), the name's
// on a narrow screen (390). Measured from the pixels at 4x, within the icon's own line, so a row above or below can't
// count. Within 0.75 px, in both schemes.
for (const [name, button, page] of [['theme', '.theme', '/']])
for (const [width, beside, what] of [[1024, 'header nav a', "the menu's capitals"], [390, 'header .name span', "the name's capitals"]])
  for (const scheme of ['light', 'dark']) {
    const tab = await browser.newPage({ viewport: { width, height: 400 }, deviceScaleFactor: 4, colorScheme: scheme })
    await tab.goto(origin + BASE + page, { waitUntil: 'networkidle' })
    await tab.evaluate(() => document.fonts.ready)
    const at = await tab.evaluate(({ beside, button }) => {
      const rect = e => e.getBoundingClientRect().toJSON()
      const icon = [...document.querySelectorAll(button + ' svg')].find(s => getComputedStyle(s).display !== 'none')
      return { header: rect(document.querySelector('header')), text: rect(document.querySelector(beside)), icon: rect(icon) }
    }, { beside, button })
    const shot = await tab.screenshot({ clip: { x: at.header.x, y: at.header.y, width: at.header.width, height: at.header.height } })
    const reader = await browser.newPage()
    const centres = await reader.evaluate(async ({ base64, text, icon, x0, y0 }) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + base64
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const g = canvas.getContext('2d')
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, canvas.width, canvas.height).data
      const bg = [d[0], d[1], d[2]]
      const inked = (x, y) => { const i = (y * canvas.width + x) * 4; return Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 60 }
      // The icon's line: its box with 6px to spare above and below.
      const fromY = Math.max(0, Math.round((icon.y - y0 - 6) * 4)), toY = Math.min(canvas.height, Math.round((icon.y - y0 + icon.height + 6) * 4))
      const centre = (from, to) => {
        let top = Infinity
        let bottom = -1
        for (let y = fromY; y < toY; y++)
          for (let x = Math.round(from * 4); x < Math.round(to * 4); x++)
            if (inked(x, y)) { top = Math.min(top, y); bottom = Math.max(bottom, y) }
        return (top + bottom) / 2 / 4
      }
      return { capital: centre(text.x - x0, text.x - x0 + 9), icon: centre(icon.x - x0, icon.x - x0 + icon.width) }
    }, { base64: shot.toString('base64'), text: at.text, icon: at.icon, x0: at.header.x, y0: at.header.y })
    const off = Math.abs(centres.icon - centres.capital)
    if (!Number.isFinite(off)) problems.push(`${page} at ${width}px, ${scheme}: the ${name} icon is not on the line of ${what}`)
    else if (off > 0.75) problems.push(`${page} at ${width}px, the ${name} icon and ${what} are ${off.toFixed(2)}px apart in ${scheme} (limit 0.75px)`)
    await reader.close()
    await tab.close()
  }
})())
jobs.push((async () => {
// The fonts, held back for a second as a slow connection would: the page asks for both ahead of everything else, no
// text is drawn in another font meanwhile, and nothing on the page's first screen moves when they arrive.
for (const width of [390, 1200]) {
  const tab = await browser.newPage({ viewport: { width, height: 800 } })
  let release
  const held = new Promise(done => { release = done })
  await tab.route('**/*.woff2', async route => { await held; await route.continue().catch(() => {}) })
  await tab.goto(origin + BASE + '/', { waitUntil: 'commit' })
  await tab.waitForSelector('.hero .button.primary')
  await tab.waitForTimeout(700)
  const look = () => tab.evaluate(() => ({
    preloads: document.querySelectorAll('link[rel="preload"][as="font"]').length,
    displays: [...document.fonts].filter(f => !/stand-in/.test(f.family)).map(f => f.display),
    loaded: [...document.fonts].filter(f => !/stand-in/.test(f.family) && f.status === 'loaded').length,
    standIns: [...document.fonts].filter(f => /stand-in/.test(f.family)).every(f => f.status === 'loaded'),
    headline: Math.round(document.querySelector('.hero h1').getBoundingClientRect().height),
    button: Math.round(document.querySelector('.hero .button.primary').getBoundingClientRect().top),
  }))
  const before = await look()
  release()
  await tab.waitForFunction(() => document.fonts.check("600 96px 'Source Serif 4 Variable'") && document.fonts.check("17px 'Geist Variable'"))
  await tab.waitForTimeout(200)
  const after = await look()
  const fail = what => problems.push(`the fonts at ${width}px: ${what}`)
  if (before.loaded > 0) fail('they arrived while held back, so this check proves nothing')
  if (before.preloads < 2) fail('the page does not ask for its two typefaces ahead of the rest')
  if (before.displays.length === 0 || before.displays.some(d => d !== 'block')) fail('text can show in another font first (font-display is not block)')
  // The stand-ins are Georgia and Arial, which GitHub's machines may not have: then there's nothing to hold the place.
  if (before.standIns && (before.headline !== after.headline || Math.abs(before.button - after.button) > 1)) fail(`the first screen moves when they arrive (the button from ${before.button}px to ${after.button}px)`)
  if (!before.standIns) console.log(`The fonts at ${width}px: no Georgia or Arial here, so whether the page moves was not checked.`)
  await tab.close()
}
})())
jobs.push((async () => {
// A close-up opens large with a click or Enter, and closes with a click or Escape, with motion and without it.
for (const reducedMotion of ['no-preference', 'reduce']) {
  const page = pagesIn(dist).find(p => /features/.test(p))
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, reducedMotion })
  const tab = await context.newPage()
  // What the page heard and when, printed only with a failure: each key, press and click, and each change of picture.
  await tab.addInitScript(() => {
    const steps = (window.closeUpSteps = [])
    const named = () => [...document.querySelectorAll('.shot.crop img, .lightbox img')].filter(i => i.style.viewTransitionName).length
    const note = what => steps.push(`${Math.round(performance.now())} ms ${what} (open ${document.querySelector('.lightbox')?.open}, named ${named()}, animations ${document.getAnimations().length})`)
    for (const kind of ['keydown', 'pointerdown', 'pointerup', 'click', 'close']) addEventListener(kind, e => note(`${kind} on ${e.target.nodeName}`), true)
    const start = document.startViewTransition?.bind(document)
    if (start) document.startViewTransition = change => {
      note('change asked')
      const transition = start(async () => { note('change starts'); await change(); note('change made') })
      transition.ready.then(() => note('motion starts'), e => note(`no motion: ${e.message}`))
      transition.finished.then(() => note('motion over'), e => note(`change failed: ${e.message}`))
      return transition
    }
  })
  await tab.goto(origin + BASE + page, { waitUntil: 'networkidle' })
  const first = tab.locator('.shot.crop').first()
  const becomes = (open, what) => tab.waitForFunction(open => document.querySelector('.lightbox').open === open && document.getAnimations().length === 0, open, { timeout: 3000 }).catch(async () => {
    // It failed twice on GitHub's machine (2026-12-26) and never on demand, so a failure says what the page was doing.
    const state = await tab.evaluate(() => ({ open: document.querySelector('.lightbox').open, animations: document.getAnimations().length, named: [...document.querySelectorAll('.shot.crop img, .lightbox img')].filter(i => i.style.viewTransitionName).length, steps: window.closeUpSteps }))
    problems.push(`${page}, close-ups (${reducedMotion}): ${what} (after 3 s: ${JSON.stringify(state)})`)
  })
  await first.click()
  await becomes(true, 'a click does not open the picture')
  const fits = await tab.evaluate(() => { const r = document.querySelector('.lightbox img').getBoundingClientRect(); return r.width > 300 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight })
  if (!fits) problems.push(`${page}, close-ups (${reducedMotion}): the large picture does not fit the screen`)
  await tab.keyboard.press('Escape')
  await becomes(false, 'Escape does not close the picture')
  await first.focus()
  await tab.keyboard.press('Enter')
  await becomes(true, 'Enter does not open the picture')
  await tab.mouse.click(600, 400)
  await becomes(false, 'a click does not close the picture')
  await context.close()
}
})())
await Promise.all(jobs)
// What search engines and agents read: each page has its own title and description, its address, a picture for shared
// links, structured data that parses, and a copy in Markdown; the sitemap and llms.txt name every page.
{
  const file = path => (existsSync(join(dist, path)) ? readFileSync(join(dist, path), 'utf8') : '')
  const titles = new Map()
  const sitemap = file('sitemap.xml'), guide = file('llms.txt')
  if (file('robots.txt') === '' || file('llms-full.txt') === '') problems.push('robots.txt or llms-full.txt is missing')
  for (const page of pagesIn(dist)) {
    const html = file(join(page, 'index.html'))
    const fail = what => problems.push(`${page}, for search engines and agents: ${what}`)
    const title = html.match(/<title>([^<]+)</)?.[1] ?? ''
    if (!title.includes('Aleph')) fail(`its title "${title}" does not name Aleph`)
    if (title.length > 65) fail(`its title is ${title.length} characters, and search engines cut it after about 65`)
    if (titles.has(title)) fail(`it has the same title as ${titles.get(title)}`)
    titles.set(title, page)
    if (!/<meta name="description" content="[^"]{50,}/.test(html)) fail('it has no description of 50 characters or more')
    const address = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? ''
    if (!sitemap.includes(`<loc>${address}</loc>`)) fail(`the sitemap does not hold its address (${address})`)
    const picture = html.match(/property="og:image" content="([^"]+)"/)?.[1] ?? ''
    if (!existsSync(join(dist, picture.split('/').at(-1)))) fail('the picture for shared links is missing')
    try { if (!JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)</)?.[1])['@type']) fail('its structured data has no type') } catch { fail('its structured data is missing or does not parse') }
    const name = page === '/' ? 'index' : page.slice(1)
    const text = file(name + '.md')
    if (!text.startsWith('# ')) fail('its copy in Markdown is missing or does not start with its heading')
    if (/<(div|span|p|small|br)\b/.test(text)) fail('its copy in Markdown holds HTML tags')
    if (page !== '/' && !guide.includes(`/${name}.md)`)) fail('llms.txt does not name it')
  }
}
// GitHub serves the site at the domain in CNAME, so a build without it, or with another, would take the site off its address.
const domain = existsSync(join(dist, 'CNAME')) ? readFileSync(join(dist, 'CNAME'), 'utf8').trim() : ''
if (domain !== new URL(SITE).host) problems.push(`CNAME holds "${domain}", and the site's address is ${SITE}`)
// Every page is reached from at least one other page (the menu, the footer or a link in the text).
for (const page of pagesIn(dist)) {
  if (page === '/') continue
  const address = BASE + page
  const linkers = [...linkedFrom].filter(([from, to]) => from !== page && to.includes(address))
  if (linkers.length === 0) problems.push(page + ': no page links to it')
}
await browser.close()
server.close()

if (problems.length > 0) {
  console.error(`Layout problems (${problems.length}):\n- ${problems.join('\n- ')}`)
  process.exit(1)
}
console.log(`Layout is sound: ${pagesIn(dist).length} pages at ${WIDTHS.length} widths, light and dark.`)
