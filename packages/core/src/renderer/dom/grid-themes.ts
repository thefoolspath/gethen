import type { VirtualDomGridTheme } from "./grid-customization.js";

const interfaceFont = "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

const sharedTheme = {
  density: "comfortable",
  cellPadding: "7px 10px",
  fontFamily: interfaceFont,
  fontSize: "13px",
  headerHeight: "38px",
  rowHeight: "34px",
  rowNumberWidth: "48px",
  statusHeight: "32px"
} as const satisfies Partial<VirtualDomGridTheme>;

export const gethenLightTheme: Readonly<VirtualDomGridTheme> = Object.freeze({
  ...sharedTheme,
  background: "#FFFFFF",
  textColor: "#102019",
  gridLineColor: "#C6DDD2",
  headerBackground: "#E8F5EF",
  headerTextColor: "#102019",
  rowNumberBackground: "#E8F5EF",
  rowNumberTextColor: "#52665D",
  pinnedRowBackground: "#D8F5E8",
  statusBackground: "#E8F5EF",
  statusTextColor: "#52665D",
  activeCellBorder: "#087F5B",
  activeCellBackground: "#D8F5E8",
  selectionBackground: "#D8F5E8",
  readonlyTextColor: "#52665D",
  invalidColor: "#B42318",
  editorFocusColor: "#6848D8",
  headerFocusColor: "#087F5B",
  columnDragSourceBackground: "#D8F5E8",
  columnDragGhostBackground: "#E8F5EF",
  columnDropIndicatorColor: "#6848D8"
});

export const gethenDarkTheme: Readonly<VirtualDomGridTheme> = Object.freeze({
  ...sharedTheme,
  background: "#0D1512",
  textColor: "#F5F7F6",
  gridLineColor: "#2A4037",
  headerBackground: "#14201B",
  headerTextColor: "#F5F7F6",
  rowNumberBackground: "#14201B",
  rowNumberTextColor: "#8D9994",
  pinnedRowBackground: "#12392B",
  statusBackground: "#14201B",
  statusTextColor: "#8D9994",
  activeCellBorder: "#18D98B",
  activeCellBackground: "#12392B",
  selectionBackground: "#12392B",
  readonlyTextColor: "#8D9994",
  invalidColor: "#FF8090",
  editorFocusColor: "#A7F3D0",
  headerFocusColor: "#18D98B",
  columnDragSourceBackground: "#12392B",
  columnDragGhostBackground: "#14201B",
  columnDropIndicatorColor: "#A7F3D0"
});

const createTheme = (
  base: Readonly<VirtualDomGridTheme>,
  changes: Partial<VirtualDomGridTheme>
): Readonly<VirtualDomGridTheme> => Object.freeze({ ...base, ...changes });

export const gethenGlassLightTheme = createTheme(gethenLightTheme, {
  backdrop: "radial-gradient(circle at 12% 8%, #d7e9ff 0, transparent 42%), radial-gradient(circle at 88% 78%, #f7d9ed 0, transparent 48%), #dce8f3",
  background: "rgba(255, 255, 255, 0.54)",
  cellBackground: "var(--gethen-background)",
  headerBackground: "rgba(255, 255, 255, 0.68)",
  rowNumberBackground: "rgba(255, 255, 255, 0.62)",
  statusBackground: "rgba(255, 255, 255, 0.72)",
  pinnedRowBackground: "rgba(231, 242, 255, 0.74)",
  surfaceBlur: "blur(14px)",
  borderRadius: "14px",
  gridLineColor: "rgba(73, 101, 133, 0.28)",
  textColor: "#192a3d",
  headerTextColor: "#192a3d",
  rowNumberTextColor: "#40556d",
  statusTextColor: "#40556d",
  readonlyTextColor: "#40556d",
  activeCellBorder: "#245fa4",
  activeCellBackground: "rgba(190, 219, 255, 0.82)",
  selectionBackground: "rgba(190, 219, 255, 0.72)"
});

export const gethenGlassDarkTheme = createTheme(gethenDarkTheme, {
  backdrop: "radial-gradient(circle at 14% 12%, #315979 0, transparent 43%), radial-gradient(circle at 85% 80%, #584879 0, transparent 48%), #101827",
  background: "rgba(16, 26, 43, 0.56)",
  cellBackground: "var(--gethen-background)",
  headerBackground: "rgba(26, 42, 63, 0.78)",
  rowNumberBackground: "rgba(26, 42, 63, 0.7)",
  statusBackground: "rgba(26, 42, 63, 0.8)",
  pinnedRowBackground: "rgba(32, 59, 78, 0.8)",
  surfaceBlur: "blur(14px)",
  borderRadius: "14px",
  gridLineColor: "rgba(171, 202, 232, 0.23)",
  textColor: "#f2f7ff",
  headerTextColor: "#f2f7ff",
  rowNumberTextColor: "#c0d2e8",
  statusTextColor: "#c0d2e8",
  readonlyTextColor: "#c0d2e8",
  activeCellBorder: "#8bd8ff",
  activeCellBackground: "rgba(38, 95, 135, 0.85)",
  selectionBackground: "rgba(38, 95, 135, 0.76)"
});

export const gethenPaperLedgerLightTheme = createTheme(gethenLightTheme, {
  backdrop: "#f3efdf", background: "#fffdf5",
  headerBackground: "#ebe3ca", rowNumberBackground: "#f4ecd6",
  statusBackground: "#ebe3ca", pinnedRowBackground: "#f6edcd",
  textColor: "#2c271d", headerTextColor: "#2c271d",
  rowNumberTextColor: "#4a3b26", statusTextColor: "#4a3b26",
  gridLineColor: "#d5cdb9", activeCellBorder: "#7b5931",
  activeCellBackground: "#f2e6bd", selectionBackground: "#f2e6bd",
  borderRadius: "3px", fontFamily: "Georgia, 'Times New Roman', serif"
});
export const gethenPaperLedgerDarkTheme = createTheme(gethenDarkTheme, {
  backdrop: "#211e19", background: "#2b261f",
  headerBackground: "#3b3328", rowNumberBackground: "#352e24",
  statusBackground: "#3b3328", pinnedRowBackground: "#403727",
  textColor: "#f4ead7", headerTextColor: "#f4ead7",
  rowNumberTextColor: "#d5c8ad", statusTextColor: "#d5c8ad",
  gridLineColor: "#655747", activeCellBorder: "#e6bb76",
  activeCellBackground: "#574832", selectionBackground: "#574832",
  borderRadius: "3px", fontFamily: "Georgia, 'Times New Roman', serif"
});

export const gethenMidnightAuroraLightTheme = createTheme(gethenLightTheme, {
  backdrop: "linear-gradient(135deg, #e8f8f7, #ede9ff)",
  background: "#f8fcff",
  headerBackground: "#dcefee", rowNumberBackground: "#e6f2f6",
  statusBackground: "#dcefee", pinnedRowBackground: "#d9f2ec",
  textColor: "#172d3b", headerTextColor: "#172d3b",
  rowNumberTextColor: "#345263", statusTextColor: "#345263",
  gridLineColor: "#c2d6dd", activeCellBorder: "#087c83",
  activeCellBackground: "#c7ece6", selectionBackground: "#c7ece6",
  borderRadius: "9px"
});
export const gethenMidnightAuroraDarkTheme = createTheme(gethenDarkTheme, {
  backdrop: "radial-gradient(circle at 10% 0%, #164b57, transparent 46%), radial-gradient(circle at 90% 95%, #43316b, transparent 50%), #0b1220",
  background: "#111b2c",
  headerBackground: "#173042", rowNumberBackground: "#142737",
  statusBackground: "#173042", pinnedRowBackground: "#16413e",
  textColor: "#ecf9fc", headerTextColor: "#ecf9fc",
  rowNumberTextColor: "#c4d8dc", statusTextColor: "#c4d8dc",
  gridLineColor: "#335164", activeCellBorder: "#51dfcb",
  activeCellBackground: "#175b5b", selectionBackground: "#175b5b",
  borderRadius: "9px"
});

export const gethenPrecisionMonoLightTheme = createTheme(gethenLightTheme, {
  backdrop: "#f1f1f1", background: "#ffffff",
  headerBackground: "#ededed", rowNumberBackground: "#f4f4f4",
  statusBackground: "#ededed", pinnedRowBackground: "#e7e7e7",
  textColor: "#171717", headerTextColor: "#171717",
  rowNumberTextColor: "#424242", statusTextColor: "#424242",
  gridLineColor: "#c6c6c6", activeCellBorder: "#171717",
  activeCellBackground: "#dedede", selectionBackground: "#dedede",
  borderRadius: "0px", density: "compact", rowHeight: "28px", headerHeight: "34px",
  cellPadding: "4px 8px", fontFamily: "ui-monospace, Consolas, monospace"
});
export const gethenPrecisionMonoDarkTheme = createTheme(gethenDarkTheme, {
  backdrop: "#111111", background: "#1c1c1c",
  headerBackground: "#2b2b2b", rowNumberBackground: "#242424",
  statusBackground: "#2b2b2b", pinnedRowBackground: "#363636",
  textColor: "#f5f5f5", headerTextColor: "#f5f5f5",
  rowNumberTextColor: "#c5c5c5", statusTextColor: "#c5c5c5",
  gridLineColor: "#545454", activeCellBorder: "#f5f5f5",
  activeCellBackground: "#434343", selectionBackground: "#434343",
  borderRadius: "0px", density: "compact", rowHeight: "28px", headerHeight: "34px",
  cellPadding: "4px 8px", fontFamily: "ui-monospace, Consolas, monospace"
});
