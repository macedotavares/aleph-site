// Applies scripts/mock-workspace-ops.json to a workspace folder through Aleph's own services.
//
// It does what the repo's backlog tool does (packages/desktop/scripts/backlog.ts: load the folder
// into a throwaway index, run each op through Aleph's services, render the files with Aleph's
// serializer, check a second load gives the same files, write what changed), and adds the few ops
// that tool has no word for: a calendar day, a clone, a field whose values are nodes, a formula, a
// quote or code block, a tag that makes tasks and a tag colour. Run it through build-mock-workspace.mjs.
//
//   tsx mock-workspace-driver.ts <aleph repo> <workspace folder> <ops.json>
//
// Extra ops (every other op is the backlog tool's):
//   { op: 'day', date: '2026-03-14', as: 'd0314' }                      a Calendar day, made when missing
//   { op: 'clone', id, to, at? }                                        a second place for a node (a clone)
//   { op: 'define', …, values: 'nodes' | 'fixed', setBy: 'formula' }    a field's values are nodes / a formula sets it
//   { op: 'formula', id, text }                                         the node becomes a formula row
//   { op: 'kind', id, kind }                                            the node becomes a quote or a code block, its text kept
//   { op: 'field-formula', field, text }                                the formula of a field set by one
//   { op: 'tag-task', tag }                                             the tag makes its nodes tasks
//   { op: 'tag-color', tag, color }                                     one of Aleph's twelve names
//   { op: 'place', name, lat, lon, radius, within?, as? }               a place on the Map (radius in metres; within = the place above it)
//   { op: 'made-at', ids: [...], place }                                notes made at a place (they show on its pin)
// In an `add`'s text and note, `@[name]` or `@[name|label]` is a link to the node `$name` (or a day).

import { join, resolve } from 'node:path'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'

const [repoArg, folderArg, opsArg] = process.argv.slice(2)
if (!repoArg || !folderArg || !opsArg) throw new Error('usage: mock-workspace-driver.ts <aleph repo> <folder> <ops.json>')
const repo = resolve(repoArg)
const desktop = join(repo, 'packages/desktop')
const imp = (p: string) => import(join(desktop, p))

const { readFiles, withIndex } = await imp('scripts/backlog.ts')
const { renderFolder } = await imp('electron/main/org-sync/sync.ts')
const { renderTrash } = await imp('electron/main/org-sync/trash-render.ts')
const { readIndexZone } = await imp('electron/main/org-file-state.ts')
const { writeOrgFiles } = await imp('electron/main/workspace-folder.ts')
const { applyOp } = await imp('electron/main/services/workspace-ops.ts')
const { getOrCreateDate } = await imp('electron/main/services/calendar-dates.ts')
const { createPlacement } = await imp('electron/main/services/placement-edits.ts')
const { setBlockKind } = await imp('electron/main/services/search.ts')
const { updatePropertyDefinition, getPropertyDefinitions } = await imp('electron/main/services/property-definitions.ts')
const { createFieldFormula, firstFormulaChild } = await imp('electron/main/services/field-formula.ts')
const { updateBlock } = await imp('electron/main/services/block-edits.ts')
const { findOrCreateTagBlock } = await imp('electron/main/services/tag-blocks.ts')
const { setTagTask } = await imp('electron/main/services/tag-tasks.ts')
const { setTagColor } = await imp('electron/main/services/tag-colors.ts')
const { namePlaceHere, stampMadeAt } = await imp('electron/main/services/places.ts')
const { positionAfterLast } = await imp('electron/main/services/positions.ts')
const { generateKeyBetween } = await import(join(repo, 'packages/shared/src/index.ts'))

type Ctx = { db: any; requestOrgSync: () => void }
type Files = { org: ReadonlyMap<string, string>; trash: string; zone: string }

const ALIASES: Record<string, string> = {
  notebook: '00000000-0000-0000-0000-000000000008',
  tags: '00000000-0000-0000-0000-000000000004',
}

const render = (db: any): Files => {
  const { files, written } = renderFolder(db)
  return { org: files, trash: renderTrash(db, written).text, zone: readIndexZone(db) }
}
const changes = (a: Files, b: Files) => {
  const out = new Map<string, string | null>()
  for (const [p, t] of b.org) if (a.org.get(p) !== t) out.set(p, t)
  for (const p of a.org.keys()) if (!b.org.has(p)) out.set(p, null)
  return out
}
const same = (a: Files, b: Files) => a.trash === b.trash && changes(a, b).size === 0

/** `@[name]` and `@[name|label]` to the link Aleph writes, `[[id:…][label]]`. */
function linked(ctx: Ctx, text: string, named: Map<string, string>): string {
  return text.replace(/@\[([^\]|]+)(?:\|([^\]]*))?\]/g, (_m, name: string, label?: string) => {
    const id = named.get(name)
    if (id === undefined) throw new Error(`no row named ${name} before its link`)
    const content = ctx.db.prepare('SELECT content FROM blocks WHERE id = ?').pluck().get(id) as string
    return `[[id:${id}][${label ?? content}]]`
  })
}

function extra(ctx: Ctx, op: any, named: Map<string, string>): string | null {
  const ref = (r: string) => (r.startsWith('$') ? (named.get(r.slice(1)) as string) : (ALIASES[r] ?? r))
  const fieldDef = (name: string) => {
    const def = getPropertyDefinitions(ctx).find((d: any) => d.name === name)
    if (def === undefined) throw new Error(`no field named ${name}`)
    return def
  }
  switch (op.op) {
    case 'day': {
      const [y, m, d] = String(op.date).split('-').map(Number)
      const path = getOrCreateDate(ctx, y, m, d)
      if (op.as) named.set(op.as, path.dayId)
      return `day ${op.date}: ${path.dayId}`
    }
    case 'clone': {
      const id = ref(op.id)
      const to = ref(op.to)
      const siblings = ctx.db.prepare('SELECT block_id AS id, position FROM placements WHERE parent_id = ? ORDER BY position').all(to) as Array<{ id: string; position: string }>
      let position = positionAfterLast(ctx.db, to)
      if (op.at === 'first') position = generateKeyBetween(null, siblings[0]?.position ?? null)
      else if (op.at !== undefined && op.at !== 'last') {
        const i = siblings.findIndex((s) => s.id === ref(op.at.after))
        position = generateKeyBetween(siblings[i]!.position, siblings[i + 1]?.position ?? null)
      }
      createPlacement(ctx, id, to, position)
      return `cloned ${id} under ${to}`
    }
    case 'define': {
      if (op.values === undefined && op.setBy === undefined) return null
      const { values, setBy, ...rest } = op
      const log = applyOp(ctx, rest, named, ALIASES)
      const def = fieldDef(op.field)
      const patch: Record<string, unknown> = {}
      if (values !== undefined) patch.valuesMode = values
      if (setBy !== undefined) patch.setBy = setBy
      updatePropertyDefinition(ctx, def.id, patch)
      if (setBy === 'formula') createFieldFormula(ctx, def.id)
      return `${log}; ${JSON.stringify(patch)}`
    }
    case 'field-formula': {
      const id = firstFormulaChild(ctx.db, fieldDef(op.field).id)
      if (id === null) throw new Error(`${op.field} has no formula row`)
      // `[Name]` in the text names a field: Aleph writes it as a link to the definition.
      const text = String(op.text).replace(/\[([^\]]+)\]/g, (_m, name: string) => `[@[[id:${fieldDef(name).id}][${name}]]]`)
      updateBlock(ctx, id, text, null)
      return `formula of ${op.field}: ${text}`
    }
    case 'formula': {
      const id = ref(op.id)
      setBlockKind(ctx, id, 'formula')
      updateBlock(ctx, id, op.text, null)
      return `formula ${id}: ${op.text}`
    }
    case 'kind': {
      const id = ref(op.id)
      setBlockKind(ctx, id, op.kind)
      return `${op.kind} ${id}`
    }
    case 'tag-task': {
      const tagId = findOrCreateTagBlock(ctx, op.tag, Date.now())
      setTagTask(ctx, tagId, { mode: 'on', fieldId: null, doneId: null, todoId: null })
      return `#${op.tag} makes tasks`
    }
    case 'place': {
      const within = op.within === undefined ? null : ref(op.within)
      const id = namePlaceHere(ctx, op.name, { lat: op.lat, lon: op.lon, accuracy: 0 }, op.radius, within)
      if (op.as) named.set(op.as, id)
      return `place ${op.name}: ${id}`
    }
    case 'made-at': {
      const ids = (op.ids as string[]).map(ref)
      stampMadeAt(ctx, ids, ref(op.place))
      return `made at ${op.place}: ${ids.length} notes`
    }
    case 'tag-color': {
      const tagId = findOrCreateTagBlock(ctx, op.tag, Date.now())
      setTagColor(ctx, tagId, op.color)
      return `#${op.tag}: ${op.color}`
    }
    default:
      return null
  }
}

const ops = JSON.parse(readFileSync(resolve(opsArg), 'utf8')) as any[]
const folder = resolve(folderArg)
const before: Files = readFiles(folder)

if (!withIndex(before, (ctx: Ctx) => same(render(ctx.db), before))) throw new Error('the starting files are not as Aleph writes them')

const log: string[] = []
const built: Files = withIndex(before, (ctx: Ctx) => {
  const named = new Map<string, string>()
  ctx.db.transaction(() => {
    for (const op of ops) {
      let o = op
      if (o.op === 'add') {
        o = { ...o, text: linked(ctx, o.text, named), ...(o.note !== undefined ? { note: linked(ctx, o.note, named) } : {}) }
      }
      if (o.op === 'text') o = { ...o, text: linked(ctx, o.text, named) }
      if (o.op === 'note') o = { ...o, note: linked(ctx, o.note, named) }
      log.push(extra(ctx, o, named) ?? applyOp(ctx, o, named, ALIASES))
    }
  })()
  return render(ctx.db)
})
const files: Files = withIndex(built, (ctx: Ctx) => render(ctx.db))
if (!withIndex(files, (ctx: Ctx) => same(render(ctx.db), files))) throw new Error('a save of the result would change it: nothing written')

for (const l of log) console.log(l)
const staging = mkdtempSync(join(tmpdir(), 'aleph-mock-write-'))
try {
  const written = changes(before, files)
  writeOrgFiles(folder, staging, written)
  console.log(`written: ${[...written.keys()].join(', ')}`)
} finally {
  rmSync(staging, { recursive: true, force: true })
}
