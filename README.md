# Aleph's website

The project page for [Aleph](https://github.com/macedotavares/aleph), built with Astro. This repository holds the site only. It was `packages/site` inside the Aleph repository until 2026-12-18, and its history came with it.

## Layout

The site reads Aleph's `@aleph/org` and `@aleph/shared` packages, and a few of the app's files (design tokens, glyphs, the e2e ink helper). Clone the two repositories side by side:

```
parent/
  aleph/        github.com/macedotavares/aleph, installed with `pnpm install`
  aleph-site/   this repository
```

## Commands

```
pnpm install --ignore-workspace
pnpm build          # static HTML into dist/
pnpm test           # unit tests
pnpm test:e2e       # Playwright
pnpm content        # re-export the words and pictures from the workspace's CMS node
```

## Known state

`test/glyphs.test.ts` and `test/tokens.test.ts` fail: the app's tokens and halo moved after the site copied them. The failures predate the move.

The words come from the author's private workspace, so this repository stays private.
