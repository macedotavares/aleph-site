// A page's address under the site's base path (`BASE_PATH` in
// `site.config.ts`). Pages are built as folders, so each address ends in a
// slash and a static host serves it with no redirect.

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

/** `/` for the home page, `/what-it-does` for another, as the site's address. */
export function pageHref(route: string): string {
  const path = route.replace(/^\/|\/$/g, '')
  return path === '' ? `${BASE}/` : `${BASE}/${path}/`
}
