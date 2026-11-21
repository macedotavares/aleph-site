// A title as a route or an anchor (docs/plans/website.md, decision 15):
// lower case, accents dropped, anything other than a letter or digit becomes
// `-`, runs of `-` joined, ends trimmed. An apostrophe is dropped first, so
// "How it's made" reads `how-its-made`, as the plan's page map writes it.

export function slug(title: string): string {
  return title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Slugs that stay unique among those already taken: a repeat takes `-2`,
 * `-3`. A title with no letter or digit takes `fallback`.
 */
export function uniqueSlugs(fallback: string): (title: string) => string {
  const taken = new Set<string>()
  return (title) => {
    const base = slug(title) || fallback
    let out = base
    for (let n = 2; taken.has(out); n++) out = `${base}-${n}`
    taken.add(out)
    return out
  }
}
