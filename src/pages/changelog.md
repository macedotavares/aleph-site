---
layout: ../layouts/Page.astro
title: Changelog
description: "What changed in each release of Aleph, starting with 0.1.77, the first version anyone can download."
menu: 5
---

# Changelog

_Every release is also on [GitHub](https://github.com/macedotavares/aleph/releases)._

## Aleph 0.1.77 · 18 December 2026

This is the first version of Aleph that anyone can download. It's an early release, and version 1.0 comes after it. Aleph is a free and open-source outliner that keeps your notes as plain files in a folder on your computer.

[Download Aleph](./download "primary")

### What's new

- **Write in an outline.** Every line is a node you can nest under another. Any node can turn into a page, a tag, a property, a search node or a link.
- **Fold, zoom and split.** Clicking a bullet folds its node, and double-clicking opens the node as a page of its own. Anything can also open in a new tab or a side pane, so two things stay on screen at once.
- **Show one node in several places.** A node can sit under several parents, and you can edit it from any of them. There's only ever one node, so an edit in one place is already in all the others.
- **Link with @.** Type @ and the start of a name to link to any node. Each node then lists every place that links to it or mentions it.
- **Tag anything.** Type # to give a node a tag. A tag has its own page with properties, a template, a colour and a parent tag, so every node with that tag gets the same properties and the same template.
- **Properties that fit the data.** A property can hold text, a number, a date, yes or no, one of a fixed set of options, or a link to another node. It can be required, have a default, or fill itself from the parent.
- **Templates.** A tag's template gives every node that has the tag the same nodes to start from. If you change the template later, the change also reaches the ones you haven't edited yourself.
- **Tasks.** Any node can become a task with a checkbox, and its parent shows how many of its tasks are done ("2/5"). Tasks can repeat, and a tag can make every node that has it a task.
- **Formulas.** Type = on an empty line or in a property to total, average, count or compare other nodes. A formula can also sit inside a sentence, between {= and }, and the sentence shows its result.
- **Search nodes that stay live.** A search can combine tags, properties, links, words, meaning, dates and whether a task is done. You keep it as a node, and its results update by themselves. A search node can also be pinned, or supply the choices a property offers.
- **Search by words and by meaning.** Cmd+F finds nodes despite typos and accents. Search by meaning runs on your Mac, so nothing you write leaves it.
- **Related nodes.** At the bottom of each page, Aleph lists nodes that are close to it in meaning and that nothing links to yet. It works them out on your Mac.
- **Trails.** Aleph can find up to five chains of links between any two nodes you choose, and it explains each step. A chain you keep is called a trail, and it stays on today's page so you can check it again later.
- **A calendar.** Every day, month and year has its own page, and all the days scroll as one list.
- **The Graph.** The Graph shows how tagged and linked nodes connect, and it can narrow to the nodes around a single node.
- **History and Trash.** Every earlier version of a page stays in History, and you can restore any of them. Deleted nodes wait in the Trash, where you can bring them back.
- **Attachments.** You can drop images, audio, video and PDFs into any page. PDFs open inside Aleph, and a passage you clip becomes a quote. You can also keep a copy of a web page as a page of your own.
- **Plain files you own.** Your notes are Org files in a folder. Emacs or any text editor can open them, and Aleph picks up the changes you make there without ever writing over them. If the folder is synced with iCloud, Dropbox, OneDrive or Syncthing, every computer that opens it sees the same notes.
- **An iPhone companion.** The phone app shows your whole workspace, searches it, and adds quick notes to today's page. Aleph on the Mac then saves those notes into your files. For now, you install it by building it with Xcode.
- **Connect an AI assistant.** A switch in Settings lets an AI assistant read and write your workspace. It's off until you turn it on, and each change it makes can be undone.
- **Print and export.** Print a page, or export it as PDF, Markdown or Word.
- **Quick capture, a command palette and your own shortcuts.** A global shortcut sends a thought from any app to today's page. Every action can be found by name in the command palette, and any key can be rebound.
- **A signed download.** Aleph is signed and has been checked by Apple (notarized), so macOS opens it without a warning.
- **Automatic updates.** The Mac app checks for new versions by itself, downloads them, and installs each one the next time you quit and reopen Aleph.
- **Speed.** I measure Aleph's speed on workspaces of 100,000 nodes and more. At that size, a typical edit saves in under a tenth of a second.
- **Undo.** Undo and redo go back up to 500 steps in a session, and typing is grouped the way a Mac text field groups it.
- **Private.** Aleph has no accounts, and I run no server that sees your notes.

### Not here yet

- You can't publish nodes, share them or edit together with someone yet. Those come in phases 3 and 4.
- There's no import from other tools yet, and no way to export a whole workspace at once.
- Search results can't be shown as a table yet.
- The iPhone app can't edit yet.
- Builds for Windows and Linux exist, and nobody has tested them yet. The Mac app is the one to use today.
