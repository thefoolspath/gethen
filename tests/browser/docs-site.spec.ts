import { expect, test } from "@playwright/test";

import { routes } from "../../apps/docs-site/src/content/docs-data.js";

test("Theme Builder saves preset drafts and imports theme files after review", async ({ page }) => {
  await page.goto("/docs/theme-builder");
  await expect(page.getByRole("grid")).toBeVisible();

  await page.getByRole("button", { name: "Layout", exact: true }).click();
  await page.getByLabel("Row height", { exact: true }).fill("44px");
  await page.getByRole("button", { name: "Export theme" }).click();
  await expect(page.locator("#theme-export")).toBeInViewport({ ratio: 0.1 });
  await expect(page.locator("#theme-export")).toBeFocused();
  await expect(page.locator(".theme-builder-export code")).toContainText("gethenLightTheme");
  await page.getByRole("button", { name: "theme-values.ts" }).click();
  await expect(page.locator(".theme-builder-export code")).toContainText('rowHeight: "44px"');
  await page.reload();
  await page.getByRole("button", { name: "Layout", exact: true }).click();
  await expect(page.getByLabel("Row height", { exact: true })).toHaveValue("44px");

  await page.getByRole("button", { name: "Default Dark", exact: true }).click();
  await expect(page.getByLabel("Row height", { exact: true })).not.toHaveValue("44px");
  await page.locator('input[aria-label="Import theme files"]').setInputFiles([
    { name: "palette.ts", mimeType: "text/typescript", buffer: Buffer.from("export const colour = '#234b3a';") },
    { name: "theme.ts", mimeType: "text/typescript", buffer: Buffer.from("import { gethenDarkTheme } from '@thefoolspath/gethen-core'; import { colour } from './palette.js'; export const customTheme = { ...gethenDarkTheme, headerBackground: colour };") }
  ]);
  await expect(page.getByRole("heading", { name: "Apply dark theme?" })).toBeVisible();
  await page.getByRole("button", { name: "Apply imported theme" }).click();
  await page.getByRole("button", { name: "Export theme" }).click();
  await page.getByRole("button", { name: "theme-values.ts" }).click();
  await expect(page.locator(".theme-builder-export code")).toContainText('headerBackground: "#234b3a"');
  await page.getByRole("button", { name: "Default Light", exact: true }).click();
  await page.getByRole("button", { name: "Layout", exact: true }).click();
  await expect(page.getByLabel("Row height", { exact: true })).toHaveValue("44px");
});

test("Glass presets style visible cells and retain separate drafts", async ({ page }) => {
  await page.goto("/docs/theme-builder");
  await page.getByRole("button", { name: "Glass Light", exact: true }).click();
  const cell = page.locator("[data-row-index][data-column-index]").nth(2);
  await expect(cell).toBeVisible();
  expect(await page.locator("[role=grid] > div").nth(1).evaluate((node) => getComputedStyle(node).backdropFilter)).toContain("blur(14px)");
  expect(await cell.evaluate((node) => getComputedStyle(node).backgroundColor)).toContain("0.54");
  await page.getByRole("button", { name: "Layout", exact: true }).click();
  await page.getByLabel("Row height", { exact: true }).fill("45px");
  await page.getByRole("button", { name: "Glass Dark", exact: true }).click();
  await expect(page.getByLabel("Row height", { exact: true })).not.toHaveValue("45px");
  await page.getByRole("button", { name: "Glass Light", exact: true }).click();
  await expect(page.getByLabel("Row height", { exact: true })).toHaveValue("45px");
  await page.getByRole("button", { name: "Export theme" }).click();
  await expect(page.locator(".theme-builder-export code")).toContainText("gethenGlassLightTheme");
});

test("Grid background updates visible cells immediately for solid and glass presets", async ({ page }) => {
  await page.goto("/docs/theme-builder");
  const cell = page.locator("[data-row-index][data-column-index]").nth(2);
  for (const [preset, initialBackground] of [
    ["Midnight Aurora Light", "#f8fcff"],
    ["Glass Light", "rgba(255, 255, 255, 0.54)"]
  ]) {
    await page.getByRole("button", { name: preset, exact: true }).click();
    const background = page.getByLabel("Grid background", { exact: true });
    await expect(background).toHaveValue(initialBackground);
    await background.fill("#f4ffcc");
    await expect(background).toHaveValue("#f4ffcc");
    await expect.poll(() => cell.evaluate((node) => getComputedStyle(node).backgroundColor))
      .toBe("rgb(244, 255, 204)");
  }
  await page.getByRole("button", { name: "Export theme" }).click();
  await expect(page.locator(".theme-builder-export code")).toContainText("gethenGlassLightTheme");
  await page.getByRole("button", { name: "theme-values.ts" }).click();
  await expect(page.locator(".theme-builder-export code")).toContainText('background: "#f4ffcc"');
  await expect(page.locator(".theme-builder-export code")).not.toContainText("cellBackground:");
});

test.describe.configure({ mode: "serial" });

test("documentation registered routes load through the Angular shell", async ({ page }) => {
  test.setTimeout(180_000);

  const pageErrors: string[] = [];
  const failedResponses: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) failedResponses.push(`${response.status()} ${response.url()}`);
  });

  for (const route of routes) {
    pageErrors.length = 0;
    failedResponses.length = 0;

    await page.goto(route.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(route.title, { timeout: 15_000 });
    await expect(page.locator(`a[href="${route.path}"][aria-current="page"]`)).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Known limitations", exact: true })).toBeVisible();
    expect(pageErrors, route.path).toEqual([]);
    expect(failedResponses, route.path).toEqual([]);
  }
});

test("documentation clean-path navigation preserves history and focus", async ({ page }) => {
  await page.goto("/docs/introduction");
  await page.getByRole("link", { name: "Build an Angular grid" }).click();

  await expect(page).toHaveURL(/\/docs\/basic-grid$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Basic Grid");
  await expect(page.locator("#main-content")).toBeFocused();

  await page.goBack();
  await expect(page).toHaveURL(/\/docs\/introduction$/u);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Introduction");
});

test("documentation not-found route keeps the site shell", async ({ page }) => {
  await page.goto("/docs/not-a-real-page");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Documentation", exact: true })).toBeVisible();
});

test("basic grid mounts from the built Angular adapter and resets deterministically", async ({ page }) => {
  await page.goto("/docs/basic-grid");
  await expect(page.locator("gethen-docs-app")).toBeVisible();
  await expect(page.locator("gethen-grid")).toBeVisible();
  const grid = page.getByRole("grid");
  await expect(grid).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Order", exact: true })).toBeVisible();

  await grid.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#event-log li").first()).toContainText("Selected order-1 / customer");

  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.locator("#event-log li").first()).toContainText("Mounted 1,000 rows");
});

test("virtualization example remains populated after deep two-axis scrolling", async ({ page }) => {
  await page.goto("/docs/virtualization");
  const grid = page.getByRole("grid");
  await grid.evaluate((element) => {
    element.scrollTop = 10_000 * 34 + 38;
    element.scrollLeft = 400;
    element.dispatchEvent(new Event("scroll", { bubbles: true }));
  });

  await expect.poll(async () =>
    page.locator("[data-row-index]").evaluateAll((elements) =>
      elements.some((element) => Number(element.getAttribute("data-row-index")) >= 10_000)
    )
  ).toBe(true);
  await expect(page.locator("gethen-grid")).toBeVisible();
});

test("selection example reports a rectangular keyboard range", async ({ page }) => {
  await page.goto("/docs/selection");
  const grid = page.getByRole("grid");
  await grid.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");

  await expect(page.locator('[aria-selected="true"]')).toHaveCount(4);
  await expect(page.locator("#event-log")).toContainText("Range 1:2");
});

test("editing and local history perform their advertised interaction", async ({ page }) => {
  await page.goto("/docs/undo-redo");
  const grid = page.getByRole("grid");
  await grid.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await page.keyboard.type("History edit");
  await page.keyboard.press("Enter");
  await expect(page.locator("#event-log")).toContainText("History 1 undo / 0 redo");

  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.locator("#event-log")).toContainText("History");
});

test("clipboard example commits the deterministic sample", async ({ page }) => {
  await page.goto("/docs/clipboard");
  await page.getByRole("button", { name: "Paste Sample" }).click();
  await expect(page.locator("#event-log")).toContainText("Pasted 4 cells");
});

test("layout controls emit resize and reorder events", async ({ page }) => {
  await page.goto("/docs/column-layout");
  await page.getByRole("button", { name: "Resize Customer" }).click();
  await page.getByRole("button", { name: "Move Status First" }).click();
  await expect(page.locator("#event-log")).toContainText("Layout resize");
  await expect(page.locator("#event-log")).toContainText("Layout reorder");
});

test("Alpha 5 Grid Table keeps query and mount state across filter presentations", async ({ page }) => {
  await page.goto("/docs/read-only-grid-table");
  const grid = page.getByRole("grid");
  await expect(grid).toHaveAttribute("aria-readonly", "true");
  await grid.evaluate((element) => { element.dataset.mountIdentity = "alpha5"; });

  await page.getByRole("button", { name: "Move Status First" }).click();
  await expect(page.locator("#event-log")).toContainText("Layout reorder");
  await page.getByRole("button", { name: "Try Multi-sort" }).click();
  await expect(page.locator("#event-log")).toContainText("Query 2 sort / 0 filter");

  await page.locator('[role="columnheader"][data-column-id="customer"] [data-gethen-filter-trigger]').click();
  const panel = page.locator("[data-gethen-filter-panel]");
  await panel.locator("[data-gethen-filter-value]").fill("Contoso");
  await panel.locator("[data-gethen-filter-apply]").click();
  await expect(page.locator("#event-log")).toContainText("Query 2 sort / 1 filter");

  await page.getByRole("button", { name: "Filter Row" }).click();
  await expect(grid).toHaveAttribute("data-mount-identity", "alpha5");
  await expect(page.locator('[data-gethen-filter-row] [data-column-id="customer"] [data-gethen-filter-value]')).toHaveValue("Contoso");
  await expect(page.locator("#event-log")).toContainText("Filter presentation filter-row");
  await grid.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-gethen-editor='true']")).toHaveCount(0);
});

test("frozen panes and shaping controls report their advertised operation", async ({ page }) => {
  await page.goto("/docs/frozen-panes");
  await page.getByRole("button", { name: "Freeze 2 × 2" }).click();
  await expect(page.locator("#event-log")).toContainText("Layout freeze");

  await page.goto("/docs/grouping");
  await page.getByRole("button", { name: "Run Shaping" }).click();
  await expect(page.locator("#event-log")).toContainText("Shaped 1,000 rows");
});

test("Angular setup renders through the built Angular adapter", async ({ page }) => {
  await page.goto("/docs/angular-setup");
  await expect(page.locator("gethen-docs-app")).toBeVisible();
  await expect(page.locator("gethen-grid")).toBeVisible();
  await expect(page.getByRole("grid")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Order", exact: true })).toBeVisible();
});

test("experimental shaping and Alpha read-only Grid disclose their boundaries", async ({ page }) => {
  await page.goto("/docs/grouping");
  await expect(page.getByText("Experimental", { exact: true }).first()).toBeVisible();
  await expect(page.locator("#event-log")).toContainText("Mounted 100 rows");

  await page.goto("/docs/readonly-preview");
  await expect(page.getByText("Alpha", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("grid")).toHaveAttribute("aria-readonly", "true");
});

test("read-only Grid blocks mutations and changes mode without remounting", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/docs/readonly-preview");
  const grid = page.getByRole("grid");
  const gridIdentity = await grid.evaluate((element) => {
    (window as typeof window & { gethenGridIdentity?: Element }).gethenGridIdentity = element;
    return element.getAttribute("aria-readonly");
  });
  expect(gridIdentity).toBe("true");

  await grid.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await page.keyboard.type("blocked edit");
  await page.keyboard.press("End");
  await expect(page.locator("#gethen-active-cell")).toHaveAttribute("aria-colindex", "7");
  const booleanCell = grid.locator('[data-row-index="0"][data-column-index="5"]');
  const initialBoolean = await booleanCell.textContent();
  await page.keyboard.press("Space");
  await expect(booleanCell).toHaveText(initialBoolean ?? "");
  await booleanCell.dispatchEvent("dblclick", { bubbles: true });
  await grid.evaluate((element) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "blocked paste");
    element.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, clipboardData }));
  });
  await expect(page.locator("[data-gethen-editor='true']")).toHaveCount(0);
  await expect(page.locator("#event-log")).not.toContainText("Changed");
  await expect(page.locator("#event-log")).not.toContainText("Pasted");

  await page.getByRole("button", { name: "Toggle Editing" }).click();
  await expect(grid).toHaveAttribute("aria-readonly", "false");
  expect(await grid.evaluate((element) => (
    (window as typeof window & { gethenGridIdentity?: Element }).gethenGridIdentity === element
  ))).toBe(true);

  await grid.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await grid.evaluate((element) => { element.scrollTop = 0; });
  await grid.locator('[data-row-index="0"][data-column-index="1"]').click();
  await expect(grid).toBeFocused();
  await page.keyboard.press("Enter");
  let editor = page.locator("[data-gethen-editor='true']");
  await expect(editor).toHaveCount(1);
  const valueBeforeCancelledEdit = await editor.inputValue();
  await editor.fill("cancelled draft");
  await page.getByRole("button", { name: "Toggle Editing" }).click();
  await expect(grid).toHaveAttribute("aria-readonly", "true");
  await expect(editor).toHaveCount(0);
  await expect(page.locator("#gethen-active-cell")).toHaveText(valueBeforeCancelledEdit);

  await page.getByRole("button", { name: "Toggle Editing" }).click();
  await expect(grid).toHaveAttribute("aria-readonly", "false");
  const customerCell = grid.locator('[data-row-index="0"][data-column-index="1"]');
  await customerCell.dblclick();
  editor = page.locator("[data-gethen-editor='true']");
  await expect(editor).toHaveCount(1);
  await editor.fill("editable value");
  await expect(editor).toHaveValue("editable value");
  await grid.dispatchEvent("scroll");
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(editor).toHaveValue("editable value");
  await editor.press("Enter");
  await expect(page.locator("#event-log")).toContainText("Changed order-1 / customer");
  expect(await grid.evaluate((element) => (
    (window as typeof window & { gethenGridIdentity?: Element }).gethenGridIdentity === element
  ))).toBe(true);
  await expect(customerCell).toHaveText("editable value");

  await page.getByRole("button", { name: "Toggle Editing" }).click();
  await expect(grid).toHaveAttribute("aria-readonly", "true");
  const editedCell = page.locator("#gethen-active-cell");
  const editedValue = await editedCell.textContent();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(editedCell).toHaveText(editedValue ?? "");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-gethen-editor='true']")).toHaveCount(0);

  await page.getByRole("button", { name: "Toggle Editing" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(editedCell).toHaveText(valueBeforeCancelledEdit);
});

test("narrow viewport exposes keyboard-accessible documentation navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/docs/introduction");
  const toggle = page.getByRole("button", { name: "Browse docs" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("navigation", { name: "Documentation", exact: true })).toBeVisible();
});

test("documentation theme follows the system, persists an override, and updates the grid without remounting", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/docs/themes");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  const grid = page.getByRole("grid");
  await grid.evaluate((element) => { element.dataset.themeMountIdentity = "preserved"; });
  await expect(grid).toHaveCSS("background-color", "rgb(13, 21, 18)");

  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(grid).toHaveAttribute("data-theme-mount-identity", "preserved");
  await expect(grid).toHaveCSS("background-color", "rgb(255, 255, 255)");
  expect(await page.evaluate(() => localStorage.getItem("gethen-docs-theme"))).toBe("light");

  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("documentation route search supports keyboard selection, empty state, Escape, and focus restoration", async ({ page }) => {
  await page.goto("/docs/introduction");
  const trigger = page.getByRole("button", { name: "Search documentation" });
  await trigger.focus();
  await page.keyboard.press("Control+K");

  const search = page.getByRole("searchbox", { name: "Search route title, group, or summary" });
  await expect(search).toBeFocused();
  await search.fill("undo redo");
  await expect(page.getByRole("option", { name: /Undo \/ Redo/u })).toBeVisible();
  await search.fill("no matching gethen route");
  await expect(page.getByText(/No documentation routes match/u)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();

  await page.keyboard.press("Control+K");
  await search.fill("clipboard");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/docs\/clipboard$/u);
  await expect(page.locator("#main-content")).toBeFocused();
});

test("documentation page exposes stable section anchors through the desktop table of contents", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/docs/basic-grid");
  const toc = page.getByRole("complementary", { name: "On this page" });
  await expect(toc.getByRole("link", { name: "Overview" })).toHaveAttribute("href", "#overview");
  await expect(toc.getByRole("link", { name: "Live example" })).toHaveAttribute("href", "#live-example");
  await expect(toc.getByRole("link", { name: "Relevant API" })).toHaveAttribute("href", "#relevant-api");
  await expect(toc.getByRole("link", { name: "Known limitations" })).toHaveAttribute("href", "#known-limitations");
});

test("desktop documentation sidebar collapses from icon-and-text navigation to icons only", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/docs/introduction");
  const sidebar = page.getByRole("navigation", { name: "Documentation", exact: true });
  await expect(sidebar).toHaveCSS("width", "300px");
  await expect(sidebar.getByText("Getting Started", { exact: true })).toBeVisible();
  await expect(sidebar.locator(".group-icon").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Collapse documentation sidebar" })).toHaveCount(1);
  await page.getByRole("button", { name: "Collapse documentation sidebar" }).click();
  await expect(sidebar).toHaveCSS("width", "76px");
  await expect(sidebar.getByText("Getting Started", { exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Expand documentation sidebar" }).click();
  await expect(sidebar).toHaveCSS("width", "300px");
});
