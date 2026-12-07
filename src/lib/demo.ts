import { present } from '@aleph/shared'

// The drawings' demos (docs/plans/website.md, Part 6; decision 27). A drawing
// holds still until its Play button is pressed. Pressed, the button stays
// pressed (`aria-pressed`) while the demo plays, and the drawing ends in its
// final state (`data-state="done"`); pressed again while it plays, the demo
// stops and the drawing is put back as it was. A press after the end plays it
// again from the start.
//
// The motion is the design system's (Motion, rules 1, 4, 5 and 7): a row
// travels on the row spring (`--motion-travel`, `--ease-spring`); typing is
// still, a character a step (`--site-typing-step`). Under reduced motion
// nothing travels: a row that moves fades out and back in at quick
// (`--motion-quick`), and reaches its place with no transform. Every duration
// is read from the tokens.

export type DemoKind = 'tab' | 'type'

type Stopped = () => boolean

/** A duration token's value in ms, as the root computes it. */
function duration(name: string): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const value = Number.parseFloat(raw)
  if (Number.isNaN(value)) throw new Error(`${name} is no duration: "${raw}"`)
  return raw.endsWith('ms') ? value : value * 1000
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Runs a transition on `el` and waits for it to end, or for its length and a frame, whichever comes first. */
function transition(el: HTMLElement, property: string, ms: number, start: () => void): Promise<void> {
  return new Promise((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      el.removeEventListener('transitionend', onEnd)
      resolve()
    }
    const onEnd = (e: TransitionEvent) => {
      if (e.target === el && e.propertyName === property) finish()
    }
    el.addEventListener('transitionend', onEnd)
    start()
    setTimeout(finish, ms + 50)
  })
}

/** Fades `el` to `opacity` at quick. */
function fade(el: HTMLElement, opacity: 0 | 1): Promise<void> {
  const quick = duration('--motion-quick')
  el.style.transition = 'opacity var(--motion-quick) var(--ease-out)'
  return transition(el, 'opacity', quick, () => {
    el.style.opacity = String(opacity)
  })
}

/**
 * Tab: the row named `move` goes under the row above it (`data-row="parent"`),
 * after that row's last child, and travels there from where it stood.
 */
async function tab(stage: HTMLElement, stopped: Stopped): Promise<void> {
  await wait(duration('--site-demo-beat'))
  if (stopped()) return
  const row = stage.querySelector<HTMLElement>('[data-row="move"]')
  const list = stage.querySelector<HTMLElement>('[data-row="parent"] > .outline-rows')
  if (row === null || list === null) throw new Error('The Tab demo needs a row "move" and a row "parent" with rows under it.')

  if (reduced()) {
    await fade(row, 0)
    if (stopped()) return
    list.append(row)
    await fade(row, 1)
    row.style.removeProperty('transition')
    row.style.removeProperty('opacity')
    return
  }

  // From where it stood to its place under the row above: drawn at the old
  // place first, then let go to the new one on the spring.
  const before = row.getBoundingClientRect()
  list.append(row)
  const after = row.getBoundingClientRect()
  row.style.transform = `translate(${before.left - after.left}px, ${before.top - after.top}px)`
  row.getBoundingClientRect()
  row.style.transition = 'transform var(--motion-travel) var(--ease-spring)'
  await transition(row, 'transform', duration('--motion-travel'), () => {
    row.style.transform = ''
  })
  row.style.removeProperty('transition')
  row.style.removeProperty('transform')
}

/**
 * Typing: each place of the node (`[data-typed]`) gains the same text, a
 * character a step; the caret stands at the end of the first. Typing is
 * still: the text appears, nothing moves.
 */
async function type(stage: HTMLElement, stopped: Stopped): Promise<void> {
  const places = [...stage.querySelectorAll<HTMLElement>('[data-typed]')]
  const text = places[0]?.dataset.typed
  if (text === undefined) throw new Error('The typing demo needs a place to type in.')
  const step = duration('--site-typing-step')
  for (const ch of text) {
    await wait(step)
    if (stopped()) return
    for (const place of places) place.textContent += ch
  }
}

const DEMOS: Record<DemoKind, (stage: HTMLElement, stopped: Stopped) => Promise<void>> = { tab, type }

/** Gives each drawing with a demo under `root` its Play button. */
export function wireDemos(root: ParentNode): void {
  for (const figure of root.querySelectorAll<HTMLElement>('.drawing[data-demo]')) {
    if (figure.dataset.wired === 'true') continue
    figure.dataset.wired = 'true'
    const kind = figure.dataset.demo as DemoKind
    const button = present(figure.querySelector<HTMLButtonElement>('.drawing-play'))
    const stage = present(figure.querySelector<HTMLElement>('.drawing-stage'))
    const start = stage.innerHTML
    let run = 0

    const settle = (state: 'still' | 'playing' | 'done') => {
      figure.dataset.state = state
      button.setAttribute('aria-pressed', String(state === 'playing'))
    }
    settle('still')

    button.addEventListener('click', () => {
      const playing = figure.dataset.state === 'playing'
      const mine = ++run
      stage.innerHTML = start
      if (playing) {
        settle('still')
        return
      }
      settle('playing')
      void DEMOS[kind](stage, () => mine !== run).then(() => {
        if (mine === run) settle('done')
      })
    })
  }
}
