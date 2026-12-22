# Mock workspace for the website's screenshots

An invented workspace: a year of notes (January to 19 December 2026) from a made-up
independent designer-researcher. Nobody's real notes, names or employers are in it.
It holds about 250 nodes: 9 books, 4 projects with tasks (progress such as 2/4), 5 people,
5 ideas, a trip budget with formulas, 4 expenses whose Total is a formula field, 4 saved
searches, a clone, a quote, a code block, links between nodes, notes under rows, and 12 Calendar
days (one rich: 17 December). Rows with children open folded, so the bullets show their halos.

## Open it in Aleph

Work on a copy, because Aleph writes its own files into any workspace it opens.

1. Copy this folder, for example to `~/Documents/Field Notes` (the folder's name is the workspace's name).
2. Start Aleph. On the Welcome screen choose "Open existing workspace" (or, from a workspace,
   the workspace switcher at the top of the sidebar, then "Open another workspace"), and pick the copy.
3. For a clean first run, use a blank `--user-data-dir`.

On a new day Aleph adds that day's empty page to the Calendar, so a copy opened later differs in
one `calendar/` file. Opening and closing leaves the other files byte for byte as they are.

## How it was built

Nothing here was typed as Org text. `scripts/mock-workspace-ops.gen.mjs` holds the content as a
list of operations and writes `scripts/mock-workspace-ops.json`. `scripts/build-mock-workspace.mjs`
makes an empty starting workspace and runs those operations through Aleph's own services
(`scripts/mock-workspace-driver.ts`: the repo's backlog tool, `packages/desktop/scripts/backlog.ts`,
plus a few extra operations for days, clones, node-valued fields, formulas, task tags and tag colours).
Aleph's serializer writes every file, and the driver checks that a second load gives the same files.

## Rebuild it

From `aleph-site`, with the Aleph checkout beside it (`../aleph`)
(or pass `--repo <path>`):

```
node scripts/mock-workspace-ops.gen.mjs      # only after editing the content
node scripts/build-mock-workspace.mjs        # rewrites this folder, keeping this README
```

Ids and a few creation times differ at each rebuild. The screenshots in `../mock-workspace-shots/`
come from `scripts/mock-workspace-shots.mjs`, which drives a scratch build of Aleph on a copy
(it has the scratchpad paths of the session that wrote it; adjust them).
