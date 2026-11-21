// The inserts the site draws in code, by the names a `#insert` row gives
// them (docs/plans/website.md, decision 15): one for each in the page map.
// The export stops on an insert the CMS names that isn't here, and
// `src/inserts/index.ts` draws each (`test/inserts.test.ts` holds the two
// lists equal).

export const INSERT_NAMES = [
  'Outline window',
  'The file',
  'Clones',
  'Tags and properties',
  'Search node',
  'Graph',
  'Phone',
  'Network table',
  'Commits by month',
] as const

export type InsertName = (typeof INSERT_NAMES)[number]
