// The site's pages as the export wrote them (`content/cms.json`, from the
// workspace's CMS node; docs/plans/website.md, decisions 12 and 15).

import { SITE_NAME } from '../../site.config.ts'
import raw from '../../content/cms.json'
import { strings } from '../strings.ts'
import type { Cms, Page } from './cms-types.ts'

export const cms = raw as unknown as Cms

/**
 * The pages to build. An empty CMS builds the home page alone, with the mark
 * and the site's description, so the site stands before a word is written.
 */
export function pagesOf(source: Cms): Page[] {
  if (source.pages.length > 0) return source.pages
  return [{ title: SITE_NAME, route: '/', note: strings.siteDescription, sections: [] }]
}

/** A page's route as the static router's parameter: none for `/`, else the route without its slash. */
export const routeParam = (route: string): string | undefined => (route === '/' ? undefined : route.replace(/^\//, ''))
