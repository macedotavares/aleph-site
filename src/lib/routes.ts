// A page's address under the site's base path (`BASE_PATH` in
// `site.config.ts`). Pages are built as folders, so each address ends in a
// slash and a static host serves it with no redirect.

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

/** `/` for the home page, `/what-it-does` for another, as the site's address. */
export function pageHref(route: string): string {
  const path = route.replace(/^\/|\/$/g, '')
  return path === '' ? `${BASE}/` : `${BASE}/${path}/`
}

/**
 * The address a link from the CMS goes to. An internal one is the export's
 * `/route#anchor`, and becomes a page's address with its anchor; any other is
 * an address elsewhere, kept as it is.
 */
export function linkHref(to: string, internal: boolean): string {
  if (!internal) return to
  const hash = to.indexOf('#')
  return hash < 0 ? pageHref(to) : `${pageHref(to.slice(0, hash))}${to.slice(hash)}`
}
