import type { DemoKind } from "../content/docs-data.js";

const angularBasicCode = `import { Component } from "@angular/core";
import { GethenGridComponent } from "@thefoolspath/gethen-angular";
import type { GridColumnView, GridRow } from "@thefoolspath/gethen-core";

@Component({
  standalone: true,
  imports: [GethenGridComponent],
  template: \`
    <gethen-grid
      [columns]="columns"
      [rows]="rows"
      [rowNumbers]="true"
      [statusBar]="{ totalRowCount: rows.length }"
    />
  \`
})
export class OrdersGridComponent {
  readonly columns: readonly GridColumnView[] = columns;
  readonly rows: readonly GridRow[] = rows;
}`;

const demoCode: Partial<Record<DemoKind, string>> = {
  selection: `<gethen-grid
  [columns]="columns"
  [rows]="rows"
  (selectionChange)="handleSelection($event)"
  (selectionRangeChange)="handleRange($event)"
/>`,
  editing: `<gethen-grid
  [columns]="columns"
  [rows]="rows"
  (cellChange)="save($event)"
  (editorStateChange)="observeEditor($event)"
/>`,
  clipboard: `<gethen-grid
  [columns]="columns"
  [rows]="rows"
  [clipboard]="{
    enabled: true,
    pasteMode: 'direct-and-dialog',
    validateBeforeCommit: true
  }"
  (pasteResult)="handlePaste($event)"
/>`,
  layout: `<gethen-grid #grid [columns]="columns" [rows]="rows"
  (layoutChange)="persist($event.state)" />

<button (click)="grid.resizeColumn('customer', 240)">Resize</button>
<button (click)="grid.reorderColumn('status', 0)">Reorder</button>`,
  frozen: `<gethen-grid
  [columns]="columns"
  [rows]="rows"
  [frozenRowCount]="2"
  [frozenColumnCount]="2"
/>`,
  history: `<gethen-grid #grid
  [columns]="columns"
  [rows]="rows"
  [history]="{ maxEntries: 100, maxRetainedBytes: 4194304 }"
  (historyChange)="observeHistory($event)"
/>

<button (click)="grid.undo()">Undo</button>
<button (click)="grid.redo()">Redo</button>`,
  theme: `import { gethenDarkTheme, gethenLightTheme } from "@thefoolspath/gethen-core";

readonly lightTheme = gethenLightTheme;
readonly darkTheme = gethenDarkTheme;
readonly brandedOverride = {
  ...gethenDarkTheme,
  activeCellBorder: "#ff5a5f"
};

// Object preset:
// <gethen-grid [theme]="darkTheme" [columns]="columns" [rows]="rows" />

// Direct host-scoped CSS variable override remains supported:
// .orders-grid { --gethen-active-cell-border: #ff5a5f; }`,
  formatting: `readonly columns: readonly GridColumnView[] = [{
  id: "total",
  title: "Total",
  dataType: "number",
  formatter: ({ value }) => formatCurrency(value)
}];

// Pass these public definitions through <gethen-grid [columns]="columns" />.`,
  "custom-renderer": `import type { GethenAngularRendererRegistry } from "@thefoolspath/gethen-angular";

readonly rendererRegistry: GethenAngularRendererRegistry = {
  customerBadge: { component: CustomerBadgeComponent }
};

// <gethen-grid [columns]="columns" [rendererRegistry]="rendererRegistry" />`,
  "custom-editor": `readonly columns: readonly GethenAngularGridColumn[] = [{
  id: "status",
  title: "Status",
  dataType: "text",
  editor: {
    kind: "select",
    options: [
      { value: "Ready", label: "Ready" },
      { value: "Review", label: "Review" }
    ]
  }
}];`,
  shaping: `import { shapeGridData } from "@thefoolspath/gethen-core";

readonly shaped = shapeGridData({
  rows,
  filter: [{ columnId: "total", operator: "greaterThan", value: 500 }],
  sort: [{ columnId: "total", direction: "desc" }],
  group: [{ columnId: "region" }],
  aggregate: [{ id: "total", operation: "sum", columnId: "total" }],
  expandedGroupIds: "all"
});

// <gethen-grid [columns]="columns" [rows]="shaped.rows" />`,
  readonly: `<gethen-grid
  [columns]="readonlyColumns"
  [rows]="rows"
  [readOnly]="true"
/>`,
  "grid-table": `import { GridSortingMode } from "@thefoolspath/gethen-angular";

<gethen-grid #grid
  [columns]="columns" [rows]="rows"
  [readOnly]="true"
  [columnReordering]="true"
  [sortingMode]="GridSortingMode.Multiple"
  [filterPresentation]="filterPresentation"
  (layoutChange)="saveLayout($event.state)"
  (queryChange)="observeQuery($event)"
/>

// Switch filterPresentation between "header-menu" and "filter-row".
// Both controls retain the same serializable query state.
// Drag a header, or focus it and press Alt+Shift+Left/Right to reorder.`
};

export function codeForDemo(kind: DemoKind): string {
  return demoCode[kind] ?? angularBasicCode;
}
