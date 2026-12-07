# lib/

Purpose: The build-time library of the site: reading the exported pages, filling facts into text, routes, navigation, the outline data model, the graph layout and the drawing glyphs.
Exports: `cms`, `pagesOf`, `routeParam`, `FACTS`, `fillMacros`, `navFor`, `pageHref`, `wireDemos`, `uniqueId`.
Must not import: `packages/site/src/components`, `packages/site/src/pages`.
