// Ids for what a page draws more than once (the mark's gradients): a count
// kept across the build, so each id is unique on its page and the same from
// one build to the next.

let next = 0

export function uniqueId(prefix: string): string {
  next += 1
  return `${prefix}-${next}`
}
