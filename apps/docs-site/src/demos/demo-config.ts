import { GridSortingMode, createGridAggregatePinnedRow, shapeGridData } from "@thefoolspath/gethen-core";
import type {
  GridClipboardOptions,
  GridHistoryOptions,
  GridFilterPresentation,
  GridRow,
  GridStylingOptions,
  VirtualDomGridTheme
} from "@thefoolspath/gethen-core";
import type { GethenAngularGridColumn } from "@thefoolspath/gethen-angular";
import type { CellValue } from "@thefoolspath/gethen-protocol";

import type { DemoKind } from "../content/docs-data.js";

export interface DemoConfig {
  readonly columns: readonly GethenAngularGridColumn[];
  readonly rows: readonly GridRow[];
  readonly pinnedBottomRows: readonly GridRow[];
  readonly clipboard: GridClipboardOptions | undefined;
  readonly history: GridHistoryOptions | false;
  readonly readOnly: boolean;
  readonly sortingMode: GridSortingMode;
  readonly filterPresentation: GridFilterPresentation;
  readonly styling: GridStylingOptions | undefined;
  readonly theme: VirtualDomGridTheme;
  readonly frozenRowCount: number;
  readonly frozenColumnCount: number;
  readonly statusBar: { readonly totalRowCount: number };
}

export function createDemoConfig(kind: DemoKind): DemoConfig {
  const sourceRows = createRows(kind === "large" ? 20_000 : 1_000);
  const rows = kind === "shaping" ? shapeDemoRows(sourceRows) : sourceRows;
  const columns = createColumns(kind);
  const pinnedBottomRows = kind === "theme"
    ? [createGridAggregatePinnedRow({
        rows: sourceRows,
        aggregates: [{ id: "total", operation: "sum", columnId: "total" }],
        labelColumnId: "customer",
        label: "Portfolio total"
      })]
    : [];

  return {
    columns,
    rows,
    pinnedBottomRows,
    clipboard: kind === "clipboard" || kind === "readonly"
        ? { enabled: true, pasteMode: "direct-and-dialog", validateBeforeCommit: true, emptyCellValue: null }
        : undefined,
    history: { maxEntries: 100, maxRetainedBytes: 4 * 1024 * 1024 },
    readOnly: kind === "readonly" || kind === "grid-table",
    sortingMode: kind === "grid-table" ? GridSortingMode.Multiple : GridSortingMode.None,
    filterPresentation: kind === "grid-table" ? "header-menu" : "none",
    styling: kind === "formatting"
      ? {
          getRowClass: ({ rowIndex }) => rowIndex % 2 === 1 ? "docs-alt-row" : undefined,
          getCellClass: ({ column, value }) => column.id === "total" && typeof value === "number" && value > 20_000
            ? "docs-high-value"
            : undefined,
          getHeaderClass: ({ column }) => column.id === "total" ? "docs-total-header" : undefined
        }
      : undefined,
    theme: {},
    frozenRowCount: kind === "frozen" ? 2 : 0,
    frozenColumnCount: kind === "frozen" ? 2 : 0,
    statusBar: { totalRowCount: rows.length }
  };
}

export function shapeDemoRows(rows = createRows(1_000)): readonly GridRow[] {
  return shapeGridData({
    rows,
    filter: [{ columnId: "total", operator: "greaterThan", value: 500, comparisonType: "number" }],
    sort: [{ columnId: "total", direction: "desc", comparisonType: "number" }],
    group: [{ columnId: "region", comparisonType: "text" }],
    aggregate: [{ id: "total", operation: "sum", columnId: "total" }],
    expandedGroupIds: "all",
    viewport: { start: 0, count: 100 }
  }).rows;
}

function createColumns(kind: DemoKind): readonly GethenAngularGridColumn[] {
  return [
    { id: "order", title: "Order", dataType: "number", align: "right", readonly: true },
    {
      id: "customer",
      title: "Customer",
      dataType: "text",
      ...(kind === "custom-renderer"
        ? {
            renderer: () => ({
              mount(host: HTMLElement, context: { value: CellValue | undefined }) {
                const badge = document.createElement("span");
                badge.className = "customer-badge";
                badge.textContent = String(context.value ?? "");
                host.replaceChildren(badge);
              },
              update() {},
              destroy() {}
            })
          }
        : {})
    },
    { id: "region", title: "Region", dataType: "text" },
    {
      id: "status",
      title: "Status",
      dataType: "text",
      ...(kind === "custom-editor"
        ? {
            editor: {
              kind: "select" as const,
              options: [
                { value: "Ready", label: "Ready" },
                { value: "Review", label: "Review" },
                { value: "Blocked", label: "Blocked" }
              ]
            }
          }
        : {})
    },
    {
      id: "total",
      title: "Total",
      dataType: "number",
      align: "right",
      ...(kind === "formatting" ? { formatter: ({ value }) => formatCurrency(value) } : {})
    },
    { id: "approved", title: "Approved", dataType: "boolean" }
  ];
}

function createRows(count: number): readonly GridRow[] {
  const customers = ["Northwind", "Contoso", "Adventure Works", "Tailspin"] as const;
  const regions = ["APAC", "EMEA", "Americas"] as const;
  return Array.from({ length: count }, (_, index) => ({
    id: `order-${index + 1}`,
    cells: {
      order: index + 1,
      customer: customers[index % customers.length] ?? "Customer",
      region: regions[index % regions.length] ?? "APAC",
      status: index % 3 === 0 ? "Review" : "Ready",
      total: (index + 1) * 37.5,
      approved: index % 4 !== 0
    }
  }));
}

function formatCurrency(value: CellValue | undefined): string {
  return typeof value === "number"
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value)
    : "";
}
