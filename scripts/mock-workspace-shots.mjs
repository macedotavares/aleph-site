// Screenshots of the mock workspace in a build of Aleph, light and dark, one function per feature.
//   node scripts/mock-workspace-shots.mjs [feature ...]      (no names: every feature)
// Features, in the order they run (customisation last: it changes the colours and puts them back):
//   clone-light clone-dark search-light search-dark (the recordings, one theme a run, only when named; needs ffmpeg)
//   home day map map-zoom outlines tags search graph trails formulas history pdf pinned customisation
//
// Environment:
//   ALEPH_REPO   the Aleph checkout (default ../aleph beside this repository); its packages must be installed.
//   ALEPH_APP    path of an Aleph.app (required), e.g. <repo>/packages/desktop/release/mac-arm64/Aleph.app.
//   VISIBLE=1    a real window on the main display, captured by its own window id with `screencapture -l`
//                (native material and traffic lights show; whatever stands in front stays out of the picture).
//                Without it the app runs hidden and the pictures come from playwright's page.screenshot.
//   ALEPH_DATA   (VISIBLE only) a user-data folder whose config.json opens a COPY of the workspace.
//                Reset the copy with: rm -rf "<workspace>" && cp -R mock-workspace "<workspace>" && rm "<workspace>/README.md"
//   ALEPH_WS     (pdf feature) the workspace copy's folder; defaults to the one config.json in ALEPH_DATA names.
// Aleph writes into the copy it opens: never point this at a real workspace. The window is made the key
// window before every capture, because macOS drops the sidebar's translucent material otherwise.
// Driving goes through playwright's page API only; no OS-level keys or clicks.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, cpSync, readFileSync, existsSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const HERE = fileURLToPath(new URL('..', import.meta.url))
const REPO = resolve(process.env.ALEPH_REPO ?? join(HERE, '..', 'aleph'))
const require = createRequire(join(REPO, 'packages/desktop/package.json'))
const { _electron: electron } = require('playwright')
const S = mkdtempSync(join(tmpdir(), 'aleph-mock-shots-'))
const SRC = join(HERE, 'mock-workspace')
const OUT = join(HERE, 'mock-workspace-shots')
const VISIBLE = process.env.VISIBLE === '1'
const parent = `${S}/mock/final`; const ws = `${parent}/Field Notes`, userData = VISIBLE ? process.env.ALEPH_DATA : `${parent}/data`
const wsDir = VISIBLE ? (process.env.ALEPH_WS ?? JSON.parse(readFileSync(join(userData, 'config.json'), 'utf8')).workspaceDir) : ws
const wanted = process.argv.slice(2)
const want = (name) => wanted.length === 0 ? !/^(clone|search)-/.test(name) : wanted.includes(name)
if (!VISIBLE) { rmSync(parent, { recursive: true, force: true }); mkdirSync(userData, { recursive: true }); cpSync(SRC, ws, { recursive: true }); writeFileSync(`${userData}/config.json`, JSON.stringify({ workspaceDir: ws })) }
mkdirSync(OUT, { recursive: true })
if (!process.env.ALEPH_APP) throw new Error('Set ALEPH_APP to an Aleph.app (never package into the release folder while your own Aleph runs)')
const app = await electron.launch({ executablePath: join(process.env.ALEPH_APP, 'Contents/MacOS/Aleph'),
  args: [`--user-data-dir=${userData}`, '--use-mock-keychain', '--force-device-scale-factor=2'],
  env: { ...process.env, ...(VISIBLE ? {} : { ALEPH_BACKGROUND: '1' }), ALEPH_UPDATES: '0' } })
const myPid = await app.evaluate(() => process.pid)
console.log('app pid', myPid)
const lines = []; app.on('console', m => lines.push(m.text()))
const page = await app.firstWindow(); page.on('pageerror', e => lines.push('PAGEERROR ' + e.message))
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setBounds({ x: 40, y: 60, width: 1440, height: 1000 }))
await page.waitForSelector('.sidebar-item-label')
// A hidden window has no native material behind its sidebar, so the sidebar takes the colour the app
// itself paints in the material's place during a theme switch (--sidebar-material in tokens.css,
// measured from a focused window), under its own veil.
if (!VISIBLE) await page.addStyleTag({ content: '.sidebar { background-color: var(--sidebar-material); }' })
await page.waitForTimeout(3000)

const sleep = (ms) => page.waitForTimeout(ms)
// The window must be the key window, or the sidebar loses its translucent material.
const focusWin = async () => {
  if (!VISIBLE) return
  // A locked screen or another app in front can hold focus for a while: keep trying for up to ~10 minutes.
  for (let round = 0; round < 30; round++) {
    for (let i = 0; i < 6; i++) {
      await app.evaluate(({ app, BrowserWindow }) => { app.focus({ steal: true }); const w = BrowserWindow.getAllWindows()[0]; w.show(); w.moveTop(); w.focus() })
      await sleep(700 + i * 150)
      if (await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFocused())) return
    }
    console.log('window not key yet, waiting'); await sleep(20000)
  }
  throw new Error('the window never became the key window')
}
const isKey = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFocused())
// A hidden window has no native frame to capture, so the picture gets the frame drawn in: the three window
// buttons where the app asks macOS for them (trafficLightPosition 20, 19 in electron/main/index.ts; 14 points
// wide, 23 apart) and the window's rounded corners, 17 points. Their sizes and colours were read from the
// pixels of a capture of the real window (VISIBLE=1, macOS 26, a focused window): each button's colour near
// its top and near its bottom, and its rim, darker in the light theme and lighter in the dark, at half strength as the capture shows it; the corner
// from the curve of the window's edge.
const BUTTONS = {
  light: [['223 108 99', '224 140 133', '169 11 11'], ['234 185 62', '243 212 85', '136 10 10'], ['141 206 70', '179 221 131', '39 86 10']],
  dark: [['215 88 79', '210 105 97', '245 153 144'], ['233 178 0', '241 205 68', '251 219 82'], ['110 190 15', '127 194 72', '168 239 109']],
}
const drawFrame = (theme) => page.evaluate(({ buttons }) => {
  document.getElementById('shot-frame')?.remove()
  const frame = document.createElement('div')
  frame.id = 'shot-frame'
  frame.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none'
  // The capture is tagged Adobe RGB (1998), so its values are read in that space.
  const c = (v, alpha = 1) => `color(a98-rgb ${v.split(' ').map(n => (n / 255).toFixed(4)).join(' ')} / ${alpha})`
  buttons.forEach(([top, bottom, rim], i) => {
    const b = document.createElement('span')
    b.style.cssText = `position:absolute;left:${20 + 23 * i}px;top:19px;width:14px;height:14px;border-radius:50%;corner-shape:round;` +
      `background:linear-gradient(${c(top)} 30%, ${c(bottom)} 75%);box-shadow:inset 0 0 0 0.5px ${c(rim, 0.5)}`
    frame.append(b)
  })
  document.body.append(frame)
  document.documentElement.style.clipPath = 'inset(0 round 17px)'
}, { buttons: BUTTONS[theme] })
const shot = async (name) => {
  await page.mouse.move(1300, 5); await sleep(1200)
  if (!VISIBLE) {
    await drawFrame(name.endsWith('-dark') ? 'dark' : 'light'); await sleep(200)
    await page.screenshot({ path: `${OUT}/${name}.png`, omitBackground: true })
    return page.evaluate(() => { document.getElementById('shot-frame')?.remove(); document.documentElement.style.clipPath = '' })
  }
  // Focus, capture at once, and keep the picture only if the window was key before and after.
  for (let i = 0; i < 6; i++) {
    await focusWin()
    const wins = JSON.parse(execFileSync('osascript', ['-l', 'JavaScript', join(HERE, 'scripts/window-id.js'), String(myPid)]).toString())
    const win = wins.filter(([, r, on]) => on && r.Height > 700).sort((a, b) => b[1].Height - a[1].Height)[0]
    if (!win) throw new Error(`no window for pid ${myPid}`)
    const before = await isKey()
    execFileSync('screencapture', ['-x', '-o', '-l', String(win[0]), `${OUT}/${name}.png`])
    if (before && await isKey()) { console.log('shot', name); return }
    console.log('window lost focus around the capture of', name, '- retrying')
  }
  throw new Error(`could not capture ${name} with the window key`)
}
const theme = async (t) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.locator('.settings-pane-nav .sidebar-item', { hasText: 'Appearance' }).click()
  await page.getByRole('radio', { name: t === 'dark' ? 'Dark' : 'Light' }).click()
  await sleep(2500)
  await page.getByRole('button', { name: 'Close settings' }).click()
  await sleep(800)
}
// Both themes of one view: `setup` arranges the view once, then it is captured light and dark.
const both = async (slug, setup) => {
  await theme('light'); await setup(); await shot(`${slug}-light`)
  await theme('dark'); await shot(`${slug}-dark`)
  await theme('light')
}
const nav = async (label) => {
  await page.locator('.sidebar-item-label', { hasText: new RegExp(`^${label}$`) }).first().click(); await sleep(2000)
  // A section reopens at the node last hoisted in it; Cmd+Shift+. goes up a level until the section's own page.
  await page.mouse.move(900, 500); await page.mouse.wheel(0, -4000); await sleep(500)
  for (let i = 0; i < 6 && label === 'Notebook' && (await page.locator('.hoist-title').count()) > 0; i++) { await page.keyboard.press('Meta+Shift+.'); await sleep(1200) }
}
const rowOf = (name) => page.locator('.outline-item', { has: page.locator(`:scope >> text="${name}"`) })
// The row whose text starts with `name` and whose bullet is on top at its own centre (stale rows of
// closed tabs stay in the DOM). Page-side code, passed as source.
const FIND_ROW = `(name) => [...document.querySelectorAll('.outline-item')].find(it => {
  if (it.closest('.sidebar, .sidebar-lists')) return false
  if (!it.textContent.trim().replace(/^\\p{Extended_Pictographic}\\uFE0F?\\s*/u, '').startsWith(name)) return false
  const b = it.querySelector('.outline-item-bullet'); if (!b) return false
  const r = b.getBoundingClientRect(); if (!r.width) return false
  const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
  return !!top && it.contains(top)
})`
const bulletOf = async (name) => (await page.evaluateHandle(`(${FIND_ROW})(${JSON.stringify(name)})?.querySelector('.outline-item-bullet')`)).asElement()
const clickBullet = async (name) => { const b = await bulletOf(name); if (!b) { console.log('no visible bullet for', name); return }; await b.click(); await sleep(1500) }
// A search node opens its results by its bullet; its query editor is the "Search" disclosure under it.
const toggleFor = async (name) => (await page.evaluateHandle((name) => {
  for (const t of document.querySelectorAll('.disclosure-toggle')) {
    const owner = t.closest('.outline-item:not(.block-properties-item)')
    if (owner && owner.textContent.trim().startsWith(name)) return t
  }
  return null
}, name)).asElement()
const searchOpen = async (name, editor) => {
  let t = await toggleFor(name)
  if (!t) { await clickBullet(name); t = await toggleFor(name) }
  if (t && (await t.evaluate(e => e.classList.contains('is-expanded'))) !== editor) { await t.click(); await sleep(1000) }
}
// One tab, no side pane, nothing selected: the same start for every feature.
const resetUi = async () => {
  for (let i = 0; i < 12 && (await page.locator('.titlebar-tab').count()) > 1; i++) {
    const tab = page.locator('.titlebar-tab').last(); await tab.hover(); await tab.locator('.titlebar-tab-close').click({ force: true }); await sleep(500)
  }
  const pane = page.locator('.titlebar-btn[aria-label="Close the side pane"], .titlebar-btn[aria-label="Close Connect"]')
  for (let i = 0; i < 3 && (await pane.count()); i++) { await pane.first().click({ force: true }).catch(() => {}); await sleep(800) }
  await page.keyboard.press('Escape'); await sleep(300)
}
// Opens a node by global search: Cmd+F, the title, Enter on the first result.
const openNode = async (title, key = 'Enter') => {
  await page.keyboard.press('Meta+f'); await sleep(700)
  await page.keyboard.type(title, { delay: 40 }); await sleep(2500)
  await page.keyboard.press(key); await sleep(2200)
  if (await page.locator('.global-search-backdrop').count()) { await sleep(2500); await page.keyboard.press(key); await sleep(2200) }
  if (await page.locator('.global-search-backdrop').count()) throw new Error(`global search for "${title}" did not open a node`)
}
// Fold state is kept in the workspace, so check before clicking: a bullet click toggles.
const isExpanded = (name) => page.evaluate(`!!(${FIND_ROW})(${JSON.stringify(name)})?.querySelector(':scope > .outline-item-children')`)
const setExpanded = async (name, want) => { if ((await isExpanded(name)) !== want) await clickBullet(name) }
const hoist = async (name) => { await (await bulletOf(name)).dblclick(); await sleep(2000) }
// Cmd+click on a pill or bullet opens a tab; Shift opens the side pane.

// A row's menu (right-click), then an entry of it.
const rowMenu = async (name, item, optional = false) => {
  const el = await bulletOf(name); if (!el) throw new Error(`no visible row "${name}"`)
  const b = await el.boundingBox()
  await page.mouse.click(b.x + b.width + 120, b.y + b.height / 2, { button: 'right' }); await sleep(800)
  const entry = page.getByText(item, { exact: true }).last()
  if (optional && !(await entry.isVisible({ timeout: 1500 }).catch(() => false))) { await page.keyboard.press('Escape'); await sleep(500); return }
  await entry.click(); await sleep(1800)
}
// The palette (Cmd+K): type an action, Enter.
const palette = async (action) => { await page.keyboard.press('Meta+k'); await sleep(700); await page.keyboard.type(action, { delay: 40 }); await sleep(900); await page.keyboard.press('Enter'); await sleep(2200) }
// A slider is a div with role=slider: keys move it.
const setSlider = async (label, target) => {
  const sl = page.getByRole('slider', { name: label }); await sl.focus()
  const now = Number(await sl.getAttribute('aria-valuenow')); const key = target > now ? 'ArrowRight' : 'ArrowLeft'
  for (let i = 0; i < Math.abs(target - now); i++) await page.keyboard.press(key)
  await sleep(300)
}
// An invented cover picture (soft layered dunes), made here as a PNG so no real picture is needed.
const makeCover = (path) => {
  const W = 1600, H = 420, raw = Buffer.alloc((W * 3 + 1) * H)
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
  const layers = [
    { base: [233, 224, 205], top: [247, 238, 222], amp: 30, f: 0.004, ph: 0.3, y: 150 }, { base: [214, 189, 160], top: [226, 205, 178], amp: 36, f: 0.0055, ph: 1.7, y: 220 },
    { base: [168, 150, 138], top: [188, 170, 156], amp: 30, f: 0.0075, ph: 3.1, y: 290 }, { base: [104, 98, 112], top: [128, 119, 132], amp: 22, f: 0.011, ph: 4.4, y: 350 }]
  for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0
    for (let x = 0; x < W; x++) { let c = mix([250, 244, 232], [240, 214, 190], y / H)
      for (const L of layers) { const edge = L.y + L.amp * Math.sin(x * L.f + L.ph) + L.amp * 0.5 * Math.sin(x * L.f * 2.3 + L.ph * 2); if (y >= edge) c = mix(L.top, L.base, Math.min(1, (y - edge) / 120)) }
      const o = y * (W * 3 + 1) + 1 + x * 3; raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2] } }
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c })
  const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0 }
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
}
// An invented one-page PDF (a short essay on rooms), written by hand as plain PDF objects.
const makePdf = (path) => {
  const lines = ['The Weight of Quiet', '', 'A room teaches you how to be in it before you have said a word.',
    'The soft ones, with rugs and curtains, ask you to lower your voice.', 'The bare ones, all plaster and glass, hand every footstep back to you.', '',
    'Designers talk about acoustics as if it were a number to be fixed.', 'Anyone who has waited in a good reading room knows better:', 'quiet is a material, and it has to be chosen with the same care as oak or lime.', '',
    'Notes for the catalogue: measure less, listen longer, and write down what you hear.']
  const esc = (t) => t.replace(/[\\()]/g, '\\$&')
  const stream = 'BT /F1 13 Tf 72 740 Td 20 TL\n' + lines.map((l, i) => (i === 0 ? '/F1 20 Tf ' : i === 1 ? '/F1 13 Tf ' : '') + `(${esc(l)}) '`).join('\n') + '\nET'
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  let out = '%PDF-1.4\n'; const offs = []
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n` })
  const x = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`
  writeFileSync(path, out, 'latin1')
}
// Drops a file on an element as a real drag would (Aleph copies a dropped picture into assets/).
const dropFile = async (selector, path, name, type) => {
  const b64 = readFileSync(path).toString('base64')
  await page.evaluate(async ({ b64, selector, name, type }) => {
    const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
    const dt = new DataTransfer(); dt.items.add(new File([u], name, { type }))
    const t = document.querySelector(selector); for (const n of ['dragenter', 'dragover', 'drop']) t.dispatchEvent(new DragEvent(n, { bubbles: true, cancelable: true, dataTransfer: dt }))
  }, { b64, selector, name, type })
  await sleep(3000)
}
const text = () => page.evaluate(() => document.body.innerText)

// Puts a recording together: each picture with the time it stays on screen, as public/clips/<name>-<theme>.mp4, and
// its still (the first picture unless another is named).
const saveClip = (name, t, frames, still = 0) => {
  const list = `${S}/${name}-${t}.txt`
  writeFileSync(list, frames.map(([f, d]) => `file '${f}'\nduration ${d.toFixed(4)}`).join('\n') + `\nfile '${frames.at(-1)[0]}'\n`)
  const clips = join(HERE, 'public/clips'); mkdirSync(clips, { recursive: true })
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'fps=30,scale=1824:-2:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '23', '-preset', 'slow', '-movflags', '+faststart', '-an', join(clips, `${name}-${t}.mp4`)])
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', frames.at(still)[0], '-vf', 'scale=1824:-2', join(clips, `${name}-${t}.png`)])
}
// The Features page's recording: global search finds the right notes while a misspelt word is typed, and Enter opens
// the first one.
const recordSearch = async (t) => {
  const frames = []
  const frame = async (seconds) => { const path = `${S}/search-${t}-${String(frames.length).padStart(4, '0')}.png`; await page.screenshot({ path }); frames.push([path, seconds]) }
  await theme(t); await nav('Notebook'); await page.mouse.move(1130, 470)
  await page.getByRole('button', { name: 'Hide sidebar' }).click(); await page.mouse.move(1130, 470); await sleep(1500)
  await drawFrame(t); await page.evaluate(() => { document.documentElement.style.clipPath = '' })
  await frame(1)
  await page.keyboard.press('Meta+f'); await sleep(900); await frame(0.7)
  for (const c of 'cataloge') {
    await page.keyboard.type(c); await sleep(900); await frame(0.19)
    if (/No results/.test(await page.locator('.global-search-backdrop').innerText())) throw new Error('the search finds nothing part of the way through the word')
  }
  await sleep(1500); await frame(2.2)
  const still = frames.length - 1
  console.log(t, (await page.locator('.global-search-backdrop').innerText()).replace(/\n+/g, ' | ').slice(0, 300))
  await page.keyboard.press('Enter'); await sleep(2200); await page.mouse.move(1130, 470); await sleep(300); await frame(2.4)
  saveClip('search', t, frames, still)
}
// The home page's recording, in one theme. A picture is taken after every step, so the hidden app's own speed never
// shows, and ffmpeg puts them together with the time each one stays on screen.
const record = async (t) => {
  const frames = []
  const pointer = async (x, y) => {
    await page.mouse.move(x, y)
    await page.evaluate(([x, y]) => {
      let p = document.getElementById('shot-pointer')
      if (!p) {
        p = document.createElement('div'); p.id = 'shot-pointer'
        p.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:22px;height:22px'
        p.innerHTML = '<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2v15l4-3.6 2.6 5.8 2.7-1.2-2.6-5.7 5.3-.4z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>'
        document.body.append(p)
      }
      p.style.transform = `translate(${x - 3}px, ${y - 2}px)`
    }, [x, y])
  }
  const frame = async (seconds) => { const path = `${S}/${t}-${String(frames.length).padStart(4, '0')}.png`; await page.screenshot({ path }); frames.push([path, seconds]) }
  const glide = async (from, to, steps = 22) => { for (let i = 1; i <= steps; i++) { const k = i / steps, e = k * k * (3 - 2 * k); await pointer(from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e); await frame(1 / 30) } }
  const task = () => page.evaluate(() => [...document.querySelectorAll('.outline-item')].filter(e => /^Send the revised/.test(e.textContent.trim()) && e.querySelector('.task-checkbox')).map(e => { const c = e.querySelector('.task-checkbox').getBoundingClientRect(); return { x: c.x + c.width / 2, y: c.y + c.height / 2, text: e.textContent.trim() } }).sort((a, b) => a.x - b.x))
  await theme(t)
  await openNode('Quiet Rooms catalogue'); await openNode('Follow-ups', 'Shift+Enter'); await sleep(1000)
  await page.getByRole('button', { name: 'Hide sidebar' }).click(); await sleep(1500)
  const fold = page.locator('.block-properties-item .disclosure-toggle.is-expanded'); if (await fold.count()) { await fold.first().click(); await sleep(1000) }
  await drawFrame(t); await page.evaluate(() => { document.documentElement.style.clipPath = '' })
  let [left, right] = await task()
  const start = [right.x + 150, right.y + 190]
  await pointer(...start); await sleep(500); await frame(1)
  await glide(start, [left.x, left.y]); await frame(0.25)
  await page.mouse.down(); await page.mouse.up(); await sleep(700); await frame(1.5)
  await glide([left.x, left.y], [right.x, right.y], 30); await frame(0.4)
  await page.mouse.down(); await page.mouse.up(); await sleep(700); await frame(1.5)
  await glide([right.x, right.y], start, 30); await frame(0.6)
  console.log(t, JSON.stringify(await task()))
  saveClip('clone', t, frames)
}
const cloneWindow = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setBounds({ x: 40, y: 60, width: 1140, height: 480 }))
const features = {
  // The home page's first picture: the Notebook with a row of every kind in sight. Reading shows a
  // saved search with its results and a book with its quote; Projects shows a project's properties,
  // its tasks (one of them a clone) and a code block; Trips shows a budget of formula rows. The
  // sidebar's lower panel is folded away, and the window is as tall as the rows down to the budget's
  // total.
  async home() {
    await both('home', async () => {
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setBounds({ x: 40, y: 60, width: 1440, height: 1500 }))
      await sleep(800)
      if (await page.locator('.sidebar-item-label', { hasText: /^Library$/ }).isVisible()) { await page.locator('.sidebar-fold-toggle').click(); await sleep(600) }
      await nav('Notebook')
      await setExpanded('Reading', true); await searchOpen('Books I am reading', false)
      await setExpanded('A Field Guide to Quiet Rooms', true); await setExpanded('On the shelf', false)
      // Only the project shows its fields: the book's Properties fold.
      const props = await page.evaluateHandle(`(${FIND_ROW})('A Field Guide to Quiet Rooms')?.querySelector(':scope > .outline-item-children > .block-properties-item > .disclosure-toggle.is-expanded, :scope .block-properties-item > .disclosure-toggle.is-expanded')`)
      if (props.asElement()) { await props.asElement().click(); await sleep(800) }
      await setExpanded('Projects', true); await setExpanded('Quiet Rooms catalogue', true); await setExpanded('Decisions so far', false)
      await setExpanded('Trips', true); await setExpanded('Walking in the Dolomites, September', true)
      await setExpanded('Budget (euros)', true); await setExpanded('Before we go', false)
      // The window ends at the budget's total, below its row and above the next one's text.
      const bottom = await page.evaluate(`(${FIND_ROW})('Total')?.querySelector('.outline-item-row')?.getBoundingClientRect().bottom`)
      if (!bottom) throw new Error('the budget\'s total is not on screen')
      await app.evaluate(({ BrowserWindow }, h) => BrowserWindow.getAllWindows()[0].setBounds({ x: 40, y: 60, width: 1440, height: h }), Math.ceil(bottom + 4))
      await sleep(1200)
      // Nothing focused, so no row's thread is lit.
      await page.keyboard.press('Escape'); await page.evaluate(() => document.activeElement?.blur()); await sleep(400)
    })
  },
  // The rich day: Calendar, two days back from today (19 to 17 December).
  async day() {
    await both('day', async () => {
      await nav('Calendar')
      await page.getByRole('button', { name: 'Today', exact: true }).click({ timeout: 1500 }).catch(() => {}); await sleep(1000)
      // The rich day is 17 December 2026, however many days ago that is.
      const back = Math.round((Date.now() - Date.UTC(2026, 11, 17, 12)) / 864e5)
      for (let i = 0; i < back; i++) { await page.getByRole('button', { name: 'Previous day' }).click(); await sleep(800) }
      await sleep(1500)
      // Unfold what is folded on the day, so its rows show.
      for (let r = 0; r < 3; r++) {
        const n = await page.locator('.outline-item-bullet-halo.is-shown').count()
        for (let i = n - 1; i >= 0; i--) { await page.locator('.outline-item-bullet-halo.is-shown').nth(i).locator('xpath=..').locator('.outline-item-bullet').click().catch(() => {}); await sleep(250) }
      }
    })
  },
  async map() {
    await both('map', async () => {
      await nav('Map'); await sleep(1500); await page.getByRole('button', { name: 'Draw from the web' }).click({ timeout: 1500 }).catch(() => {}); await sleep(4000)
      // The map keeps where it was last; zoom out to the whole of it.
      await page.mouse.move(900, 500); for (let i = 0; i < 45; i++) { await page.mouse.wheel(0, 400); await sleep(120) }
      await sleep(4000)
    })
  },
  // The recording on the home page: a project in the main pane and a day's follow-ups in the side pane, which hold the
  // same task. The pointer ticks it on the left, then unticks it on the right, and ends where it began, so the loop has no jump. 
  // Run each theme in an app of its own, since the recording changes the workspace: `clone-light`, then `clone-dark`.
  async 'clone-light'() { await cloneWindow(); await record('light') },
  async 'clone-dark'() { await cloneWindow(); await record('dark') },
  async 'search-light'() { await cloneWindow(); await recordSearch('light') },
  async 'search-dark'() { await cloneWindow(); await recordSearch('dark') },
}
try {
const ORDER = ['clone-light', 'clone-dark', 'search-light', 'search-dark', 'home', 'day', 'map', 'map-zoom', 'outlines', 'tags', 'search', 'graph', 'trails', 'formulas', 'history', 'pdf', 'pinned', 'customisation']
for (const name of ORDER) if (want(name)) { const fn = features[name]; console.log('feature', name); await resetUi(); await fn() }
console.log(lines.filter(l => /PAGEERROR/.test(l)).join('\n'))
} finally { await app.close().catch(() => {}); rmSync(S, { recursive: true, force: true }) }
