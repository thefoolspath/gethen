import {
  gethenDarkTheme, gethenLightTheme, gethenGlassLightTheme, gethenGlassDarkTheme,
  gethenPaperLedgerLightTheme, gethenPaperLedgerDarkTheme,
  gethenMidnightAuroraLightTheme, gethenMidnightAuroraDarkTheme,
  gethenPrecisionMonoLightTheme, gethenPrecisionMonoDarkTheme
} from "@thefoolspath/gethen-core";
import type { VirtualDomGridTheme } from "@thefoolspath/gethen-core";

export const themePresets = [
  { id: "light", label: "Default Light", exportName: "gethenLightTheme" },
  { id: "dark", label: "Default Dark", exportName: "gethenDarkTheme" },
  { id: "glass-light", label: "Glass Light", exportName: "gethenGlassLightTheme" },
  { id: "glass-dark", label: "Glass Dark", exportName: "gethenGlassDarkTheme" },
  { id: "paper-ledger-light", label: "Paper Ledger Light", exportName: "gethenPaperLedgerLightTheme" },
  { id: "paper-ledger-dark", label: "Paper Ledger Dark", exportName: "gethenPaperLedgerDarkTheme" },
  { id: "midnight-aurora-light", label: "Midnight Aurora Light", exportName: "gethenMidnightAuroraLightTheme" },
  { id: "midnight-aurora-dark", label: "Midnight Aurora Dark", exportName: "gethenMidnightAuroraDarkTheme" },
  { id: "precision-mono-light", label: "Precision Mono Light", exportName: "gethenPrecisionMonoLightTheme" },
  { id: "precision-mono-dark", label: "Precision Mono Dark", exportName: "gethenPrecisionMonoDarkTheme" }
] as const;
export type ThemePreset = typeof themePresets[number]["id"];
export type ThemeFieldKey = keyof VirtualDomGridTheme;
export type ThemeFieldKind = "color" | "background" | "filter" | "length" | "padding" | "font" | "density";

export interface ThemeField {
  readonly key: ThemeFieldKey;
  readonly label: string;
  readonly group: string;
  readonly kind: ThemeFieldKind;
}

const field = (key: ThemeFieldKey, label: string, group: string, kind: ThemeFieldKind): ThemeField =>
  ({ key, label, group, kind });

export const themeFields: readonly ThemeField[] = [
  field("density", "Density", "Layout", "density"),
  field("background", "Grid background", "Colours", "color"),
  field("backdrop", "Grid backdrop", "Surfaces", "background"),
  field("cellBackground", "Cell background", "Surfaces", "color"),
  field("surfaceBlur", "Surface blur", "Surfaces", "filter"),
  field("borderRadius", "Frame radius", "Surfaces", "length"),
  field("textColor", "Text", "Colours", "color"),
  field("gridLineColor", "Grid lines", "Colours", "color"),
  field("headerBackground", "Header background", "Headers", "color"),
  field("headerTextColor", "Header text", "Headers", "color"),
  field("rowNumberBackground", "Row number background", "Rows", "color"),
  field("rowNumberTextColor", "Row number text", "Rows", "color"),
  field("pinnedRowBackground", "Pinned row background", "Rows", "color"),
  field("statusBackground", "Status background", "Status", "color"),
  field("statusTextColor", "Status text", "Status", "color"),
  field("activeCellBorder", "Active cell border", "Selection", "color"),
  field("activeCellBackground", "Active cell background", "Selection", "color"),
  field("selectionBackground", "Selection background", "Selection", "color"),
  field("readonlyTextColor", "Read-only text", "Cells", "color"),
  field("invalidColor", "Invalid value", "Cells", "color"),
  field("editorFocusColor", "Editor focus", "Cells", "color"),
  field("headerFocusColor", "Header focus", "Headers", "color"),
  field("columnDragSourceBackground", "Drag source", "Column moving", "color"),
  field("columnDragGhostBackground", "Drag ghost", "Column moving", "color"),
  field("columnDropIndicatorColor", "Drop indicator", "Column moving", "color"),
  field("cellPadding", "Cell padding", "Layout", "padding"),
  field("fontFamily", "Font family", "Typography", "font"),
  field("fontSize", "Font size", "Typography", "length"),
  field("headerHeight", "Header height", "Layout", "length"),
  field("rowHeight", "Row height", "Layout", "length"),
  field("rowNumberWidth", "Row number width", "Layout", "length"),
  field("statusHeight", "Status height", "Layout", "length")
];

export const themeGroups = [...new Set(themeFields.map((item) => item.group))];
export const themeFieldKeys = new Set<string>(themeFields.map((item) => item.key));

const presetThemes: Record<ThemePreset, Readonly<VirtualDomGridTheme>> = {
  light: gethenLightTheme, dark: gethenDarkTheme,
  "glass-light": gethenGlassLightTheme, "glass-dark": gethenGlassDarkTheme,
  "paper-ledger-light": gethenPaperLedgerLightTheme, "paper-ledger-dark": gethenPaperLedgerDarkTheme,
  "midnight-aurora-light": gethenMidnightAuroraLightTheme, "midnight-aurora-dark": gethenMidnightAuroraDarkTheme,
  "precision-mono-light": gethenPrecisionMonoLightTheme, "precision-mono-dark": gethenPrecisionMonoDarkTheme
};
export function presetTheme(preset: ThemePreset): Readonly<VirtualDomGridTheme> { return presetThemes[preset]; }

export function validateThemeValue(field: ThemeField, value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Enter a value.";
  if (trimmed.length > 240) return "Value is too long.";
  if (/\b(?:url|image-set)\s*\(/iu.test(trimmed)) return "External resources are not supported.";
  if (field.kind === "density") {
    return ["compact", "comfortable", "spacious"].includes(trimmed) ? undefined : "Choose a supported density.";
  }
  const property = field.kind === "color" ? "color"
    : field.kind === "background" ? "background"
    : field.kind === "filter" ? "backdrop-filter"
    : field.kind === "padding" ? "padding"
    : field.kind === "font" ? "font-family"
    : field.key === "fontSize" ? "font-size"
    : field.key === "borderRadius" ? "border-radius" : "height";
  if (typeof CSS !== "undefined" && !CSS.supports(property, trimmed)) return "Enter a valid CSS value.";
  if (/[;{}<>]/u.test(trimmed)) return "This value contains unsupported characters.";
  return undefined;
}

export function cleanOverrides(preset: ThemePreset, values: Readonly<Record<string, string>>): Record<string, string> {
  const defaults = presetTheme(preset) as Readonly<Record<string, string>>;
  const result: Record<string, string> = {};
  for (const field of themeFields) {
    const value = values[field.key];
    if (value !== undefined && value !== defaults[field.key] && !validateThemeValue(field, value)) {
      result[field.key] = value.trim();
    }
  }
  return result;
}

export function resolvedTheme(preset: ThemePreset, overrides: Readonly<Record<string, string>>): VirtualDomGridTheme {
  return { ...presetTheme(preset), ...cleanOverrides(preset, overrides) };
}
