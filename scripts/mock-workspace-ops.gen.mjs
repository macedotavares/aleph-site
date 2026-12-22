// Writes mock-workspace-ops.json: the ops the mock workspace is built from.
// Everything here is invented: no real person, employer or note. Edit this file, run it
// (node scripts/mock-workspace-ops.gen.mjs), then rebuild the workspace with build-mock-workspace.mjs.

import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ops = []
let n = 0
let clock = { date: '2026-01-05', minute: 9 * 60 }

/** Sets the day the next rows are made on; each row then takes a few minutes more. */
const on = (date, hour = 9, minute = 0) => {
  clock = { date, minute: hour * 60 + minute }
}
const stamp = () => {
  clock.minute += 3 + (n % 5)
  const m = clock.minute
  return `${clock.date} ${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** A row. Returns its `$name` so a later op can name it. */
const add = (parent, text, o = {}) => {
  const as = o.as ?? `r${++n}`
  const op = { op: 'add', parent, text, as, created: o.at ?? stamp() }
  for (const k of ['note', 'tags', 'fields', 'query', 'view']) if (o[k] !== undefined) op[k] = o[k]
  ops.push(op)
  if (o.todo) ops.push({ op: 'task', id: `$${as}`, state: 'todo' })
  if (o.done) ops.push({ op: 'task', id: `$${as}`, state: 'todo' }, { op: 'tick', id: `$${as}`, on: o.done === true ? clock.date : o.done })
  return `$${as}`
}
const tick = (id, on) => ops.push({ op: 'tick', id, on })
const clone = (id, to, at) => ops.push({ op: 'clone', id, to, ...(at ? { at } : {}) })

// --- tags and their fields --------------------------------------------------------------

ops.push({ op: 'tag-task', tag: 'task' }, { op: 'tag-color', tag: 'task', color: 'neutral' })
ops.push({ op: 'tag-color', tag: 'book', color: 'purple' })
ops.push({ op: 'define', tag: 'book', field: 'Author' })
ops.push({ op: 'define', tag: 'book', field: 'Status', type: 'free', options: ['To read', 'Reading', 'Done'] })
ops.push({ op: 'define', tag: 'book', field: 'Rating', type: 'number' })
ops.push({ op: 'define', tag: 'book', field: 'Finished', type: 'date' })
ops.push({ op: 'tag-color', tag: 'person', color: 'cyan' })
ops.push({ op: 'define', tag: 'person', field: 'Role' })
ops.push({ op: 'tag-color', tag: 'project', color: 'teal' })
ops.push({ op: 'define', tag: 'project', field: 'Stage', type: 'free', options: ['Idea', 'Active', 'Paused', 'Done'] })
ops.push({ op: 'define', tag: 'project', field: 'Due', type: 'date' })
ops.push({ op: 'define', tag: 'project', field: 'Client', values: 'nodes' })
ops.push({ op: 'tag-color', tag: 'idea', color: 'yellow' })
ops.push({ op: 'tag-color', tag: 'expense', color: 'maroon' })
ops.push({ op: 'define', tag: 'expense', field: 'Price', type: 'number' })
ops.push({ op: 'define', tag: 'expense', field: 'Qty', type: 'number' })
ops.push({ op: 'define', tag: 'expense', field: 'Total', type: 'number', setBy: 'formula' })
ops.push({ op: 'field-formula', field: 'Total', text: '=[Price]*[Qty]' })

// --- the Notebook's sections -------------------------------------------------------------

on('2026-01-05', 9, 0)
const reading = add('notebook', 'Reading', { note: 'Books, and what I think of them while they are fresh.' })
const projects = add('notebook', 'Projects', { note: 'Anything with a date and a person waiting on it.' })
const trips = add('notebook', 'Trips')
const ideas = add('notebook', 'Ideas')
const people = add('notebook', 'People')
const lookingBack = add('notebook', 'Looking back')

// --- people ---------------------------------------------------------------------------------

on('2026-01-07', 10, 0)
const marta = add(people, 'Marta Okonkwo', { tags: ['person'], fields: { Role: 'Curator, Quiet Rooms' }, note: 'Prefers email in the mornings. Likes a proof on paper.', as: 'marta' })
const elio = add(people, 'Elio Brandt', { tags: ['person'], fields: { Role: 'Sign painter' }, as: 'elio' })
const sunniva = add(people, 'Sunniva Aalto', { tags: ['person'], fields: { Role: 'Typographer' }, as: 'sunniva' })
const dev = add(people, 'Dev Chaudhry', { tags: ['person'], fields: { Role: 'Printer' }, note: 'Closed on Mondays. Proofs take two days.', as: 'dev' })
const noor = add(people, 'Noor Haddad', { tags: ['person'], fields: { Role: 'Reading group' }, as: 'noor' })

// --- books ----------------------------------------------------------------------------------
// Reading holds the search for the books in hand, the one book I keep quoting, and the shelf with
// every other book on it.

const searchFor = (status) => ({
  filter: {
    kind: 'all',
    children: [
      { kind: 'tag', op: 'has-any', tags: ['book'] },
      { kind: 'property', key: 'Status', op: 'has-any', values: [{ type: 'free', raw: status }] },
    ],
  },
})
add(reading, 'Books I am reading', { at: '2026-10-09 08:00', as: 'readingnow', query: searchFor('Reading') })
const book = (parent, title, author, status, rating, finished, at, extra = {}) => {
  const fields = { Author: author, Status: status }
  if (rating) fields.Rating = String(rating)
  if (finished) fields.Finished = finished
  return add(parent, title, { tags: ['book'], fields, at, as: extra.as, note: extra.note })
}
const quiet = book(reading, 'A Field Guide to Quiet Rooms', 'Tobias Renner', 'Done', 5, '2026-03-29', '2026-02-16 21:00', {
  as: 'quietbook',
  note: 'The best thing I read this year. I keep quoting it.',
})
const shelf = add(reading, 'On the shelf', { at: '2026-01-05 09:06', as: 'shelf' })
const salt = book(shelf, 'The Salt Cartographer', 'Ilse Marchetti', 'Done', 4, '2026-02-14', '2026-01-12 20:10', { as: 'salt' })
const paper = book(shelf, 'Paper Weather', 'Ada Okafor-Lind', 'Done', 3, '2026-05-08', '2026-04-02 22:15', { as: 'paper' })
const henri = book(shelf, 'The Long Afternoon of Henri Voss', 'Claire Doyen', 'Done', 4, '2026-07-19', '2026-06-01 19:30', { as: 'henri' })
const small = book(shelf, 'Small Systems', 'Nils Haverford', 'Reading', null, null, '2026-10-08 18:45', { as: 'small' })
const slowly = book(shelf, 'On Looking Slowly', 'Mirela Dragan', 'Reading', null, null, '2026-11-02 08:20', { as: 'slowly' })
const typo = book(shelf, "The Typographer's Daughter", 'Sunniva Aalto', 'To read', null, null, '2026-11-20 12:05', { as: 'typo' })
book(shelf, 'Maps of Nowhere', 'Joel Ashworth', 'To read', null, null, '2026-11-24 09:40', { as: 'maps' })
book(shelf, 'Letters from a Lighthouse', 'Hana Beaumont', 'To read', null, null, '2026-12-01 17:25', { as: 'lighthouse' })

// Thoughts under books (they open folded).
on('2026-03-29', 21, 30)
const passage = add(quiet, 'A room is a set of invitations. The window seat asks you to stay a while, and the hallway asks you to keep going.')
ops.push({ op: 'kind', id: passage, kind: 'quote' })
const q1 = add(quiet, 'Things to try in the catalogue')
add(q1, 'Let each page breathe: one image, one sentence')
add(q1, 'Print the captions smaller than feels safe')
add(q1, 'Leave the last spread empty on purpose')
on('2026-10-08', 19, 0)
const s1 = add(small, 'Notes, chapter by chapter')
add(s1, 'Ch. 1: every tool is a small system with a habit attached')
add(s1, 'Ch. 2: why the second version is always the dangerous one')
add(s1, 'Ch. 3: write the rule down, then see who breaks it')
add(small, 'Lend to @[noor] when I am done.')
on('2026-05-08', 22, 0)
add(paper, 'Lovely sentences, thin plot. I would still read her next one.')
on('2026-02-14', 21, 0)
add(salt, 'The map of the salt marsh on page 90 is worth the price alone.')

// The shelf's own search, for the books still waiting.
add(shelf, 'Books waiting', { at: '2026-10-09 08:05', as: 'waiting', query: searchFor('To read') })

// --- projects -------------------------------------------------------------------------------

const project = (title, stage, due, client, at, as) =>
  add(projects, title, { tags: ['project'], fields: { Stage: stage, Due: due, ...(client ? { Client: { ref: client } } : {}) }, at, as })

on('2026-09-02', 10, 0)
const catalogue = project('Quiet Rooms catalogue', 'Active', '2027-01-29', marta, '2026-09-02 10:00', 'catalogue')
add(catalogue, 'Draft the brief with @[marta]', { tags: ['task'], done: '2026-09-09', as: 'c1' })
add(catalogue, 'Choose the paper stock', { tags: ['task'], done: '2026-10-14', as: 'c2' })
add(catalogue, 'Send the revised layout to @[dev] for a proof', { tags: ['task'], as: 'c4' })
add(catalogue, 'Ask @[sunniva] about the cover typeface', { tags: ['task'], as: 'c5' })
const css = add(catalogue, 'figcaption { font-size: 9pt; line-height: 1.3; }')
ops.push({ op: 'kind', id: css, kind: 'code' })
const cnotes = add(catalogue, 'Decisions so far')
add(cnotes, 'One typeface for everything, two weights')
add(cnotes, 'Uncoated stock, warm white')
add(cnotes, 'Cover is type only, no photograph')

const survey = project('Shopfront lettering survey', 'Active', '2027-02-12', elio, '2026-08-17 15:30', 'survey')
add(survey, 'Photograph the east side of the market street', { tags: ['task'], done: '2026-08-30', as: 's1' })
add(survey, 'Interview @[elio] about hand-painted fascias', { tags: ['task'], as: 's2' })
add(survey, 'Sort the photographs by letterform', { tags: ['task'], as: 's3' })
add(survey, 'Write the two-page summary', { tags: ['task'], as: 's4' })

const website = project('Studio website refresh', 'Done', '2026-09-30', null, '2026-06-15 11:00', 'website')
add(website, 'Cut the portfolio down to six pieces', { tags: ['task'], done: '2026-07-02' })
add(website, 'Rewrite the about page', { tags: ['task'], done: '2026-07-20' })
add(website, 'Launch', { tags: ['task'], done: '2026-09-28' })

const zine = project('Autumn zine', 'Paused', '2027-03-05', noor, '2026-10-22 18:00', 'zine')
add(zine, 'Collect eight short pieces', { tags: ['task'], as: 'z1' })
add(zine, 'Price a risograph run', { tags: ['task'], as: 'z2' })
const zcosts = add(zine, 'Print costs')
add(zcosts, 'Risograph run, two colours', { tags: ['expense'], fields: { Price: '42', Qty: '3' }, at: '2026-11-04 10:00', as: 'e1' })
add(zcosts, 'Paper, 120 gsm, a ream', { tags: ['expense'], fields: { Price: '28', Qty: '2' }, at: '2026-11-04 10:10', as: 'e2' })
add(zcosts, 'Staples and a good guillotine blade', { tags: ['expense'], fields: { Price: '9', Qty: '1' }, at: '2026-11-04 10:20', as: 'e3' })

// Searches
add(projects, 'Open tasks', { at: '2026-10-20 08:00', as: 'opentasks', query: { filter: { kind: 'task', state: 'todo' } } })
add(projects, 'Projects with a date ahead', {
  at: '2026-10-20 08:05',
  as: 'ahead',
  query: {
    filter: {
      kind: 'all',
      children: [
        { kind: 'tag', op: 'has-any', tags: ['project'] },
        { kind: 'property', key: 'Due', op: 'gte', values: [{ type: 'date', raw: '', dateConstant: 'today' }] },
      ],
    },
  },
})

// --- ideas ----------------------------------------------------------------------------------

on('2026-04-18', 8, 30)
const news = add(ideas, 'A newsletter about small signage', { tags: ['idea'], at: '2026-04-18 08:30', as: 'news' })
const f = add(news, 'Format')
add(f, 'One street, one photograph, three hundred words')
add(f, 'Monthly, never more')
const w = add(news, 'Who it is for')
add(w, 'People who look up when they walk')
add(w, 'Sign painters, and the people who hire them')
add(news, 'First issue: the baker with the hand-cut letters')
const logg = add(ideas, 'A reading log that draws itself', { tags: ['idea'], at: '2026-05-22 23:10', as: 'readlog' })
add(logg, 'Every finished book adds a stripe, the colour from its cover')
add(logg, 'A year ends up looking like a scarf')
add(ideas, 'Ask @[elio] if he would teach a one-day lettering workshop', { tags: ['idea'], at: '2026-06-30 14:00', as: 'workshop' })
const quietidea = add(ideas, 'Rooms that sound different', { tags: ['idea'], at: '2026-08-11 16:20', as: 'rooms' })
add(quietidea, 'Record thirty seconds of each room I work in')
add(quietidea, 'Pair the sound with a photograph, no caption')
add(ideas, 'A one-page map of every bench I have sat on', { tags: ['idea'], at: '2026-09-18 12:45' })

// --- trips ----------------------------------------------------------------------------------

on('2026-06-12', 20, 0)
const dolo = add(trips, 'Walking in the Dolomites, September', { as: 'dolo', at: '2026-06-12 20:00' })
const budget = add(dolo, 'Budget (euros)', { as: 'budget' })
const cost = (label, value) => {
  const id = add(budget, `${label} =${value}`)
  ops.push({ op: 'formula', id, text: `${label} =${value}` })
  return id
}
cost('Train', 86)
cost('Huts', 240)
cost('Food', 130)
cost('Odds and ends', 35)
const tot = add(budget, 'Total =SUM(ABOVE)')
ops.push({ op: 'formula', id: tot, text: 'Total =SUM(ABOVE)' })
const plan = add(dolo, 'Before we go')
add(plan, 'Book the first two huts', { tags: ['task'], done: '2026-06-20' })
add(plan, 'Break in the boots', { tags: ['task'], done: '2026-08-15' })
add(plan, 'Download the offline maps', { tags: ['task'], done: '2026-08-30' })
add(dolo, 'Pack list: map, whistle, two pairs of socks, the small notebook', { note: 'Nothing that needs charging, apart from the phone.' })

// --- looking back ---------------------------------------------------------------------------

on('2026-12-18', 19, 0)
const lb = add(lookingBack, 'Four books I would hand to anyone')
add(lb, '@[quietbook]')
add(lb, '@[salt]')
add(lb, '@[henri]')
add(lb, 'And whatever @[noor] recommends next')
add(lookingBack, 'What I want less of next year: meetings with no end time')
add(lookingBack, 'What I want more of: long afternoons with one project')

// --- the Calendar ---------------------------------------------------------------------------

const day = (date, as) => {
  ops.push({ op: 'day', date, as })
  on(date, 8, 15)
  return `$${as}`
}

let d = day('2026-01-06', 'd0106')
add(d, 'Started this notebook. The rule for the year: one useful line a day, no more.')
add(d, 'Sort out a place for books, a place for projects, a place for odd thoughts', { done: true })

d = day('2026-02-14', 'd0214')
add(d, 'Finished @[salt]. Four stars. The ending is kind.')
add(d, 'Walk by the river, cold and bright')

d = day('2026-03-29', 'd0329')
add(d, 'Finished @[quietbook]. Five stars.')
add(d, 'Copied out the paragraph about the window seat', { note: 'The one that begins "A room is a set of invitations".' })

d = day('2026-04-18', 'd0418')
add(d, 'Idea at the bakery: @[news]')
add(d, 'Asked the baker if I could photograph the sign. She said yes, and gave me a bun.', { as: 'baker1' })

d = day('2026-06-12', 'd0612')
add(d, 'Started planning the walking trip: @[dolo]')
add(d, 'Hut booking opens in two weeks', { todo: true })

d = day('2026-07-19', 'd0719')
add(d, 'Finished @[henri]. A slow book for a slow day.')

d = day('2026-09-04', 'd0904')
add(d, 'Day one on the trail. Eleven kilometres, one wrong turn.', { as: 'trail1' })
add(d, 'Lunch at a hut with a view of three ridges', { as: 'trail2' })
add(d, 'Blisters: a small lesson in socks', { as: 'trail3' })

d = day('2026-09-06', 'd0906')
add(d, 'Rest day. Read, drew the ridge line, slept in the afternoon.', { as: 'rest1' })

d = day('2026-09-09', 'd0909')
add(d, 'Back at the desk. Brief for the catalogue agreed with @[marta].')

d = day('2026-10-14', 'd1014')
add(d, 'Chose the paper for the catalogue: uncoated, warm white.', { as: 'paper1' })
add(d, 'Rang @[dev] to ask about proofs. Two days, closed Mondays.')

d = day('2026-11-04', 'd1104')
add(d, 'Priced a small run of the zine. See the costs under @[zine].')

d = day('2026-12-03', 'd1203')
add(d, 'Notebook check: eleven books so far this year, nine of them good.')
add(d, 'Reading group at @[noor]\'s. We argued about endings for an hour.')

// A day with plenty on it.
d = day('2026-12-17', 'd1217')
on('2026-12-17', 7, 40)
const morning = add(d, 'Morning pages', { as: 'morning1' })
add(morning, 'Dark at half seven. Tea, then the window, then the page.')
add(morning, 'The catalogue is nearly there. I can feel it in the way I keep rearranging the same three images.')
add(morning, 'Note to self: stop adding, start removing.')
on('2026-12-17', 10, 0)
const call = add(d, 'Catalogue call with @[marta]', { note: 'Thirty minutes, and she had read everything.' })
add(call, 'She likes the uncoated stock and the quiet cover')
add(call, 'Wants the last spread empty, as I suggested')
add(call, 'Thinks the captions are too small. Test one at nine points before I argue.')
const toDo = add(call, 'Follow-ups')
clone('$c4', toDo)
add(toDo, 'Test captions at nine points', { tags: ['task'], as: 'cap9' })
add(toDo, 'Email @[sunniva] about the cover typeface', { tags: ['task'], done: '2026-12-17', as: 'mailsun' })
on('2026-12-17', 13, 30)
const lunch = add(d, 'Reading')
add(lunch, 'Chapter 6 of @[small]: the rule nobody wrote down is the one everybody follows.')
add(lunch, 'Added @[slowly] to the pile for the holidays.')
on('2026-12-17', 16, 20)
add(d, 'An idea on the walk home: @[readlog]')
const h = add(d, 'Hours on the catalogue this week')
for (const [label, v] of [['Monday', 3.5], ['Tuesday', 4], ['Wednesday', 2.5], ['Thursday', 5]]) {
  const id = add(h, `${label} =${v}`)
  ops.push({ op: 'formula', id, text: `${label} =${v}` })
}
const sum = add(h, 'Total =SUM(ABOVE)')
ops.push({ op: 'formula', id: sum, text: 'Total =SUM(ABOVE)' })
add(d, 'Bought oranges', { todo: true })

d = day('2026-12-18', 'd1218')
add(d, 'Quiet day. Laid out spreads 5 to 8 and left them alone overnight.')
add(d, 'Asked @[elio] if the lettering survey can move to February. He said yes.')

d = day('2026-12-19', 'd1219')
add(d, 'Saturday. Market, then the long walk, then a proper look at the proof.')
add(d, 'Pick up the proof from @[dev]', { todo: true })

// --- the Map ----------------------------------------------------------------------------------
// Places are points with a reach in metres; a place sits within the one above it. Notes made at a
// place (or naming it) count on its pin.

const place = (name, lat, lon, radius, as, within) => {
  ops.push({ op: 'place', name, lat, lon, radius, as, ...(within ? { within } : {}) })
  return `$${as}`
}
const madeAt = (where, ...ids) => ops.push({ op: 'made-at', ids, place: where })

const uk = place('United Kingdom', 54.0, -2.5, 500000, 'uk')
const bristol = place('Bristol', 51.4545, -2.5879, 10000, 'bristol', uk)
const home = place('Home', 51.4609, -2.5942, 50, 'home', bristol)
const studio = place('The studio', 51.4572, -2.5834, 50, 'studio', bristol)
const bakery = place('The corner bakery', 51.4681, -2.5853, 50, 'bakery', bristol)
const bath = place('Bath', 51.3811, -2.359, 10000, 'bath', uk)
const italy = place('Italy', 42.8, 12.5, 500000, 'italy')
const dolomites = place('The Dolomites', 46.43, 11.85, 30000, 'dolomites', italy)
const lavaredo = place('Tre Cime di Lavaredo', 46.6187, 12.3028, 1000, 'lavaredo', dolomites)
const ortisei = place('Ortisei', 46.5746, 11.6713, 1000, 'ortisei', dolomites)
const bolzano = place('Bolzano', 46.4983, 11.3548, 10000, 'bolzano', italy)

madeAt(home, '$morning1')
madeAt(studio, '$paper1')
madeAt(bakery, '$baker1')
madeAt(dolomites, '$trail1', '$rest1')
madeAt(ortisei, '$trail2')
madeAt(lavaredo, '$trail3')

on('2026-03-21', 15, 10)
d = day('2026-03-21', 'd0321')
const bk = add(d, 'A day out in @[bath]. Found a second-hand copy of @[maps]')
madeAt(bath, bk)
madeAt(bath, add(d, 'The light on the stone at four o clock is the colour I want for the cover.'))

on('2026-08-30', 18, 0)
d = day('2026-08-30', 'd0830')
const train = add(d, 'Night train booked to @[bolzano]. Seat 41, by the window.')
madeAt(home, train)
madeAt(home, add(d, 'Packed: boots, the small sketchbook, two pencils, one very good sandwich.'))

on('2026-09-03', 9, 30)
d = day('2026-09-03', 'd0903')
const arrive = add(d, 'Arrived in @[bolzano] at nine. Coffee, then the bus up the valley.')
madeAt(bolzano, arrive)
madeAt(bolzano, add(d, 'First view of the ridge from the bus. I stopped drawing and just looked.'))

writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'mock-workspace-ops.json'), JSON.stringify(ops, null, 1) + '\n')
console.log(`${ops.length} ops`)
