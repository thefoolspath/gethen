# Alpha 8 Grid Controls And Charts

Last reviewed: 2026-12-22.

Status: Accepted future milestone. Implementation has not started. Alpha 5 release gates remain open, and Alpha 6 Formula and Alpha 7 Pivot precede this milestone. No package is published; current package metadata remains `0.0.0-alpha.3` until the applicable release gates pass.

## Goal

Deliver `0.0.0-alpha.8` as the final planned client feature milestone before beta. Users can manage columns and analytical views, page client data when an application opts in, reorder source rows in a plain view, and create charts from selected grid ranges or pivot results. Applications can extend menus and persist row order and chart state.

## Source Of Truth And Dependencies

- Sequencing: [0006-client-first-1.0-server-2.0-roadmap.md](0006-client-first-1.0-server-2.0-roadmap.md) and [../../product/ROADMAP.md](../../product/ROADMAP.md).
- Current implementation and release gates: [../../project/PROJECT_STATE.md](../../project/PROJECT_STATE.md) and [0009-alpha-5-read-only-grid-table.md](0009-alpha-5-read-only-grid-table.md).
- Alpha 7 must provide a reusable pivot definition and field-builder state before Alpha 8's Columns Tool Panel exposes group, pivot, and aggregate controls. Do not create a second pivot state.
- Existing Core range-selection events, layout state, shaping contracts, and trusted cell-renderer lifecycle are starting points. They do not yet provide a public chart-data snapshot, row-order mutation contract, or per-column visibility/pinning layout state.
- Apply [../../quality/PERFORMANCE_BUDGET.md](../../quality/PERFORMANCE_BUDGET.md), [../../quality/BENCHMARK_PLAN.md](../../quality/BENCHMARK_PLAN.md), and the existing browser/accessibility gates. Review the license of any runtime chart dependency before adding it.

## Fixed Scope

### Columns And Menus

- Add a Columns Tool Panel for show/hide, ordering, and pinning, plus group, pivot, and aggregate controls backed by the Alpha 7 definition. The host can save and restore the resulting layout and analytical configuration.
- Add context and grid menus with built-in actions for the capabilities in this milestone. Expose a typed API for applications to add their own menu actions. Menu actions use the same underlying state as the panel and public API.
- Provide keyboard paths, visible focus, and appropriate ARIA behavior. Read-only mode must not expose a working mutation action.

### Pagination And Row Order

- Add client-side pagination as an opt-in presentation over the current query result. Continuous scrolling remains the default. Server paging remains in the 2.0 workstream.
- Enable row dragging only in the unfiltered, unsorted, ungrouped, unpivoted, unpaginated source-order view. Disable it in read-only mode. It must not silently change source order while a transformed view is shown.
- Emit a reorder event using stable row IDs. The application owns the updated source order and its persistence and restore path; no automatic network save is implied.

### Charts And Sparklines

- Provide Charts as an optional package that depends on public Core contracts. Grids that do not install Charts do not load its runtime or chart dependencies.
- Let users create charts from selected cells in a regular grid and from Alpha 7 pivot results. The first chart types are column, bar, line, area, and pie. The first in-cell sparkline types are line, area, and bar.
- Charts start linked to grid data. Data edits and relevant sort/filter/pivot changes update linked charts. Users can unlink a chart to keep its current data snapshot.
- Expose serializable chart state so the application can save and restore linked and unlinked charts. The application chooses storage; the Charts package owns chart rendering and cleanup.
- Define stable row/column identity, current-page selection, empty/mixed/non-numeric values, and pivot-result changes in the chart-data contract before implementing chart UI.

## Outside Alpha 8

- CSV and XLSX export, XLSX import, and the other deferred product areas are not added by this milestone.
- Server DataSource, server paging, server protocol, and C# integration remain in 2.0.
- Scatter, combo, histogram, and specialized chart types are not required for the Alpha 8 exit gate.

## Work And Acceptance

### A8-01 Scope, Contracts, And Dependency Evidence

- Align the roadmap and accepted scope with Alpha 8 after Alpha 7. Confirm the Alpha 7 field-builder definition that the Columns Tool Panel will reuse.
- Specify layout visibility/pinning, client pagination, row-reorder events, chart-data reads, and serializable chart state through supported public boundaries. Keep portable descriptors free of executable callbacks; menu actions and chart renderers remain client-only.
- Evaluate candidate chart runtimes for license, bundle size, packaging, and representative interaction/scroll cost before adopting one.

Done when contract examples and tests define the state owners and data flow, the dependency decision has recorded evidence, and no package version changes prematurely.

### A8-02 Columns Tool Panel And Menus

- Build the panel over host-persisted layout and Alpha 7 group/pivot/aggregate state. Add built-in context/grid actions and typed application action registration.
- Use the same operations from panel, menu, keyboard, and public API. Preserve frozen-column, hidden-column, and focus behavior.

Done when Core/Angular examples and browser tests show matching state, host restore, keyboard operation, focus/ARIA behavior, custom actions, and read-only boundaries.

### A8-03 Client Pagination And Row Dragging

- Add opt-in page size/current page controls after client query shaping, with correct counts and navigation when the result changes.
- Add row drag only for the allowed source-order view and emit stable-ID reorder intent for host persistence.

Done when tests cover empty and final pages, sort/filter changes, restoring page state, disabling drag under every prohibited view, and saving/restoring row order through the host. The default continuous-scroll path must remain compatible.

### A8-04 Optional Charts Package

- Add the Core public range/pivot data contract and the optional Charts package. Support the five agreed chart types, user creation from the grid, live linked updates, unlink-to-snapshot, and host save/restore.
- Define chart behavior for data edits, sort/filter changes, pivot-definition changes, empty selections, mixed data, and missing stable IDs.

Done when linked and unlinked charts behave as documented across query/data changes and restore cycles, with Core public-boundary and package-inspection checks passing.

### A8-05 Sparklines And Integrated Examples

- Add line, area, and bar sparklines through the trusted cell-renderer lifecycle. Integrate chart creation with the menu and document Core and Angular usage.

Done when virtualized cells release chart resources on scroll/unmount, fixed row geometry and themes remain correct, and combined browser examples exercise panel, menu, pagination, row drag, range chart, pivot chart, and sparklines.

### A8-06 Verification And Release Gate

- Run affected check/build, unit/contract/browser suites, public-boundary and package checks, dependency license review, and accessibility checks. Measure interaction latency, scroll behavior, long tasks, and retained memory with Charts/sparklines enabled and disabled against the accepted performance budget.
- Record evidence and limitations in the project documentation and release notes. Change package versions only after the Alpha 8 exit gate is satisfied; publishing remains a separate decision.

Done when every fixed-scope feature has implementation and verification evidence, no unrelated change is included, and the accepted release gates pass. Manual NVDA/Chrome remains mandatory before Beta/1.0 under the existing policy.
