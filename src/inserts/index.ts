// The inserts' drawings: each name `names.ts` lists, mapped to the component
// that draws it. A drawing not yet made is a `Placeholder` frame naming it
// (Part 6 of docs/plans/website.md draws them).

import Placeholder from '../components/Placeholder.astro'
import CommitsByMonth from './drawings/CommitsByMonth.astro'
import OutlineWindow from './drawings/OutlineWindow.astro'
import type { InsertName } from './names.ts'

/** A drawing takes the insert's name and its description. */
export type Drawing = (props: { name: string; alt: string }) => unknown

export const inserts: Record<InsertName, Drawing> = {
  'Outline window': OutlineWindow,
  'The file': Placeholder,
  Clones: Placeholder,
  'Tags and properties': Placeholder,
  'Search node': Placeholder,
  Graph: Placeholder,
  Phone: Placeholder,
  // The network table is drawn from `NETWORK_INVENTORY`, which Part 3 makes.
  'Network table': Placeholder,
  'Commits by month': CommitsByMonth,
}
