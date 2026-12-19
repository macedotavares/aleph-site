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

- `title` is the browser tab's title and the menu's label.
- `menu` puts the page in the menu, in that order. Leave it out and the page exists but stays off the menu.
- `layout` stays as written. Pages inside a folder need one more `../` for each folder level.
- `footer` puts the page in the footer links, in that order, for pages that need no place in the menu.
- `description` (optional) is the line search engines show.

Pictures go in `public/` and are written as `![what it shows](/photo.jpg)`.

The look is `public/style.css`: its first lines hold the colours, the fonts and the page width.

## Run

```
pnpm install
pnpm dev        # a live preview at http://localhost:4321
pnpm build      # the finished site, as plain files in dist/
```

Upload the contents of `dist/` to any web host.
