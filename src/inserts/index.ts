// The inserts' drawings: each name `names.ts` lists, mapped to the component
// that draws it (Part 6 of docs/plans/website.md). The network table is a
// `Placeholder` frame naming it until Part 3 makes the inventory it draws.

import Placeholder from '../components/Placeholder.astro'
import Clones from './drawings/Clones.astro'
import CommitsByMonth from './drawings/CommitsByMonth.astro'
import Graph from './drawings/Graph.astro'
import OutlineWindow from './drawings/OutlineWindow.astro'
import Phone from './drawings/Phone.astro'
import SearchNode from './drawings/SearchNode.astro'
import TagsAndProperties from './drawings/TagsAndProperties.astro'
import TheFile from './drawings/TheFile.astro'
import type { InsertName } from './names.ts'

/** A drawing takes the insert's name and its description. */
export type Drawing = (props: { name: string; alt: string }) => unknown

export const inserts: Record<InsertName, Drawing> = {
  'Outline window': OutlineWindow,
  'The file': TheFile,
  Clones,
  'Tags and properties': TagsAndProperties,
  'Search node': SearchNode,
  Graph,
  Phone,
  // The network table is drawn from `NETWORK_INVENTORY`, which Part 3 makes.
  'Network table': Placeholder,
  'Commits by month': CommitsByMonth,
}
