import { present } from '@aleph/shared'

// The graph drawing's layout, computed when the site builds (docs/plans/website.md,
// Part 6): a force layout from a fixed seed, so every build draws the same
// picture. Nodes push each other apart, a link pulls its two ends together,
// and a pull to the middle keeps the whole in its frame; the result is then
// fitted to the frame. Each label is set below its node, or on the first
// side where it clears the other labels and nodes.

export interface GraphNode {
  id: string
  /** What its label says: a node's name, a tag's name after its #. */
  name: string
  /** A tag draws as a ring. */
  kind: 'node' | 'tag'
}

export interface GraphInput {
  nodes: GraphNode[]
  links: Array<[string, string]>
}

export interface PlacedNode extends GraphNode {
  x: number
  y: number
  r: number
  degree: number
  /** Where its label's middle stands, and which side of the node it takes. */
  label: { x: number; y: number; side: 'below' | 'above' | 'right' | 'left' } | null
}

export interface GraphLayout {
  width: number
  height: number
  nodes: PlacedNode[]
  links: Array<{ from: PlacedNode; to: PlacedNode }>
}

export interface LayoutOptions {
  width: number
  height: number
  seed: number
  /** Space kept clear at the frame's edges. */
  margin: number
  /** The labels' size, which their room is estimated from. */
  labelSize: number
  /** Which nodes carry a label. */
  labelled?: (node: PlacedNode) => boolean
  iterations?: number
  /** How many seeds to try, the layout with the fewest crossings kept. */
  tries?: number
}

/** A small seeded random source (mulberry32): the same seed, the same numbers. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A node's radius: a disc grows with its links, as the app's graph sizes them. */
export const radiusOf = (degree: number, kind: GraphNode['kind']): number => (kind === 'tag' ? 7 : 3.5) + Math.sqrt(degree) * 1.6

export function layoutGraph(input: GraphInput, options: LayoutOptions): GraphLayout {
  const { width, height, seed, margin, labelSize } = options
  const index = new Map(input.nodes.map((n, i) => [n.id, i]))
  const links = input.links.map(([a, b]) => {
    const from = index.get(a)
    const to = index.get(b)
    if (from === undefined || to === undefined) throw new Error(`A link names a node the graph lacks: ${a} to ${b}`)
    return [from, to] as const
  })
  const degree = input.nodes.map(() => 0)
  for (const [a, b] of links) {
    degree[a] = (degree[a] ?? 0) + 1
    degree[b] = (degree[b] ?? 0) + 1
  }

  // A force layout settles in one of many shapes. Each try starts from its
  // own seed, drawn from the given one; the shape with the fewest crossing
  // links is kept, then the one with the shortest links.
  let best: { xs: number[]; ys: number[]; score: number } | null = null
  for (let t = 0; t < (options.tries ?? 24); t++) {
    const { xs, ys } = simulate(input.nodes.length, links, width, height, seeded(seed * 1009 + t), options.iterations ?? 600)
    let length = 0
    for (const [a, b] of links) length += Math.hypot(present(xs[a]) - present(xs[b]), present(ys[a]) - present(ys[b]))
    const score = crossings(xs, ys, links) * 1e9 + length
    if (best === null || score < best.score) best = { xs, ys, score }
  }
  const { xs, ys } = present(best)

  // Fitted to the frame, inside its margin.
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)]
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)]
  const fitX = (x: number) => margin + ((x - minX) / Math.max(maxX - minX, 1)) * (width - 2 * margin)
  const fitY = (y: number) => margin + ((y - minY) / Math.max(maxY - minY, 1)) * (height - 2 * margin)
  const round = (v: number) => Math.round(v * 10) / 10

  const nodes: PlacedNode[] = input.nodes.map((node, i) => ({
    ...node,
    x: round(fitX(present(xs[i]))),
    y: round(fitY(present(ys[i]))),
    r: round(radiusOf(present(degree[i]), node.kind)),
    degree: present(degree[i]),
    label: null,
  }))
  placeLabels(nodes, { width, height, labelSize, labelled: options.labelled ?? (() => true) })
  return { width, height, nodes, links: links.map(([a, b]) => ({ from: present(nodes[a]), to: present(nodes[b]) })) }
}

interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

/** Fruchterman and Reingold's forces in the frame's own shape, cooling as they go. */
function simulate(n: number, links: Array<readonly [number, number]>, width: number, height: number, random: () => number, iterations: number) {
  const k = Math.sqrt((width * height) / n) * 0.62
  const xs = Array.from({ length: n }, () => width / 2 + (random() - 0.5) * width * 0.6)
  const ys = Array.from({ length: n }, () => height / 2 + (random() - 0.5) * height * 0.6)
  let heat = Math.max(width, height) / 8
  for (let step = 0; step < iterations; step++) {
    const dx = new Array<number>(n).fill(0)
    const dy = new Array<number>(n).fill(0)
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let ex = present(xs[i]) - present(xs[j])
        let ey = present(ys[i]) - present(ys[j])
        let d = Math.hypot(ex, ey)
        if (d < 0.01) {
          ex = random() - 0.5
          ey = random() - 0.5
          d = Math.hypot(ex, ey)
        }
        const push = (k * k) / d
        dx[i] = (dx[i] ?? 0) + (ex / d) * push
        dy[i] = (dy[i] ?? 0) + (ey / d) * push
        dx[j] = (dx[j] ?? 0) - (ex / d) * push
        dy[j] = (dy[j] ?? 0) - (ey / d) * push
      }
    }
    for (const [a, b] of links) {
      const ex = present(xs[a]) - present(xs[b])
      const ey = present(ys[a]) - present(ys[b])
      const d = Math.max(Math.hypot(ex, ey), 0.01)
      const pull = (d * d) / k
      dx[a] = (dx[a] ?? 0) - (ex / d) * pull
      dy[a] = (dy[a] ?? 0) - (ey / d) * pull
      dx[b] = (dx[b] ?? 0) + (ex / d) * pull
      dy[b] = (dy[b] ?? 0) + (ey / d) * pull
    }
    for (let i = 0; i < n; i++) {
      // The pull to the middle, scaled to the frame's sides so the graph fills it.
      dx[i] = (dx[i] ?? 0) - ((present(xs[i]) - width / 2) / width) * k * 1.2
      dy[i] = (dy[i] ?? 0) - ((present(ys[i]) - height / 2) / height) * k * 1.2
      const d = Math.max(Math.hypot(present(dx[i]), present(dy[i])), 0.01)
      const move = Math.min(d, heat)
      xs[i] = (xs[i] ?? 0) + (present(dx[i]) / d) * move
      ys[i] = (ys[i] ?? 0) + (present(dy[i]) / d) * move
    }
    heat = Math.max(heat * 0.99, 0.5)
  }
  return { xs, ys }
}

/** How many pairs of links cross, ends shared left out. */
export function crossings(xs: number[], ys: number[], links: Array<readonly [number, number]>): number {
  const side = (a: number, b: number, c: number) =>
    Math.sign((present(xs[b]) - present(xs[a])) * (present(ys[c]) - present(ys[a])) - (present(ys[b]) - present(ys[a])) * (present(xs[c]) - present(xs[a])))
  let count = 0
  for (let i = 0; i < links.length; i++) {
    for (let j = i + 1; j < links.length; j++) {
      const [a, b] = present(links[i])
      const [c, d] = present(links[j])
      if (a === c || a === d || b === c || b === d) continue
      if (side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)) count++
    }
  }
  return count
}

/** Sets each label on the first side of its node where it clears the frame, the nodes and the labels set before it. */
function placeLabels(nodes: PlacedNode[], o: { width: number; height: number; labelSize: number; labelled: (node: PlacedNode) => boolean }) {
  const taken: Box[] = nodes.map((n) => ({ left: n.x - n.r, right: n.x + n.r, top: n.y - n.r, bottom: n.y + n.r }))
  // The best-linked first, so the hubs keep the place under them.
  const order = [...nodes].filter(o.labelled).sort((a, b) => b.degree - a.degree)
  const gap = 4
  for (const node of order) {
    const w = estimateWidth(node, o.labelSize)
    const h = o.labelSize * 1.2
    const sides = [
      { side: 'below', x: node.x, y: node.y + node.r + gap + h / 2 },
      { side: 'above', x: node.x, y: node.y - node.r - gap - h / 2 },
      { side: 'right', x: node.x + node.r + gap + w / 2, y: node.y },
      { side: 'left', x: node.x - node.r - gap - w / 2, y: node.y },
    ] as const
    for (const s of sides) {
      const box = { left: s.x - w / 2, right: s.x + w / 2, top: s.y - h / 2, bottom: s.y + h / 2 }
      if (box.left < 0 || box.right > o.width || box.top < 0 || box.bottom > o.height) continue
      if (taken.some((t) => overlaps(t, box))) continue
      node.label = { x: Math.round(s.x * 10) / 10, y: Math.round(s.y * 10) / 10, side: s.side }
      taken.push(box)
      break
    }
  }
}

/** What a node's label reads: a tag's name after its #. */
export const labelText = (node: GraphNode): string => (node.kind === 'tag' ? `#${node.name}` : node.name)

/** About how wide a label sets in the sans face: a little over half its size a character. */
const estimateWidth = (node: GraphNode, size: number) => labelText(node).length * size * 0.56
