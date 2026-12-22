---
layout: ../layouts/Page.astro
title: Features
description: "What Aleph does, from the outline and its tags and properties to search, the graph, the map, formulas and the Emacs package."
menu: 2
contents: true
---

# Features

## Outliner
Everything you write in Aleph is a node, whether it's one line or a whole book, and nodes nest inside each other as deep as you need. Any node can open as a page of its own, so a line on today's page can grow into a whole project without being moved. The sections below cover the jobs a node can do, such as tagging other nodes, holding a formula or running a search.

![The Notebook as an outline: nested nodes, each of them a page of its own](screenshots/feature-outlines "shot")

## Tags and properties
Each tag you create can bring its own properties and any content template to the nodes that you tag with it.

![A book page with its Author, Status, Rating and Finished properties](screenshots/feature-tags-and-fields-page "shot")

## Search
Search nodes with live results from across your workspace; fuzzy global search; search by meaning.

![A search node with its live results](screenshots/feature-search-saved "shot")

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

![A trip budget whose formulas add up the nodes under it](screenshots/feature-formulas "shot")

## PDF clippings
Read and highlight PDFs inside Aleph. Your annotations are kept in the document, and turned into special clipping notes.

![A PDF open in Aleph, with the passage clipped as a note under it](screenshots/feature-pdf-clippings "shot")

## History
Aleph keeps every past version of your notes, and they can be restored individually.

![An earlier version of a node, with a button to restore it](screenshots/feature-history "shot")

## Customisation
Dark and light themes, full control over accent colour and chrome tint, page covers and emoji.

![A page with a cover, an emoji icon and a warm accent colour](screenshots/feature-customisation "shot")

## Pinned, recents, tabs and side pane
Making it easier to find your notes and keep them at hand.

![Pinned nodes, recents, three tabs and a side pane open at once](screenshots/feature-pinned-recents-tabs-sidepane "shot")

## Emacs
Your notes are Org files, so Emacs opens them without any help from Aleph. For people who use Emacs, I also made [a free package](https://github.com/macedotavares/aleph/tree/main/packages/emacs) that lays the workspace out the way Aleph does, with the sidebar, the calendar's days and your search nodes, and lets you follow links from note to note. It only reads the files and never changes them, and it doesn't need Aleph to be installed.

## Phone
The iPhone companion for quick captures and edits. (Coming *very* soon)

## Other features

**Writing and structure**
- **Clones.** The same node can sit under several parents, and editing it under any of them changes it everywhere.
- **Inverse relations.** When a property points to another node, that node can list everything that points to it, under a name you choose. A book whose Author property points to a person, for example, appears on that person's page under Books.
- **Bi-directional linking.** Every node shows where it's mentioned or cloned.
- **Alternative views.** A page can show its nodes as continuous text, and a list can lay its children out as tabs or cards.
- **Sort, filter and group** any outline or search.
- **Unlinked mentions and related nodes.** At the bottom of each page, Aleph lists the nodes that mention its name without a link, and the nodes closest to it in meaning that nothing links to yet.
- **Long outlines.** The path to the node you're in stays at the top as you scroll, and one command folds every branch except the one you're working in.
- **Code snippets** with syntax highlighting and a copy button.
- **Kept web pages.** Keep a copy of any web page in your workspace: a picture of it, the page itself in one file that opens offline, and a link to its copy on the Wayback Machine.

**Tags, properties and tasks**
- **Tasks.** Any node can become a task with a checkbox, and its parent shows how many of its tasks are done. Tasks can also repeat.
- **Tag inheritance.** A tag can extend another tag and inherit its properties and template.
- **Property options.** A property can be required, start with a default, copy its value from the parent, or be worked out by a formula. A date property can also record when a task was ticked.
- **Calendar tags.** Choose one tag for the calendar's years, one for its months and one for its days. Each new year, month or day then starts from its tag's template.
- **Dates in plain words.** Aleph understands dates such as "next Friday" and links each one to that day's page.

**Finding things**
- **Command palette and slash commands.** Find any action by its name in one box, or type / in a node to pick one.
- **Search by location.** When you turn on Locations in Settings, each new note records where you wrote it. A search for notes made in England then also finds the ones made in Bristol, because Aleph knows that Bristol is part of England.
- **Time travel.** See a page as it was on a past date.
- **Trash.** Deleted nodes wait in the Trash, and you can restore them from there.

**Files and attachments**
- **Attachments.** Drop in images, audio, video and PDFs. They're saved in your workspace folder, beside your notes.
- **Plain Org files.** Your notes live in a folder you own, and Emacs or any text editor can open them. When you change a file outside Aleph, Aleph picks up the change.
- **Sync between computers** through any synced folder: iCloud, Dropbox, OneDrive or Syncthing.
- **Print and export** a page as PDF, Markdown or Word.

**Around the app**
- **Quick capture.** A global shortcut adds a note to today's page from any app.
- **Custom shortcuts.** Rebind any key.
- **Text settings.** Adjust text size and page width.
- **Private.** Aleph has no accounts, and I run no server that sees your notes. It goes online to check for updates, and otherwise only when you ask it to, for example to show a link's preview, keep a copy of a web page or show the map in detail.
- **Links from other apps.** Every node has an aleph:// address, and opening it from any app takes you to that node in Aleph.
- **Connect an AI assistant.** A switch in Settings lets AI assistants read and write your workspace through MCP, and every change they make can be undone.
- **Automatic updates.** The Mac app downloads new versions by itself and installs each one the next time you quit and reopen Aleph.
