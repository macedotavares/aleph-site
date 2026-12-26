# Aleph's site

A static site written in Markdown and built with [Astro](https://astro.build). It has no connection to the app's code.

## Write

Every page is a Markdown file in `src/pages/`. The file's name is its address (`notes.md` is `/notes`, `src/pages/guide/start.md` is `/guide/start`).

A page starts with a few lines between `---` marks:

```
---
layout: ../layouts/Page.astro
title: Notes
menu: 3
---
```

- `title` is the menu's and the footer's label.
- `searchTitle` is the browser tab's title, which search engines show too. Keep it under 65 characters, and name Aleph in it. Without it the tab says the title and Aleph.
- `menu` puts the page in the menu, in that order. Leave it out and the page exists but stays off the menu.
- `layout` stays as written. Pages inside a folder need one more `../` for each folder level.
- `footer` puts the page in the footer, in that order: numbers under 10 go in the column called Aleph, 10 and over in the one called The project. The GitHub link, and Download as a button, are in the menu on every page.
- `description` is the line search engines and shared links show, and what `llms.txt` says about the page. `pnpm check` asks for one of 50 characters or more.
- `contents: true` (optional) lists the page's sections beside it, for a long page: see The table of contents.

Pictures go in `public/` and are written as `![what it shows](/photo.jpg)`.

The look is `public/style.css`: its first lines hold the colours, the fonts and the page width.

## Run

```
pnpm install
pnpm dev        # a live preview at http://localhost:4321/
pnpm build      # the finished site, as plain files in dist/
pnpm check      # builds, then opens every page in a browser at phone to desktop widths, light and dark
```

Upload the contents of `dist/` to any web host.

## The layout check

`pnpm check` fails when the layout breaks: sideways scrolling, a menu link wrapped onto two lines or running off the screen, an image or table wider than the screen, two links overlapping, a scrollbar shifting the layout between a short page and a long one, or the logo and text out of line. It runs on every page, so a new page is covered with no setup. Run it before you publish.

## Visit counts

The site can count visits with [GoatCounter](https://www.goatcounter.com): no cookies, no personal data, no banner to accept. Create a free account, choose a site code, and write it in `site.config.mjs`. Until then the site counts nothing. `pnpm dev` never counts, only the built site does. Mention it on the Privacy page, which is in `unpublished/` for now: publish it again before turning counting on.

## Look

The typefaces are Aleph's own: Geist for text, Geist Mono for code and Source Serif 4 for headings, all served from the site itself. `src/fonts.css` declares them so that text waits for its own font and never shows in another one first, and `pnpm check` holds the fonts back to prove it. The logo is `public/logo.svg`.

## Screenshots and the theme

- The pictures of the app are in `public/screenshots/`, two for each: `graph-light.png` and `graph-dark.png`. They come from the mock workspace (`mock-workspace/`, invented notes) through `scripts/mock-workspace-shots.mjs`, and `public/screenshots/` holds copies scaled to 1600 px wide. A picture can be any height: the page reads each one's size from its file. Run the script without `VISIBLE=1` and the app stays hidden; its sidebar then takes the colour Aleph paints in place of the macOS material, and the window's three buttons and rounded corners are drawn in, with the sizes and colours read from a capture of the real window.
- In a page, write the name without the ending and give the link the title `shot`: `![What it shows](screenshots/graph "shot")`. The picture for the visitor's theme is drawn.
- One theme button shows the theme in use, in the accent colour: a screen (Auto), a sun (Light) or a moon (Dark). Each click steps to the next, in that order. Auto follows the visitor's screen. Light and Dark are kept in that browser only (no cookie, nothing sent anywhere), and the screenshots follow the choice. The button sits in the top bar, after the menu's last link. Below 704 px (44rem), where the name, the menu and the button no longer fit on one line, it stays on the name's line at the right and the menu takes the rows below, so it's never alone on a row. `pnpm check` steps through all three themes on both kinds of screen, in both places, and fails if the button lands on a row of its own or its icon sits more than 0.75 px off the capitals beside it.

## Close-ups and the recording

- A picture titled `crop` is a close-up, edge to edge with round corners, and a click opens it large: `![What it shows](screenshots/crop-search "crop")`. The close-ups are cut from the full captures by `pnpm crops` (`scripts/crop-shots.mjs`, which holds each one's region). Run it again after new captures.
- A picture titled `clip` is a silent recording: `![What it shows](clips/clone "clip")` plays `public/clips/clone-light.mp4` or `clone-dark.mp4`, with the PNG of the same name as its still. It plays while it's on screen and has a pause button. A visitor who asked for less motion sees the still. `scripts/mock-workspace-shots.mjs` records them from the hidden app, one theme a run: `clone-light` and `clone-dark` for the home page, `search-light` and `search-dark` for Features (needs `ffmpeg`).
- `<div class="points">` sets a close-up beside its heading and text, as it does for the illustrations. `<div class="pair">` sets two side by side, and `<div class="closing">` is the band with the Download button at the end of a page.

## Search engines and agents

These are made from the pages at every build, so there's nothing to keep in step:

- each page's title, description, address and picture for shared links, and its structured data (the app and its newest version from the changelog on the home page and Download, the questions on the FAQ);
- each page as plain Markdown, at its address with `.md` after it (`/features.md`);
- `llms.txt`, a guide to the site for language models, and `llms-full.txt`, the whole site as one text;
- `sitemap.xml` and `robots.txt`.

Crawlers read `robots.txt` only at the root of a domain, and look for `llms.txt` there first, which is where the site is. Changing `SITE` and `BASE` in `site.config.mjs` moves every address in these files. `pnpm social` draws the picture for shared links (`public/social.png`): run it when the headline changes. `pnpm check` fails when any of this is missing.

## Illustrations

The drawings beside the home page's points are in `src/illustrations/`, one SVG each. Inside `<div class="points">`, write each point as its picture, then a `###` heading, then its text: the page sets each point as one row, the picture beside the words and the sides swapping from one point to the next. A point without a picture starts at its heading. A page shows one with `![What it shows](illustrations/blocks "art")`, and the drawing goes into the page itself, so its text is set in the site's fonts and its colours change with the theme.

They are made by `pnpm illustrations` (`scripts/illustrations.mjs`) from the app's own parts: rows, bullets, tag chips, clone diamonds and the graph. Their colours are the `--ill-*` values at the top of `public/style.css`, which are the app icon's teal, blue and violet disc and its coral to orchid pill. To change a drawing, change the script and run it again: don't edit the SVG files by hand.

## Publish

The site is served at `https://alephweb.org`, from the `gh-pages` branch of the `aleph` repository. The domain is `SITE` in `site.config.mjs`, and the build writes it into the `CNAME` file that GitHub reads. The domain's DNS records are at Porkbun. The old address, `macedotavares.github.io/aleph/`, forwards to the new one. `pnpm publish-site` checks the site, then replaces that branch with the built site. Links you write in Markdown start with `/` (`[Download](/download)`).

## Links and buttons

- Link to a page of the site however is easiest: `[Roadmap](./roadmap)`, `[Roadmap](roadmap.md)` or `[Roadmap](/roadmap)`. The site's address is added for you.
- A link to another site (`https://…`) opens in a new tab.
- A link titled `primary` or `secondary` is drawn as a button: `[Download](./download "primary") [See how it works](./how-it-works "secondary")`. Buttons placed side by side on one line sit in a row.

## Accordions

A part of a page can fold into questions you open one by one, as the FAQ does. Write `<!-- accordion -->` on a line of its own before the first heading of that part:

```
<!-- accordion -->

## Is it free?
Yes.

## Does it work offline?
Yes.

<!-- /accordion -->
```

- Each heading at the level of the first one becomes a line you click; what sits under it, up to the next one, is its answer.
- The accordion ends at `<!-- /accordion -->`, at a heading of a higher level (a `#` under `##` questions), or at the end of the page. Leave the closing line out when the accordion runs to the end.
- The markers are comments, so GitHub and any other Markdown reader show the page as plain headings.
- A link to a question (`/faq#is-it-free`) opens its answer. `pnpm check` tests every accordion: answers start closed, a click or Enter opens one, a link opens the one it names.

## The table of contents

A long page can list its sections, so a reader can see what's on it and jump to any part. Write `contents: true` among the lines between the `---` marks at the top of the page. The list holds the page's `##` headings, with any `###` under them indented.

On a screen at least 88rem (1408 px) wide, the list sits in the margin to the right of the page and stays in view as you scroll, just under the top bar, or at the top while the bar is away. On a narrower screen there's no room beside the page, so the top bar gets a second row under the name and the menu, which stay where they are on every page. That row holds a button called Contents, which opens the same list in a panel under the bar. In both places the section you're reading is marked with a line in the accent colour. A section chosen further down lands near the top of the screen, because the bar slides away as the page moves down. One chosen higher up lands just under the bar, which comes back.

`pnpm check` tests every page that asks for a table of contents. On a wide screen it checks that the list stays clear of the text and the pictures, stays in view after a scroll, and marks the section you click. On a narrow one it checks that the panel opens, fits the screen, and closes with Escape or a choice, and that a chosen heading is never left under the bar, going down or back up. It also measures from the pixels that the mark, the row's two icons and the word Contents share one centre line, within 0.75 px. A page without the setting gets neither the list nor the row.

## The top bar

The bar stays at the top of the screen. It slides away when you scroll down and returns at the first scroll up, at the top of the page, or when the keyboard moves focus into it. `pnpm check` tests this on every page. With scripts off the bar stays in place.

## The changelog

Claude writes the entry at every Aleph release (the author's standing instruction, 2026-12-19). Newest entry on top of `src/pages/changelog.md`.

- Heading: `## Aleph <version> · <day month year>`, then one sentence saying what the release is about.
- Sections, in this order, each left out when empty: **What's new** (features, each a bold phrase saying what you can do, then one sentence), **What's better** (things that got faster, clearer or easier, in the same words), **What's fixed** (a short bundle grouped by area, no causes, no file names), **Not here yet** (only when something people would expect is missing).
- No stage codes, backlog numbers or code terms. Say what a person can do now.
- Source: the commits and closed backlog items since the previous tag.

## Every page is linked

`pnpm check` fails when a page exists that no other page links to. Put a page in the menu (`menu: <number>`), in the footer (`footer: <number>`), or link to it from another page.

## The roadmap

Claude keeps `src/pages/roadmap.md` current (the author's standing instruction, 2026-12-19), at every release and whenever the plan moves: a phase starts, finishes or is reordered. The source is the app repository's roadmap and backlog.

- Three horizons: Now, Next and Later. No dates.
- Each item says what a person will be able to do. No stage codes, backlog numbers or code terms.
- Move an item to the changelog's next entry when it ships, and take it off the roadmap.

## The Download page

Claude keeps these parts of `src/pages/download.md` current at every release (the author's standing instruction, 2026-12-19): the file names of the installers (the release's assets), the system requirements, the size of the Mac download, the state of the Windows, Linux and iPhone builds, and the build steps (copied from the app repository's README). The rest of the page is the author's.

## Unpublished pages

A page taken off the site lives in `unpublished/`, outside `src/pages/`, so it has no address and no menu entry. Move it back into `src/pages/` to publish it again.

## Push by itself

A background job on the Mac runs `scripts/autopush.sh` every 2 minutes. When `src/pages` has changes and none was saved in the last 5 minutes, it builds and checks the site, commits those pages and pushes; the push deploys the site. A page that fails the check stays unpushed and a notification tells you the build broke and points to the log. Its log is `~/Library/Logs/aleph-site-autopush.log`. Only `src/pages` is watched: styles and scripts are committed by hand. The job is `~/Library/LaunchAgents/com.aleph.site-autopush.plist`; stop it with `launchctl bootout gui/$(id -u)/com.aleph.site-autopush`.
