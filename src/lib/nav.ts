import { strings } from '../strings.ts'
import { pageHref } from './routes.ts'

/** A page in the navigation. */
export interface NavItem {
  title: string
  href: string
  current?: boolean
}

/**
 * The pages in their order, the first one, home, named "Home" (its title is
 * the product's name, which the mark beside the pages says already), and
 * `current` marked.
 */
export function navFor(pages: ReadonlyArray<{ title: string; route: string }>, current: string): NavItem[] {
  return pages.map((page, i) => ({
    title: i === 0 ? strings.navHome : page.title,
    href: pageHref(page.route),
    current: page.route === current,
  }))
}
