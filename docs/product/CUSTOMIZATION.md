# Grid Customization

Last reviewed: 2026-11-02.

Status: Alpha 2 customization, Alpha 3 editing/layout, the Alpha 4 grid-shell/default-theme closure, and Alpha 5 A5-01 through A5-03 are implemented locally. Alpha 3 passed its manual keyboard-only Chrome walkthrough; the 2026-09-09 Emerald Light/Dark visual matrix and three representative local task walkthroughs also pass. External-participant usability research is not claimed. Manual NVDA/Chrome is deferred during alpha but mandatory before Beta/1.0.

## Core API

`GridColumnView` extends the protocol column definition with renderer-facing metadata:

- `width` sets the initial width for that rendered column in pixels.
- `hidden` omits a column from the rendered viewport without removing its value from row data.
- `align` controls cell text alignment.
- `className` accepts an application class string or array of class strings.
- `formatter` converts a cell value to text. It does not render HTML.

`GridStylingOptions` provides `getRowClass` and `getCellClass` callbacks. Callbacks run only for cells in the virtualized render window and receive stable row identity, visible indexes, column metadata, and the current value.

Column definitions also accept `headerClassName`, while `GridStylingOptions.getHeaderClass` supplies a typed per-header callback. Header classes belong to the host application under the same rules as body classes.

```ts
import { mountVirtualDomGrid } from "@thefoolspath/gethen-core";
import type { GridColumnView } from "@thefoolspath/gethen-core";

const columns: readonly GridColumnView[] = [
  { id: "id", title: "ID", dataType: "text", width: 80, hidden: true },
  {
    id: "amount",
    title: "Amount",
    dataType: "number",
    width: 140,
    align: "right",
    className: "tabular-nums",
    formatter: ({ value }) => typeof value === "number" ? value.toLocaleString() : ""
  }
];

mountVirtualDomGrid(host, {
  columns,
  rows,
  rowHeight: 34,
  columnWidth: 132,
  styling: {
    getCellClass: ({ column, value }) =>
      column.id === "amount" && typeof value === "number" && value < 0
        ? "text-red-600"
        : undefined
  }
});
```

`columnWidth` is the grid-wide fallback for columns without a declared `width`; otherwise the density default is used. A persisted `layoutState` takes precedence over declared widths so host-owned resize choices survive remounts. `rowHeight` remains grid-wide so every cell in a row shares one height and virtual scrolling retains fixed row geometry.

Class names belong to the host application, so utility classes and design-system classes can be used without a renderer plugin. Multiple whitespace-separated classes are normalized and duplicate class names are removed.

## Theme Overrides

`VirtualDomGridTheme` exposes color, typography, padding, grid-line, header, row-number, pinned-row, status, readonly, invalid, editor-focus, column-reordering feedback, and shell-dimension tokens. Column reordering adds semantic header-focus, drag-source, drag-ghost, and drop-indicator colors. The renderer maps supplied tokens to CSS custom properties on the grid root. Applications may also override these properties directly per grid container.

The dependency-free default is a modern-enterprise light theme using system fonts. `density` accepts `compact`, `comfortable`, or `spacious`; `comfortable` is the default. A grid mounted without `theme` retains this existing appearance.

Core also exports complete opt-in `gethenLightTheme` and `gethenDarkTheme` presets from the public package root. They implement the Emerald Light and Emerald Dark system documented in [CORPORATE_IDENTITY.md](CORPORATE_IDENTITY.md). Presets are readonly and may be extended with object spread:

Eight further public presets provide Glass, Paper Ledger, Midnight Aurora, and Precision Mono in Light and Dark variants. Their names follow `gethen<Style><Light|Dark>Theme`, for example `gethenGlassLightTheme` and `gethenPrecisionMonoDarkTheme`. The original Light and Dark presets remain available as Default Light and Default Dark in the Builder.

The optional `backdrop`, `cellBackground`, `surfaceBlur`, and `borderRadius` tokens control the frame backdrop, ordinary data-cell surface, backdrop blur, and frame radius. Ordinary cells use `background` when `cellBackground` is omitted. Glass presets link their cell surface to `background`, so changing Grid background updates visible cells while preserving the theme-owned gradient and CSS `backdrop-filter`. The grid stays readable when a browser does not support blur. Existing themes can omit these tokens.

```ts
import { gethenDarkTheme } from "@thefoolspath/gethen-core";

const theme: VirtualDomGridTheme = {
  ...gethenDarkTheme,
  activeCellBorder: "#ff5a5f"
};
```

Angular continues to accept the resolved object through `theme`; it does not add a mode input. Changing only the theme updates CSS variables on the mounted Grid instead of discarding selection, editing, history, or layout state.

## Grid Shell

Column headers, a row-number gutter, and the client status bar are visible by default and can be disabled independently. Header and body columns share layout order, widths, hidden-column normalization, horizontal scrolling, and frozen-column behavior.

`pinnedBottomRows` accepts host-provided rows. They are readonly, stay above the status bar, share column layout, and do not enter body row counts, shaping, editing, history, or paste. `createGridAggregatePinnedRow` converts Alpha 4 aggregate descriptors into a host-ready pinned row.

The status bar derives the loaded body count and selection size. `totalRowCount` and `filteredRowCount` may provide authoritative shaping or server counts; `null` represents an unknown total and is displayed without guessing.

## Range Selection

Users can extend a rectangular range from the active-cell anchor with `Shift` plus an arrow, `Home`, or `End`, or with `Shift` plus a pointer click. Navigation without `Shift` collapses the range to the new active cell.

The existing `onSelectionChange` callback continues to report the focused cell. `onSelectionRangeChange` reports the anchor, focus, and normalized start/end row and column indexes. Selected cells use `aria-selected="true"`, including virtualized cells that are recreated after scrolling.

The Angular adapter exposes the same state through `selectionRangeChange`.

## DTO Mapping

`createGridModel` converts application DTOs into renderer rows from explicit `GridModelColumn` metadata. Exactly one column must be marked `key`; its non-empty string or numeric value becomes stable row identity. A key column may be hidden from the rendered viewport while remaining available in row cells and source DTO lookup.

The mapper validates duplicate fields, duplicate row identities, nullability, declared text/number/boolean types, and finite numeric values. Each mapped `GridModelRow` retains its source DTO as `source`, so typed styling callbacks can use application fields without reverse lookup.

```ts
const model = createGridModel({
  columns: [
    { field: "id", dataType: "text", key: true, hidden: true },
    { field: "customerName", title: "Customer", dataType: "text" },
    { field: "amount", dataType: "number", align: "right" }
  ],
  rows: orders
});

mountVirtualDomGrid(host, {
  columns: model.columns,
  rows: model.rows,
  styling: {
    getRowClass: ({ row }) => row.source.amount < 0 ? "text-red-600" : undefined
  }
});
```

## Row Transactions

`createRowTransactionManager` provides one active edit or insert transaction at a time. Edits preserve an original row snapshot, remove fields from `changes` when reverted, reject stable-identity changes, and do not mutate the authoritative row until `save`. Cancel discards the draft.

Save returns the affected row only:

```ts
const transactions = createRowTransactionManager({
  rows: orders,
  getRowId: model.getRowId
});

transactions.beginEdit("order-1");
transactions.updateField("amount", 125);

const payload = transactions.save();
// { mode: "edit", rowId: "order-1", row, originalRow, changes: { amount: 125 } }
```

The manager is framework-neutral and synchronous. The host application owns API calls and can decide when to replace server-authoritative data after success or failure.

## Clipboard Paste

Clipboard handling is disabled unless `clipboard.enabled` is `true`. Direct paste reads only `text/plain`, starts at the active cell, parses tab/newline-delimited values, validates the complete payload, and commits all cells or none. Successful paste selects the affected rectangle and emits typed cell-change events plus one paste result.

Default parsing supports text, finite numbers, and `true`/`false` or `1`/`0` booleans. Blank values commit only when the destination column is nullable; `emptyCellValue` selects `null` or an empty string. `parsePasteCell` supports application formats such as dates, while `validatePasteCell` provides business validation and per-cell messages.

`pasteMode` accepts `direct`, `dialog`, or `direct-and-dialog`. In dialog modes, a host-owned preview can call `prepareGridPaste` with pasted text and render the returned changes or per-cell errors before applying data. A renderer-owned dialog UI is not yet included.

Pasted formulas, HTML, and other rich content are not executed. Formula-looking values in text columns remain inert strings.

## Angular Adapter

`GethenGridComponent` accepts `styling`, `theme`, layout, history, and registry inputs and passes normalized behavior to core. `GethenAngularRendererRegistry` supports Angular templates or components; `GethenAngularEditorRegistry` supports editor components implementing the typed lifecycle. Columns select registrations with `angularRenderer` and `angularEditor` keys. Core imports no Angular code.

The documentation site's [Theme Builder](/docs/theme-builder) exposes every current `VirtualDomGridTheme` value for all ten presets. It previews changes on an Angular Grid, saves a separate draft for each preset in browser storage, and exports one theme as connected Angular project files in a ZIP. The generated `theme-values.ts` holds only changed values and `theme.ts` spreads those values over the chosen Gethen preset. The example component and template show how to pass the resulting theme to `<gethen-grid>`.

Import accepts the generated ZIP or selected TypeScript theme files, including a folder of files with relative imports. It reads static string constants, object literals, spreads, and relative references in theme files, then asks for review before replacing a preset draft. Application components and templates are not parsed, and imported code is never executed. Functions, computed theme values, and external CSS resources are outside the importer; CSS variables supplied by the application need to be defined there. With a theme and no explicit `[rowHeight]`, Angular uses the theme's row geometry; an explicit `[rowHeight]` retains priority.

## Alpha 3 Editors And Trusted Extensions

Built-in editor definitions support `text`, `number`, `boolean`, `date`, `datetime`, `select`, and `json`. Nullable values commit as `null`; readonly columns cannot activate an editor. JSON is parsed only for validation and remains an inert string in Protocol v1 cell values.

`GridCellRenderer` exposes `mount`, `update`, and `destroy`. `GridCellEditor` exposes `mount`, `update`, `focus`, `getValue`, `validate`, `commit`, `cancel`, and `destroy`. Renderer/editor factories are trusted application code, while cell values and clipboard content remain untrusted data. The editor state machine reports activation, editing, validation, commit, failure, cancellation, scroll suspension, and unmount outcomes.

## History And Layout

`GridHistoryOptions` bounds history by entry count and retained bytes. Cell edits, all-or-nothing paste commits, and saved row transactions create local history entries. Undo emits inverse changes as new local events; it does not replay or reverse a prior network request. A new record clears the redo branch.

`GridLayoutState` contains the full ordered column-ID set, including hidden columns, per-column widths, and counts for frozen top rows and visible leading columns. The grid normalizes stale/missing columns, appends newly discovered IDs deterministically, uses a column's declared `width` when a persisted state does not contain it, provides resize/reorder/freeze/apply methods, and emits normalized layout events. The host owns persistence to local storage or a server.

`reorderGridColumn()` remains the pure full-order state helper. `VirtualDomGrid.reorderColumn()` and the Angular component method accept a visible target index; a hidden source column may be moved to a visible boundary so its future restored position can be persisted. Reorder no-ops do not emit `layoutChange`.

## Column Reordering

Column reordering is enabled by default through `columnReordering` and can be changed at runtime with `setColumnReordering()` or Angular `[columnReordering]` without remounting the grid. Set it to `false` to disable both pointer and keyboard interaction while retaining programmatic layout APIs.

Pointer input uses a 6-pixel drag threshold, before/after target halves, drag feedback, and horizontal edge auto-scroll. Mouse, touch, and pen share Pointer Events; vertical touch movement remains available for scrolling. `Escape`, pointer cancellation, release outside a valid target, and same-position drops cancel without a layout event. An active cell editor blocks reordering without discarding its draft.

Body and header navigation use one grid tab stop. When filtering UI is enabled, its buttons and value controls add normal tab stops. From the first body row, unmodified `ArrowUp` moves the active descendant to that column's header. Header `ArrowLeft`/`ArrowRight` and `Home`/`End` navigate headers, `ArrowDown` returns to the body, and `Alt+Shift+ArrowLeft`/`Alt+Shift+ArrowRight` move the focused column. Focus, selection endpoints, widths, classes, and layout state follow stable column IDs.

Pointer and keyboard interaction cannot cross the boundary between frozen and non-frozen columns. Programmatic reorder calls may cross it so hosts can deliberately reconfigure layout. Current interaction labels are built-in English text and A5-02 covers left-to-right layout; localization and RTL reordering remain deferred.

## Header Sorting And Query State

`sortingMode` uses the public `GridSortingMode` enum (`None = "none"`, `Single = "single"`, `Multiple = "multiple"`) in Core and Angular; the default is `None`. In `Single`, clicking a header or pressing Enter alternates ascending and descending. Clicking another column replaces the previous sort and starts ascending. In `Multiple`, an ordinary click or Enter on a new header appends a sort descriptor; clicking the same header again alternates its direction without changing its priority. For example, click A once and B twice for `A ASC, B DESC`. With one sorted column, its header shows only an arrow. With two or more, each sorted header shows an arrow and a 1-based priority number. The Worker sorts lexicographically by every descriptor: the second column resolves ties in the first. `aria-sort` represents the primary sort; each sorted header describes its direction or priority.

```ts
import { GridSortingMode, mountVirtualDomGrid } from "@thefoolspath/gethen-core";

mountVirtualDomGrid(host, { columns, rows, sortingMode: GridSortingMode.Multiple });
```

Angular re-exports `GridSortingMode` and accepts `[sortingMode]="GridSortingMode.Multiple"` when the host component exposes the enum to its template.

Core accepts an initial `queryState` and exposes `getQueryState()`, `setQueryState(state)`, `setSortingMode(mode)`, and `onQueryChange`. Angular accepts `[queryState]` and `[sortingMode]`, emits `(queryChange)`, and exposes `getQueryState()` and `setQueryState(state)`. A query state contains serializable `sort` and `filter` descriptor arrays. The selected TypeScript Worker applies both; the grid discards stale responses. Sorting retains both scroll offsets and the active cell's visual row and column index. `selectionChange` reports the row ID now at that position. A filter that reduces the row count may clamp the vertical scroll offset or active row index.

Switching to `none` clears interactive header sorting. Programmatic sort descriptors are rejected in `none`, and multiple descriptors are rejected in `single`. Query state is not saved in storage; a refreshed page starts from the developer's current mode and initial query state. Developers can also set filters directly:

```ts
await grid.setQueryState({
  sort: [
    { columnId: "c2", direction: "asc" },
    { columnId: "c5", direction: "desc" }
  ],
  filter: [{ columnId: "c0", operator: "greaterThan", value: 50 }]
});
```

## Alpha 5 filtering controls

Core accepts `filterPresentation: "none" | "header-menu" | "filter-row"` and exposes `setFilterPresentation(mode)`. Angular accepts `[filterPresentation]` and exposes the same setter. The default is `none`. Switching presentations keeps the mounted grid and its `GridQueryState`; neither presentation changes the descriptor format. A visible column header is required for either filtering UI.

The header menu has a separate button beside the column title. The filter row places an input and an options button beneath each visible header. Both use the same operator and value controls. Enter in the value field or the menu's Apply button submits the condition. Editing a draft does not start a Worker query. Clear removes conditions for that column. The controls expose one condition per column; `setQueryState()` can still supply multiple conditions for one column. Applying a UI condition replaces that column's conditions and retains all other columns' conditions. There is no built-in OR editor.

Text columns offer text, date, and datetime inputs. Number and boolean columns use their declared types. Text offers equality, contains, starts-with, and null checks. Number and date offer equality, ordering, and null checks. Boolean offers equality and null checks. Programmatic `in` filters remain available but have no dedicated UI editor. Date and datetime values remain strings in the serializable descriptor and use Alpha 4 date comparison semantics. The text case-sensitivity option affects `contains` and `startsWith`; Alpha 4 equality comparison remains unchanged.

`setQueryState()` rejects unknown column IDs, unsupported operators, mismatched scalar or array values, and invalid date or numeric input before sending work to the Worker. Filter results and failures arrive through the existing `onQueryChange` or Angular `(queryChange)` event. Keyboard focus can enter the filter row or menu controls; Escape closes the menu. The filter row adds one ARIA row before the body, including when frozen panes are active.

Open the Core examples with `/apps/core-demo/index.html?sorting=multiple&filter=header-menu` or `filter=filter-row`. The Angular demo accepts `/apps/angular-demo/index.html?sortingMode=multiple&filter=filter-row`; its Filter UI button cycles the presentations.

The documentation site has a deterministic [Read-only Grid Table example](/docs/read-only-grid-table) that combines column reordering, multiple sorting, and both filter presentations on the same Angular grid. Its **Move Status First** button demonstrates the public reorder method; pointer dragging and `Alt+Shift+ArrowLeft`/`Alt+Shift+ArrowRight` also work on headers. **Try Multi-sort** applies Region ascending and Total descending. Switching between **Header Menu** and **Filter Row** preserves the current query and mounted grid. The example starts in read-only mode, so Enter on a body cell does not open an editor.

In the Core demo, use **Open sorting demo** or open `/apps/core-demo/index.html?sorting=multiple`. The demo URL also accepts `sorting=single` or `sorting=none`; mode values are case-insensitive, so `sorting=Single` works too. The visible mode selector and **Try multi-sort** buttons apply Column 3 ascending plus Column 6 descending, with an optional filter. For manual sorting, click one header, then click another twice to make it descending. The same combined query can be submitted from DevTools with `window.dispatchEvent(new CustomEvent("gethen-demo-set-query-state", { detail: { sort: [{ columnId: "c2", direction: "asc" }, { columnId: "c5", direction: "desc" }], filter: [{ columnId: "c0", operator: "greaterThan", value: 50 }] } }))`. This groups false/true values first, then orders each group by Column 6. The Angular demo uses `/apps/angular-demo/index.html?sortingMode=multiple` and likewise accepts case-insensitive mode values; its `Sort mode` button cycles the three modes and the query status shows the active descriptors.

## Security And Deferred APIs

Formatters return text and are assigned through `textContent`; cell values and formatter output are not interpreted as HTML. Raw HTML formatters, renderer-owned row action controls, automatic network replay, and a renderer-owned paste dialog remain outside the implemented slices.
