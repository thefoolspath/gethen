# Gethen Documentation Site

This workspace application is the local Alpha documentation and interactive-demo workbench. The shell is a standalone Angular app and each live grid example renders through the built `@thefoolspath/gethen-angular` package, with Core and Protocol imported only through public package entry points.

Run `pnpm run docs`, then open `http://127.0.0.1:4173/docs/introduction`.

The site is intentionally local-only during Alpha. It does not include a deployment workflow, analytics, authentication, or a CMS.

Open `/docs/read-only-grid-table` for the Alpha 5 Angular example. It starts read-only and combines column reordering, multiple sorting, and header-menu or filter-row filtering over one retained query state.

## Source layout

- `src/main.ts` bootstraps the standalone Angular app; `src/theme-bootstrap.ts` applies the saved site colour mode before rendering.
- `src/app/` contains the docs shell component and its template. It reads the current URL and selects the registered route.
- `src/content/docs-data.ts` registers routes. The `theme-builder` slug becomes `/docs/theme-builder`.
- `src/demos/` contains demo data/configuration and the code snippets shown beside demos.
- `src/theme-builder/` contains the Builder UI, field definitions, static theme-file parser, ZIP handling, and feature styles.
- `styles.css` contains the global site styles.

The local server serves `index.html` for `/docs/*` paths. Angular then matches `window.location.pathname` against the routes in `src/content/docs-data.ts`.
