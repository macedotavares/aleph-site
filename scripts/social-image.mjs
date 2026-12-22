// Draws the picture a shared link shows (public/social.png, 1200 x 630) and the icon a phone's home screen uses
// (public/apple-touch-icon.png, 180 x 180), in the site's own fonts. Run it with `pnpm social` after the headline or
// the home page's picture changes.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { chromium } from 'playwright'
const HERE = fileURLToPath(new URL('..', import.meta.url))
const data = (path, type) => `data:${type};base64,${readFileSync(join(HERE, path)).toString('base64')}`
const logo = data('public/logo.svg', 'image/svg+xml')
const serif = data('node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-opsz-normal.woff2', 'font/woff2')
const sans = data('node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2', 'font/woff2')
const browser = await chromium.launch()
const draw = async (width, height, html, file) => {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(html)
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]))
  await page.screenshot({ path: join(HERE, 'public', file) })
}
await draw(1200, 630, `<style>
  @font-face { font-family: S; src: url(${serif}); font-weight: 200 900 } @font-face { font-family: G; src: url(${sans}); font-weight: 100 900 }
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; color: #1c1c1e; background: linear-gradient(135deg, #dff1ef, #e4eafa 55%, #e3e1fb) }
  .name { position: absolute; left: 72px; top: 64px; display: flex; align-items: center; gap: 14px; font: 650 36px S }
  h1 { position: absolute; left: 72px; top: 178px; margin: 0; font: 600 76px/1.04 S; letter-spacing: -0.035em }
  p { position: absolute; left: 72px; top: 440px; width: 430px; margin: 0; font: 400 27px/1.4 G; color: #55555c }
  .shot { position: absolute; left: 650px; top: 92px; width: 1000px; border-radius: 14px; box-shadow: 0 0 0 1px rgb(28 28 30 / .1), 0 24px 60px rgb(28 28 60 / .25) }
</style><div class="name"><img src="${logo}" height="48">Aleph</div><h1>Every note,<br>from every<br>angle</h1>
<p>A free and open-source outliner that keeps your notes as plain files.</p><img class="shot" src="${data('public/screenshots/crop-outline-light.png', 'image/png')}">`, 'social.png')
await draw(180, 180, `<body style="margin:0;height:180px;display:grid;place-items:center;background:#fff"><img src="${logo}" width="124"></body>`, 'apple-touch-icon.png')
await browser.close()
