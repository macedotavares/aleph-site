// The graph drawing's layout (docs/plans/website.md, Part 6): seeded, so
// every build draws the same picture; inside its frame; no node on another;
// no label on a node or another label; and a link's two ends nearer each
// other than two nodes with no link between them.

import { describe, expect, it } from 'vitest'
import { labelText, layoutGraph, seeded, type GraphInput } from '../src/lib/graph-layout.ts'

const names = ['Middlemarch', 'Walden', 'Moby-Dick', 'Frankenstein', 'George Eliot', 'Henry David Thoreau', 'Herman Melville', 'Mary Shelley', 'Concord', 'Geneva', 'Reading list']
const input: GraphInput = {
  nodes: [{ id: 'book', name: 'book', kind: 'tag' }, ...names.map((id) => ({ id, name: id, kind: 'node' as const }))],
  links: [
    ['Middlemarch', 'George Eliot'],
    ['Walden', 'Henry David Thoreau'],
    ['Moby-Dick', 'Herman Melville'],
    ['Frankenstein', 'Mary Shelley'],
    ['Walden', 'Concord'],
    ['Frankenstein', 'Geneva'],
    ['Middlemarch', 'book'],
    ['Walden', 'book'],
    ['Moby-Dick', 'book'],
    ['Frankenstein', 'book'],
    ['Reading list', 'Walden'],
    ['Reading list', 'Middlemarch'],
  ],
}
const options = { width: 600, height: 400, seed: 7, margin: 20, labelSize: 12 }

describe('the graph’s layout', () => {
  it('draws the same picture from the same seed, and another from another', () => {
    expect(layoutGraph(input, options)).toEqual(layoutGraph(input, options))
    expect(layoutGraph(input, { ...options, seed: 8 }).nodes.map((n) => n.x)).not.toEqual(layoutGraph(input, options).nodes.map((n) => n.x))
  })

  it('keeps every node inside its frame, and none on another', () => {
    const { nodes } = layoutGraph(input, options)
    for (const n of nodes) {
      expect(n.x - n.r).toBeGreaterThanOrEqual(0)
      expect(n.x + n.r).toBeLessThanOrEqual(options.width)
      expect(n.y - n.r).toBeGreaterThanOrEqual(0)
      expect(n.y + n.r).toBeLessThanOrEqual(options.height)
    }
    for (const [i, a] of nodes.entries()) {
      for (const b of nodes.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.id} and ${b.id}`).toBeGreaterThan(a.r + b.r)
    }
  })

  it('sets each label in the frame, clear of the nodes and the other labels', () => {
    const { nodes } = layoutGraph(input, options)
    const boxes = nodes.flatMap((n) => {
      if (n.label === null) return []
      const w = labelText(n).length * options.labelSize * 0.56
      const h = options.labelSize * 1.2
      return [{ id: n.id, left: n.label.x - w / 2, right: n.label.x + w / 2, top: n.label.y - h / 2, bottom: n.label.y + h / 2 }]
    })
    expect(boxes.length).toBeGreaterThan(nodes.length / 2)
    for (const box of boxes) {
      expect(box.left).toBeGreaterThanOrEqual(0)
      expect(box.right).toBeLessThanOrEqual(options.width)
      for (const n of nodes) {
        const clear = n.x + n.r <= box.left || n.x - n.r >= box.right || n.y + n.r <= box.top || n.y - n.r >= box.bottom
        expect(clear, `${box.id}'s label on ${n.id}`).toBe(true)
      }
      for (const other of boxes) {
        if (other === box) continue
        const clear = other.right <= box.left || other.left >= box.right || other.bottom <= box.top || other.top >= box.bottom
        expect(clear, `${box.id}'s label on ${other.id}'s`).toBe(true)
      }
    }
  })

  it('draws a link’s ends nearer each other than two nodes with no link', () => {
    const layout = layoutGraph(input, options)
    const linked = new Set(input.links.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]))
    const near: number[] = []
    const far: number[] = []
    for (const [i, a] of layout.nodes.entries()) {
      for (const b of layout.nodes.slice(i + 1)) (linked.has(`${a.id}|${b.id}`) ? near : far).push(Math.hypot(a.x - b.x, a.y - b.y))
    }
    const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length
    expect(mean(near)).toBeLessThan(mean(far) * 0.6)
  })

  it('refuses a link to a node it lacks', () => {
    expect(() => layoutGraph({ ...input, links: [['Walden', 'Atlantis']] }, options)).toThrow(/Atlantis/)
  })

  it('draws its numbers from a seeded source', () => {
    const [a, b] = [seeded(1), seeded(1)]
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
})
