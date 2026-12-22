import { describe, expect, it } from "vitest";
import { gethenDarkTheme, gethenLightTheme } from "@thefoolspath/gethen-core";

import { themeFields, themePresets, presetTheme } from "../src/theme-builder/theme-builder-model.js";
import { exportThemeProject, importThemeProject } from "../src/theme-builder/theme-project.js";
import { createThemeZip, readThemeZip } from "../src/theme-builder/theme-zip.js";

describe("Theme Builder project files", () => {
  it("covers every current preset token", () => {
    const controls = new Set(themeFields.map((field) => field.key));
    for (const preset of themePresets) {
      for (const key of Object.keys(presetTheme(preset.id))) expect(controls.has(key), key).toBe(true);
    }
  });

  it("round trips all public template presets using only changed values", () => {
    for (const preset of themePresets) {
      const files = exportThemeProject(preset.id, { ...presetTheme(preset.id), rowHeight: "43px" });
      expect(files["theme.ts"]).toContain(preset.exportName);
      expect(files["theme-values.ts"]).toContain('rowHeight: "43px"');
      expect(files["theme-values.ts"]).not.toContain("headerBackground:");
      expect(importThemeProject(files)).toEqual({ preset: preset.id, overrides: { rowHeight: "43px" } });
    }
  });

  it("preserves custom glass surfaces across a multi-file export and import", () => {
    const files = exportThemeProject("glass-dark", {
      backdrop: "linear-gradient(120deg, #12243a, #3d264f)",
      cellBackground: "rgba(25, 40, 62, 0.6)",
      surfaceBlur: "blur(18px)"
    });
    expect(importThemeProject(files)).toEqual({
      preset: "glass-dark",
      overrides: {
        backdrop: "linear-gradient(120deg, #12243a, #3d264f)",
        cellBackground: "rgba(25, 40, 62, 0.6)",
        surfaceBlur: "blur(18px)"
      }
    });
  });

  it("round trips a multi-file Angular theme through ZIP", async () => {
    const files = exportThemeProject("dark", {
      headerBackground: "#163f30",
      rowHeight: "42px",
      fontFamily: "Inter, system-ui"
    });
    expect(Object.keys(files)).toContain("grid-example.component.html");
    expect(files["theme.ts"]).toContain("gethenDarkTheme");
    expect(files["theme-values.ts"]).not.toContain("gridLineColor:");
    const bytes = createThemeZip(files);
    const imported = await readThemeZip(bytes.buffer);
    expect(imported).toEqual(files);
    expect(importThemeProject(imported)).toEqual({
      preset: "dark",
      overrides: { headerBackground: "#163f30", rowHeight: "42px", fontFamily: "Inter, system-ui" }
    });
  });

  it("imports a handwritten theme using constants and relative imports across files", () => {
    const files = {
      "theme/palette.ts": `export const palette = { brand: '#246b54', surface: '#eef8f1' };`,
      "theme/size.ts": `export const rowHeight = '41px';`,
      "theme/theme.ts": `import { gethenLightTheme } from '@thefoolspath/gethen-core';
        import { palette } from './palette.js';
        import { rowHeight } from './size.js';
        export const myTheme = {
          ...gethenLightTheme,
          activeCellBorder: palette.brand,
          headerBackground: palette.surface,
          rowHeight
        };`
    };
    expect(importThemeProject(files)).toEqual({
      preset: "light",
      overrides: { activeCellBorder: "#246b54", headerBackground: "#eef8f1", rowHeight: "41px" }
    });
  });

  it("rejects dynamic code and unresolved files without evaluating them", () => {
    expect(() => importThemeProject({
      "theme.ts": `import { gethenLightTheme } from '@thefoolspath/gethen-core';
        export const myTheme = { ...gethenLightTheme, background: getColour() };`
    })).toThrow();
    expect(() => importThemeProject({
      "theme.ts": `import { values } from './missing.js';
        import { gethenLightTheme } from '@thefoolspath/gethen-core';
        export const myTheme = { ...gethenLightTheme, ...values };`
    })).toThrow("Missing imported file");
  });

  it("rejects external resources in imported surface values", () => {
    expect(() => importThemeProject({
      "theme.ts": `import { gethenGlassLightTheme } from '@thefoolspath/gethen-core';
        export const theme = { ...gethenGlassLightTheme, backdrop: 'url(https://example.com/pixel)' };`
    })).toThrow("External resources are not supported");
  });
});
