---
layout: ../layouts/Page.astro
title: Features
menu: 2
contents: true
---

# Features

## Outliner
Everything you write in Aleph is a block, and a block can be many things: a page, a tag, a field, a saved search, a link, a task, a formula, a quote, a code snippet, a trail between two nodes, or an attachment such as an image, a PDF, audio or video. Blocks nest inside other blocks without limit, and any of them can be opened as a page of its own.

![The Notebook as an outline: nested rows, each of them a page of its own](screenshots/feature-outlines "shot")

## Tags and properties
Each tag you create can bring its own properties and any content template to the nodes that you tag with it.

![A book page with its Author, Status, Rating and Finished properties](screenshots/feature-tags-and-fields-page "shot")

## Search
Search nodes with live results from across your workspace; fuzzy global search; search by meaning.

![A saved search with its live results](screenshots/feature-search-saved "shot")

## Graph
A visual representation of how your notes connect.

![The graph: notes, people, places and the links between them](screenshots/feature-graph "shot")

## Map
See where notes were taken, and what else is around.

![The Map zoomed in on Bristol and Bath, with the notes made there beside it](screenshots/feature-map-zoom "shot")

## Trails
Pick a starting node and a destination; Aleph shows you all the possible paths that connect them.

![Trails between a book and a project, with the nodes along each path](screenshots/feature-trails "shot")

## Formulas
Excel-style syntax that can be used anywhere on your workspace and computes values worked out from your notes.

![A trip budget that adds up its rows](screenshots/feature-formulas "shot")

## PDF clippings
Read and highlight PDFs inside Aleph. Your annotations are kept in the document, and turned into special clipping notes.

![A PDF open in Aleph, with the passage clipped as a note under it](screenshots/feature-pdf-clippings "shot")

## History
Aleph keeps every past version of your notes, and they can be restored individually.

![An earlier version of a row, with a button to restore it](screenshots/feature-history "shot")

## Customisation
Dark and light themes, full control over accent color and chrome tint, page covers and emoji 

![A page with a cover, an emoji icon and a warm accent colour](screenshots/feature-customisation "shot")

## Pinned, recents, tabs and side pane
Making it easier to find your notes and keep them at hand

![Pinned rows, recents, three tabs and a side pane open at once](screenshots/feature-pinned-recents-tabs-sidepane "shot")

## Emacs
Your notes are Org files, the format behind Emacs's org-mode, so you can read them without Aleph. I also made [a free Emacs package](https://github.com/macedotavares/aleph/tree/main/packages/emacs) that gives you the sidebar, the days, the Library, your saved searches and the links between notes. It opens your files read-only, and it works even if Aleph isn't installed.

## Phone
The iPhone companion for quick captures and edits. (Coming *very* soon)

## Other features

**Writing and structure**
- **Clones.** One block can live under many parents, and an edit from any of them shows in all.
- **Inverse relations.** When a property field points to a node, a named relation is listed under it.
- **Bi-directional linking.** Every block shows where it is mentioned or cloned.
- **Alternative view.** Read a page's rows as continuous text, or lay a list's children out as tabs or cards.
- **Sort, filter and group** any outline or search.
- **Unlinked mentions and Related blocks.** Each page ends with candidate blocks that nothing links yet.
- **Sticky breadcrumbs, and Collapse all but this branch** for long outlines.
- **Code blocks** with syntax highlighting and a copy button.
- **Future-proof web links.** Keep a durable record of any webpage (image + self-contained html + Wayback Machine).

**Tags, fields and tasks**
- **Tasks.** Turn any row into a to-do, see progress on the parent, and set tasks to repeat.
- **Tag inheritance.** A tag can extend another and inherit its fields and template.
- **Field details.** Required fields, defaults, fields that fill from the row above, and fields set by a formula or by the moment a task is done.
- **Calendar tags.** Pick a tag for every year, month and day, and each one carries its own template.
- **Natural-language dates**, linked to the day's page.

**Finding things**
- **Command palette and slash commands.** Every action by name from one box.
- **Search by place.** Notes record where they were made, and "made at Bristol" finds what was made in Bath too.
- **Time travel.** See a page as it was on a past date.
- **Trash** with restore, and an aleph:// link that opens a block from any other app.

**Files and attachments**
- **Attachments.** Drop in images, audio, video and PDFs. Assets are saved locally inside the workspace folder.
- **Plain Org files.** Your notes live in a folder you own, readable in Emacs or any text editor. Aleph reads your edits back.
- **Sync between computers** through any synced folder: iCloud, Dropbox, OneDrive or Syncthing.
- **Print and export** a page as PDF, Markdown or Word.

**Around the app**
- **Quick capture.** A global shortcut adds a row to today's page from any app.
- **Custom shortcuts.** Rebind any key.
- **Text settings.** Adjust text size and page width.
- **Private by design.** No accounts and no servers.
- **Connect an AI app via MCP.** A switch in Settings lets AI assistants read and write your workspace. Every change they make can be undone.
- **Automatic updates.** The Mac app installs new versions when you restart.
