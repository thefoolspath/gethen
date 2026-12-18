import { ApplicationRef, EnvironmentInjector, Injector, runInInjectionContext } from "@angular/core";
import { describe, expect, it, vi } from "vitest";

import { GridSortingMode, mountVirtualDomGrid } from "@thefoolspath/gethen-core";

import { GethenGridComponent } from "./gethen-grid.component.js";
import { resolveAngularGridColumns } from "./gethen-angular-registry.js";

vi.mock("@thefoolspath/gethen-core", async (importOriginal) => ({
  ...await importOriginal<typeof import("@thefoolspath/gethen-core")>(),
  mountVirtualDomGrid: vi.fn()
}));

describe("GethenGridComponent", () => {
  it("can be imported without browser globals", () => {
    expect(GethenGridComponent).toBeDefined();
  });

  it("requires explicit Angular registry keys without importing Angular into Core", () => {
    expect(() => resolveAngularGridColumns({
      columns: [{
        id: "name",
        title: "Name",
        dataType: "text",
        angularRenderer: "missing"
      }],
      applicationRef: {} as never,
      environmentInjector: {} as never
    })).toThrow(/Unknown Angular renderer registry key 'missing'/);
  });

  it("keeps one mounted grid for Alpha 5 input changes and destroys it on teardown", async () => {
    const grid = {
      destroy: vi.fn(),
      setTheme: vi.fn(),
      setReadOnly: vi.fn(),
      setColumnReordering: vi.fn(),
      setFilterPresentation: vi.fn(),
      setSortingMode: vi.fn().mockResolvedValue(undefined),
      setQueryState: vi.fn().mockResolvedValue(undefined)
    };
    vi.mocked(mountVirtualDomGrid).mockReturnValue(grid as never);
    const injector = Injector.create({ providers: [
      { provide: ApplicationRef, useValue: {} },
      { provide: EnvironmentInjector, useValue: {} }
    ] });
    const component = runInInjectionContext(injector, () => new GethenGridComponent());
    (component as unknown as { host: { nativeElement: HTMLElement } }).host = {
      nativeElement: {} as HTMLElement
    };
    component.columns = [{ id: "name", title: "Name", dataType: "text" }];
    component.rows = [{ id: "r1", cells: { name: "Ada" } }];
    component.ngAfterViewInit();

    component.readOnly = true;
    component.columnReordering = false;
    component.filterPresentation = "filter-row";
    component.ngOnChanges({ readOnly: {} as never, columnReordering: {} as never, filterPresentation: {} as never });
    expect(mountVirtualDomGrid).toHaveBeenCalledOnce();
    expect(grid.setReadOnly).toHaveBeenCalledWith(true);
    expect(grid.setColumnReordering).toHaveBeenCalledWith(false);
    expect(grid.setFilterPresentation).toHaveBeenCalledWith("filter-row");

    component.sortingMode = GridSortingMode.Multiple;
    component.queryState = { sort: [{ columnId: "name", direction: "asc" }], filter: [] };
    component.ngOnChanges({ sortingMode: {} as never, queryState: {} as never });
    await vi.waitFor(() => expect(grid.setQueryState).toHaveBeenCalledWith(component.queryState));
    expect(grid.setSortingMode).toHaveBeenCalledWith(GridSortingMode.Multiple);
    expect(mountVirtualDomGrid).toHaveBeenCalledOnce();

    component.ngOnDestroy();
    expect(grid.destroy).toHaveBeenCalledOnce();
    expect(component.getQueryState()).toBeUndefined();
  });
});
