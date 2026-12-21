Draft of the first release's changelog entry, taken off the page on 2026-12-21 because no release carries it yet (0.1.78 was tagged on the Mac only). Fix its version and date when the release ships, refresh it from the commits since v0.1.77, then paste it back under the intro of `src/pages/changelog.md`.

## Aleph 0.1.78 · 19 December 2026

The first release for everyone. Aleph is an outliner for thinking, with notes that stay as plain files in a folder you own.

[Download Aleph](./download "primary")

### What's new

- **Write in an outline.** Every line is a block you can nest under another. Any block can turn into a page, a tag, a field, a saved search or a link, so one tool covers notes, lists and structured data.
- **Fold, zoom and split.** Click a bullet to fold a row, double-click it to open the row as its own page, and open anything in a new tab or a side pane to work on two things at once.
- **Show one block in several places.** A block can live under many parents and you edit it from any of them. Nothing needs copying, and nothing goes out of date.
- **Link with @.** Mention any block while you type, and every block shows where it is mentioned, cloned and linked from.
- **Tag anything.** Type # to give a block a tag. A tag has its own page with fields, a template, a colour and a parent tag, so blocks of one kind share their shape.
- **Fields that fit the data.** Choose text, numbers, dates, yes/no, fixed options or links to other blocks. Make a field required, give it a default, or let it fill itself from the row above.
- **Templates that follow.** Add template rows to a tag and every tagged block gets them. Change the template later and the copies you did not touch follow.
- **Tasks.** Turn any row into a to-do with a checkbox, see progress on the row above ("2/5"), and set tasks to repeat. A tag can make all its blocks tasks.
- **Formulas.** Type = in a row or a field to total, average, count and compare. Point at other rows to read them, put a live number inside a sentence with {= … }, and work with text as well as numbers.
- **Saved searches that stay live.** Build a search from tags, fields, links, words, meaning, dates and task state, and keep it as a block whose results update by themselves. It can also be a pinned list or the options of a field.
- **Search by words and by meaning.** Cmd+F finds blocks despite typos and accents. Search by meaning runs on your Mac, so nothing you write leaves it.
- **Related blocks.** Each page ends with blocks close in meaning that nothing links yet, which helps you find connections you did not make.
- **Connect….** Pick two blocks and Aleph shows up to five paths between them, each step explained. Keep a path on today's page and ask again later.
- **A calendar and a graph.** Every day, month and year is a page, scrolled in one continuous list. The graph shows how tagged and linked blocks connect, with a local view around one block.
- **History and Trash.** Browse every earlier version of a page and restore it, and bring back deleted blocks from the Trash.
- **Attachments.** Drop in images, audio, video and PDFs. Read PDFs inside Aleph and clip passages into quote blocks. Keep a web page as a page of your own.
- **Plain files you own.** Your notes are Org files in a folder. Open them in Emacs or any text editor, and Aleph reads your changes back. A folder synced by iCloud, Dropbox, OneDrive or Syncthing keeps several computers in step.
- **An iPhone companion.** Read your whole graph, search it, and capture into today's page. Aleph on the Mac files what you capture. For now it installs from Xcode.
- **Connect an AI app.** A switch in Settings lets an AI app read and write your workspace. It is off until you turn it on, and each change it makes can be undone.
- **Print and export.** Print a page, or export it as PDF, Markdown or Word.
- **Quick capture, a command palette and your own shortcuts.** Capture a thought from any app into today's page with a global shortcut, and rebind any key.

### What's better

- **Fast at size.** A workspace of 100,000 blocks opens in a fraction of a second, and a typical edit saves in under a tenth of a second. Aleph is built toward a million blocks.
- **Safe to leave.** Your files stay readable without Aleph. A change made in another editor is read back in and never overwritten.
- **Easy to undo.** Up to 500 steps of undo and redo per session, with typing grouped the way a Mac text field groups it.
- **Private by design.** There are no accounts and no servers. Searching by meaning happens on your Mac.
- **Always current.** The Mac app checks for updates by itself and installs them when you restart.

### What's fixed

- **Saving and loading.** A sweep of rare cases where a reopened workspace could differ from the one you left, among them a calendar month renamed in another editor and a copied page's values.
- **Formulas.** After an undo or a sync, formula values refresh only where they changed.

### Not here yet

- Publishing blocks, sharing a node and working together live. These come in later phases.
- Importing from other tools, and exporting a whole workspace in one go.
- A table view for search results.
- Editing on the iPhone.
- Windows and Linux installers exist but are unsigned and untested. The Mac app is the one to use today.
