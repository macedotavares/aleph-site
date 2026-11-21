// The page map (docs/plans/website.md, The page map), written ahead of the
// CMS: each page's title, route and description, and its sections' headings,
// each with one placeholder line. Part 5 replaces this file with
// `content/cms.json`; its shapes are a part of `cms-types.ts`'s `Page` and
// `Section` (Part 2), so the pages that read it keep working when it goes.
// Every line here is a draft, marked as one on the page.

import { SITE_NAME } from '../../site.config.ts'

/** An insert: something the site draws in code, named as the CMS names it. */
export interface StubInsert {
  kind: 'insert'
  name: string
  /** What it shows, for people who can't see it. */
  alt: string
}

export interface StubSection {
  title: string
  /** Its anchor on the page. */
  slug: string
  /** The line under its heading. */
  note: string
  blocks: StubInsert[]
}

export interface StubPage {
  title: string
  /** `/` for the first page, `/<slug>` for the others. */
  route: string
  /** The page's description: its meta description and the line under its title. */
  note: string
  sections: StubSection[]
  /** The home page's line under its display line. Where the CMS holds it is Part 5's to settle. */
  lead?: string
}

/** A title as a route or an anchor: lower case, accents and apostrophes dropped, anything else not a letter or digit a dash. */
function slug(title: string): string {
  return title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/['’]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
}

type Draft = { title: string; note: string; blocks?: StubInsert[] }

function page(title: string, note: string, sections: Draft[], route = `/${slug(title)}`): StubPage {
  return { title, route, note, sections: sections.map((s) => ({ ...s, slug: slug(s.title), blocks: s.blocks ?? [] })) }
}

export const PAGES: StubPage[] = [
  {
    ...page(
      SITE_NAME,
      'A tool for thought, kept in plain text',
      [
        {
          title: `What ${SITE_NAME} is`,
          note: 'An outliner where every line is a node you can open as a page, tag, and show in more than one place.',
          blocks: [
            {
              kind: 'insert',
              name: 'Outline window',
              alt: `The ${SITE_NAME} window: a sidebar, and a page called Reading list holding five nodes, one of them closed with more inside.`,
            },
          ],
        },
        { title: 'What it does, in short', note: 'Four of its ideas, each with its own section on What it does.' },
        { title: 'Where it stands', note: 'Phase 1 of 5. Testers join by invitation.' },
        { title: 'Try it', note: `How to try ${SITE_NAME} today, and what changes at the first public release.` },
      ],
      '/',
    ),
    lead: `${SITE_NAME} keeps your notes as an outline, in files on your computer that any text editor can open.`,
  },
  page('What it does', 'What you can do with it today, and what it leaves out.', [
    { title: 'Every line is a node', note: 'Each line you type is a node: it opens as a page, takes tags and holds other nodes.' },
    {
      title: `Your notes are files you can read without ${SITE_NAME}`,
      note: 'Your workspace is a folder of Org files. Emacs, or any text editor, opens them.',
    },
    { title: 'One node, many places', note: 'Show a node under several others, and an edit in one place shows in all of them.' },
    { title: 'Tags that bring their properties', note: 'A tag like #book gives every node it marks the properties it names: author, year, status.' },
    {
      title: 'Searches that keep themselves current, by words and by meaning',
      note: 'A search node lists every node that matches, and the list follows as you write.',
    },
    { title: 'The Graph, the Map and the Calendar', note: 'Three more ways to see the same nodes: by their links, by location and by day.' },
    { title: 'On your phone', note: 'The phone app reads your notes and adds what you capture to today.' },
    { title: 'What it doesn’t do', note: 'What isn’t built yet, with the phase it comes in, and what it leaves out for good, with the reason.' },
  ]),
  page('Borrowed ideas', `The ideas ${SITE_NAME} builds on, and where they come from.`, [
    { title: 'Vannevar Bush and the memex', note: 'A desk that keeps a person’s records and the trails between them, described in 1945.' },
    { title: 'Douglas Engelbart and the outline', note: 'Text kept as a tree you can fold, move and link, shown in 1968.' },
    { title: 'Ted Nelson and transclusion', note: 'One piece of text, shown in many documents and kept as one.' },
    { title: 'Tim Berners-Lee and the web of links', note: 'A link anyone can make to anything with an address.' },
    { title: 'The note-taking boom of the 2020s', note: 'The apps that brought outlines, backlinks and tags to many people.' },
  ]),
  page('Compared', `How ${SITE_NAME} sits beside five other tools, checked against their own pages.`, [
    {
      title: `How ${SITE_NAME} sits beside Obsidian, Logseq, Tana, Workflowy and Notion`,
      note: 'Where another tool does more, the table says so.',
    },
    { title: 'The table', note: 'The same questions for every tool, one row each, with the date they were checked.' },
    { title: 'How this table is kept fair', note: 'Each cell comes from the tool’s own site or documentation, read on the day it was written.' },
  ]),
  page('How it’s made', `How ${SITE_NAME} is made, by one person working with Claude.`, [
    { title: 'Decades of trying every note-taking app', note: 'I have moved my notes from app to app for years, and each move taught me something.' },
    { title: 'Ideas from many apps, and my own', note: 'What I took from other tools, and what I added.' },
    { title: 'Strong opinions', note: 'The rules the app keeps, and the reasons behind them.' },
    { title: 'Scratching my own itch', note: 'I build the tool I want to use every day.' },
    { title: 'Working with Claude', note: 'A plan first, then the decisions I answer, then the code with its tests.' },
    { title: 'What leaves your computer', note: 'Every connection the app can make, when it makes it, and what you decide first.' },
    { title: 'The care it takes', note: 'The commits, plans and tests behind it, as numbers.' },
    { title: 'Read the code', note: 'Where to read the code, its plans and its history.' },
  ]),
  page('Roadmap', 'Where it stands today, and the five phases ahead.', [
    { title: `Where ${SITE_NAME} is today`, note: 'Phase 1 of 5, with the phone’s companion begun.' },
    { title: 'Phase 1: on your own computer', note: 'One person’s notes, on one computer, kept in files.' },
    { title: 'Phase 2: a companion on your phone', note: 'Your notes to read on the go, and a place to capture new ones.' },
    { title: 'Phase 3: publishing, and the first public release', note: 'Nodes you choose to share, and downloads anyone can install.' },
    { title: 'Phase 4: working together', note: 'Notes shared with the people you choose, edited at the same time.' },
    { title: 'Phase 5: the Federation', note: 'Published notes that link across servers anyone can run.' },
  ]),
  page('Get involved', 'Ways to help: code, ports, testing and conversation.', [
    { title: 'Code', note: 'How to build it, run its tests and send a change.' },
    { title: 'Ports: Windows, Linux and Android', note: 'Windows and Linux builds exist and are untested. Android hasn’t started.' },
    { title: 'Testing, and how to report a bug', note: 'How to join the testers, and what a bug report needs.' },
    { title: 'Where to talk', note: 'Questions and ideas go to GitHub Discussions.' },
  ]),
  page(`Try ${SITE_NAME}`, 'How to try it today, and what changes at the first public release.', [
    { title: 'Today: build it from the code', note: 'The steps that build the Mac app from the code.' },
    { title: 'Testers, by invitation', note: 'Testers join by invitation until the first public release.' },
    { title: 'At the first public release', note: 'Downloads for the Mac, and TestFlight for the iPhone.' },
  ]),
]
