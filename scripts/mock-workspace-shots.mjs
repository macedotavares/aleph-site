// Screenshots of the mock workspace in a scratch build of Aleph, light and dark.
//   node scripts/mock-workspace-shots.mjs [reuse|day]
// ALEPH_REPO names the Aleph checkout (default: ../aleph, beside this repository); it needs its
// packages installed. A scratch folder holds the copy of the workspace Aleph writes into.
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, cpSync } from 'node:fs'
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
const parent = `${S}/mock/final`; const ws = `${parent}/Field Notes`, userData = `${parent}/data`
const reuse = process.argv[2] === 'reuse'
const dayOnly = process.argv[2] === 'day'
if (!reuse && !dayOnly) { rmSync(parent, { recursive: true, force: true }); mkdirSync(userData, { recursive: true }); cpSync(SRC, ws, { recursive: true }); writeFileSync(`${userData}/config.json`, JSON.stringify({ workspaceDir: ws })) }
mkdirSync(OUT, { recursive: true })
// ALEPH_APP is the path of an Aleph.app built into a scratch folder (never the app you have open; see
// docs/testing.md in the Aleph repository), e.g. <scratch>/release/mac-arm64/Aleph.app.
if (!process.env.ALEPH_APP) throw new Error('Set ALEPH_APP to a scratch build of Aleph.app')
const app = await electron.launch({ executablePath: join(process.env.ALEPH_APP, 'Contents/MacOS/Aleph'),
  args: [`--user-data-dir=${userData}`, '--use-mock-keychain', '--force-device-scale-factor=2'],
  env: { ...process.env, ALEPH_BACKGROUND: '1', ALEPH_UPDATES: '0' } })
const lines = []; app.on('console', m => lines.push(m.text()))
const page = await app.firstWindow(); page.on('pageerror', e => lines.push('PAGEERROR ' + e.message))
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setBounds({ x: 0, y: 0, width: 1440, height: 1000 }))
await page.waitForSelector('.sidebar-item-label')
await page.waitForTimeout(3000)
if (reuse) { console.log('reopened; lines:', lines.join(' | ')); await app.close(); process.exit(0) }

const bulletOf = async (name) => {
  const h = await page.evaluateHandle((name) => {
    const el = [...document.querySelectorAll('*')].find(e => e.textContent.trim().startsWith(name) && ![...e.children].some(c => c.textContent.trim().startsWith(name)) && e.closest('.outline-item'))
    return el.closest('.outline-item').querySelector('.outline-item-bullet')
  }, name)
  await h.asElement().click(); await page.waitForTimeout(1000)
}
const unfoldAll = async (rounds = 3) => {
  for (let r = 0; r < rounds; r++) {
    const n = await page.locator('.outline-item-bullet-halo.is-shown').count()
    for (let i = n - 1; i >= 0; i--) { await page.locator('.outline-item-bullet-halo.is-shown').nth(i).locator('xpath=..').locator('.outline-item-bullet').click().catch(() => {}); await page.waitForTimeout(250) }
  }
}
const shot = async (name) => { if (dayOnly && !name.startsWith('day')) return; return shot0(name) }
const shot0 = async (name) => { await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}/${name}.png` }) }
const theme = async (t) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.locator('.settings-pane-nav .sidebar-item', { hasText: 'Appearance' }).click()
  await page.getByRole('radio', { name: t === 'dark' ? 'Dark' : 'Light' }).click()
  await page.waitForTimeout(2500)
  await page.getByRole('button', { name: 'Close settings' }).click()
  await page.waitForTimeout(800)
}

if (!dayOnly) {
// Home: Reading and Projects open, the first search open too.
await page.locator('.sidebar-item-label', { hasText: /^Notebook$/ }).first().click(); await page.waitForTimeout(2000)
await page.locator('.outline-item-bullet').nth(1 /* Projects after Reading opens? */).count()
await bulletOf('Projects'); await bulletOf('Reading')
await bulletOf('Books I am reading')
const chevron = page.getByText('Search', { exact: true }).first(); await chevron.click().catch(() => {})
await page.mouse.move(1300, 5)
await theme('light'); await shot('home-light')
await theme('dark'); await shot('home-dark')

}
// The rich day: Calendar, two days back from today (19 to 17 December).
await theme('light')
await page.locator('.sidebar-item-label', { hasText: /^Calendar$/ }).first().click(); await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Today', exact: true }).click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(1000)
await page.getByRole('button', { name: 'Previous day' }).click(); await page.waitForTimeout(800)
await page.getByRole('button', { name: 'Previous day' }).click(); await page.waitForTimeout(1500)
for (const y of [339, 284, 236, 209]) { await page.mouse.click(509, y); await page.waitForTimeout(900) }
await page.mouse.move(1300, 5)
console.log((await page.evaluate(() => document.body.innerText)).slice(0, 1800))
await shot('day-light')
await theme('dark'); await shot('day-dark')
console.log(lines.join('\n'))
await app.close()
