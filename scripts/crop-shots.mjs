// Cuts the close-up pictures of the site from the full captures in mock-workspace-shots/ (2880 px wide), light and
// dark, into public/screenshots/crop-<name>-<theme>.png. Run it after new captures: `pnpm crops`.
// A region is [x, y, width, height] in the window's own points (1440 wide), so half the capture's pixels.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
const require = createRequire(import.meta.url)
const sharp = createRequire(require.resolve('astro/package.json'))('sharp')
const HERE = fileURLToPath(new URL('..', import.meta.url))
const CROPS = {
  outline: ['feature-outlines-page', [444, 54, 786, 440]],
  tags: ['feature-tags-and-fields-page', [444, 54, 786, 366]],
  day: ['day', [444, 54, 786, 434]],
  formulas: ['feature-formulas', [444, 54, 540, 242]],
  search: ['feature-search-saved', [444, 54, 786, 440]],
  graph: ['feature-graph', [420, 190, 830, 595]],
  map: ['feature-map-zoom', [222, 52, 612, 520]],
  trails: ['feature-trails', [838, 2, 594, 601]],
  pdf: ['feature-pdf-viewer', [190, 236, 1070, 450]],
  history: ['feature-history', [444, 52, 786, 324]],
  customisation: ['feature-customisation', [420, 90, 800, 546]],
}
await Promise.all(Object.entries(CROPS).flatMap(([name, [from, [x, y, w, h]]]) => ['light', 'dark'].map(theme =>
  sharp(join(HERE, `mock-workspace-shots/${from}-${theme}.png`))
    .extract({ left: x * 2, top: y * 2, width: w * 2, height: h * 2 })
    .png({ palette: true, quality: 95, effort: 8 })
    .toFile(join(HERE, `public/screenshots/crop-${name}-${theme}.png`)))))
console.log(`${Object.keys(CROPS).length} pictures, light and dark`)
