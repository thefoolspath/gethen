import { CommonModule } from "@angular/common";
import { Component, computed, signal } from "@angular/core";
import { GethenGridComponent } from "@thefoolspath/gethen-angular";
import type { VirtualDomGridTheme } from "@thefoolspath/gethen-core";

import { createDemoConfig } from "../demos/demo-config.js";
import {
  cleanOverrides, presetTheme, resolvedTheme, themeFields, themeGroups, themePresets, validateThemeValue
} from "./theme-builder-model.js";
import type { ThemeField, ThemePreset } from "./theme-builder-model.js";
import { exportThemeProject, importThemeProject } from "./theme-project.js";
import type { ImportedTheme } from "./theme-project.js";
import { createThemeZip, readThemeZip } from "./theme-zip.js";

type PreviewMode = "normal" | "selection" | "editing" | "invalid" | "moving";
interface PreviewToken { readonly label: string; readonly value: string; }

const storagePrefix = "gethen-theme-builder-v1-";
const previewModes: readonly { readonly id: PreviewMode; readonly label: string }[] = [
  { id: "normal", label: "Normal" }, { id: "selection", label: "Selection" },
  { id: "editing", label: "Editing" }, { id: "invalid", label: "Invalid" },
  { id: "moving", label: "Column moving" }
];

function readDraft(preset: ThemePreset): Record<string, string> {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(storagePrefix + preset) ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const strings = Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] =>
      typeof entry[1] === "string"
    ));
    return cleanOverrides(preset, strings);
  } catch { return {}; }
}

@Component({
  selector: "gethen-theme-builder",
  standalone: true,
  imports: [CommonModule, GethenGridComponent],
  templateUrl: "/apps/docs-site/src/theme-builder/theme-builder.component.html"
})
export class ThemeBuilderComponent {
  protected readonly fields = themeFields;
  protected readonly groups = themeGroups;
  protected readonly modes = previewModes;
  protected readonly presets = themePresets;
  protected readonly config = createDemoConfig("theme");
  protected readonly preset = signal<ThemePreset>("light");
  protected readonly drafts = signal<Record<ThemePreset, Record<string, string>>>(
    Object.fromEntries(themePresets.map((item) => [item.id, readDraft(item.id)])) as Record<ThemePreset, Record<string, string>>
  );
  protected readonly query = signal("");
  protected readonly group = signal("Colours");
  protected readonly previewMode = signal<PreviewMode>("normal");
  protected readonly exportOpen = signal(false);
  protected readonly exportFile = signal("theme.ts");
  protected readonly pending = signal<Readonly<Record<string, string>>>({});
  protected readonly errors = signal<Readonly<Record<string, string>>>({});
  protected readonly message = signal("");
  protected readonly imported = signal<ImportedTheme | undefined>(undefined);
  protected readonly importedFileCount = signal(0);
  protected readonly importedOverrideCount = computed(() => Object.keys(this.imported()?.overrides ?? {}).length);
  protected readonly overrideCount = computed(() => Object.keys(this.currentOverrides()).length);
  protected readonly visibleFields = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.fields.filter((field) =>
      (query ? `${field.label} ${field.key} ${field.group}`.toLowerCase().includes(query) : field.group === this.group())
    );
  });
  protected readonly currentOverrides = computed(() => this.drafts()[this.preset()]);
  protected readonly theme = computed<VirtualDomGridTheme>(() => resolvedTheme(this.preset(), this.currentOverrides()));
  protected readonly files = computed(() => exportThemeProject(this.preset(), this.currentOverrides()));
  protected readonly fileNames = computed(() => Object.keys(this.files()));
  protected readonly previewTokens = computed<readonly PreviewToken[]>(() => {
    const theme = this.theme();
    const keys: readonly (keyof VirtualDomGridTheme)[] = this.previewMode() === "selection"
      ? ["selectionBackground", "activeCellBackground", "activeCellBorder"]
      : this.previewMode() === "editing" ? ["editorFocusColor", "readonlyTextColor", "textColor"]
      : this.previewMode() === "invalid" ? ["invalidColor", "editorFocusColor", "background"]
      : this.previewMode() === "moving" ? ["columnDragSourceBackground", "columnDragGhostBackground", "columnDropIndicatorColor"]
      : ["backdrop", "cellBackground", "surfaceBlur", "headerBackground", "textColor"];
    return keys.map((key) => {
      const raw = theme[key] ?? "";
      const value = key === "cellBackground" && raw === "var(--gethen-background)"
        ? theme.background ?? "" : raw;
      return { label: themeFields.find((field) => field.key === key)?.label ?? key, value };
    });
  });

  protected setPreset(preset: ThemePreset): void {
    this.preset.set(preset);
    this.pending.set({}); this.errors.set({}); this.imported.set(undefined); this.message.set("");
  }
  protected presetLabel(preset: ThemePreset): string {
    return themePresets.find((item) => item.id === preset)?.label ?? preset;
  }

  protected setGroup(group: string): void { this.group.set(group); this.query.set(""); }
  protected setPreviewMode(mode: PreviewMode): void { this.previewMode.set(mode); }
  protected search(event: Event): void { this.query.set((event.target as HTMLInputElement).value); }
  protected fieldValue(field: ThemeField): string {
    return this.pending()[field.key] ?? this.currentOverrides()[field.key]
      ?? String(presetTheme(this.preset())[field.key] ?? "");
  }
  protected fieldError(field: ThemeField): string | undefined { return this.errors()[field.key]; }
  protected hexColour(field: ThemeField): string {
    const raw = this.fieldValue(field);
    const value = raw === "var(--gethen-background)" ? this.theme().background ?? "" : raw;
    if (/^#[0-9a-fA-F]{6}$/u.test(value)) return value;
    const channels = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,|\))/u.exec(value);
    if (channels) {
      return `#${channels.slice(1, 4).map((channel) =>
        Math.min(255, Number(channel)).toString(16).padStart(2, "0")).join("")}`;
    }
    return "#ffffff";
  }

  protected editField(field: ThemeField, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    const error = validateThemeValue(field, value);
    this.pending.update((current) => ({ ...current, [field.key]: value }));
    this.errors.update((current) => {
      const next = { ...current };
      if (error) next[field.key] = error;
      else delete next[field.key];
      return next;
    });
    if (error) return;
    this.setField(field, value);
    this.pending.update((current) => { const next = { ...current }; delete next[field.key]; return next; });
  }

  protected chooseDensity(event: Event): void {
    const field = this.fields.find((item) => item.key === "density")!;
    this.setField(field, (event.target as HTMLSelectElement).value);
  }

  private setField(field: ThemeField, value: string): void {
    const preset = this.preset();
    const next = { ...this.currentOverrides(), [field.key]: value.trim() };
    const cleaned = cleanOverrides(preset, next);
    this.drafts.update((current) => ({ ...current, [preset]: cleaned }));
    window.localStorage.setItem(storagePrefix + preset, JSON.stringify(cleaned));
    this.message.set("");
  }

  protected resetField(field: ThemeField): void {
    const next = { ...this.currentOverrides() };
    delete next[field.key];
    const preset = this.preset();
    this.drafts.update((current) => ({ ...current, [preset]: next }));
    window.localStorage.setItem(storagePrefix + preset, JSON.stringify(next));
    this.pending.update((current) => { const values = { ...current }; delete values[field.key]; return values; });
    this.errors.update((current) => { const values = { ...current }; delete values[field.key]; return values; });
  }

  protected resetPreset(): void {
    const preset = this.preset();
    this.drafts.update((current) => ({ ...current, [preset]: {} }));
    window.localStorage.removeItem(storagePrefix + preset);
    this.pending.set({}); this.errors.set({}); this.message.set(`${preset} preset restored.`);
  }

  protected showExport(): void {
    this.exportOpen.set(true);
    this.imported.set(undefined);
    this.message.set("");
    requestAnimationFrame(() => {
      const panel = document.getElementById("theme-export");
      panel?.scrollIntoView({ block: "start" });
      panel?.focus({ preventScroll: true });
    });
  }
  protected selectExportFile(name: string): void { this.exportFile.set(name); }
  protected async copyFile(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.files()[this.exportFile()] ?? "");
      this.message.set(`${this.exportFile()} copied.`);
    } catch { this.message.set("Clipboard access failed. Select the code to copy it."); }
  }
  protected download(): void {
    const archive = createThemeZip(this.files());
    const url = URL.createObjectURL(new Blob([archive], { type: "application/zip" }));
    const link = document.createElement("a");
    link.href = url; link.download = `gethen-${this.preset()}-theme.zip`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    this.message.set("Theme files downloaded.");
  }

  protected async readFiles(event: Event): Promise<void> {
    this.imported.set(undefined); this.message.set("");
    const input = event.target as HTMLInputElement;
    const selected = [...(input.files ?? [])];
    input.value = "";
    if (!selected.length) return;
    try {
      let files: Record<string, string>;
      if (selected.length === 1 && selected[0]!.name.toLowerCase().endsWith(".zip")) {
        files = await readThemeZip(await selected[0]!.arrayBuffer());
      } else {
        if (selected.length > 32) throw new Error("Select at most 32 files.");
        files = Object.create(null) as Record<string, string>;
        for (const file of selected) {
          const path = file.webkitRelativePath || file.name;
          if (!path.endsWith(".ts")) continue;
          if (file.size > 200_000 || Object.hasOwn(files, path)) throw new Error(`Unsupported or duplicate file '${path}'.`);
          files[path] = await file.text();
        }
      }
      this.imported.set(importThemeProject(files));
      this.importedFileCount.set(Object.keys(files).length);
      this.exportOpen.set(false);
    } catch (error) { this.message.set(error instanceof Error ? error.message : "Theme import failed."); }
  }

  protected applyImport(): void {
    const imported = this.imported();
    if (!imported) return;
    this.preset.set(imported.preset);
    this.drafts.update((current) => ({ ...current, [imported.preset]: { ...imported.overrides } }));
    window.localStorage.setItem(storagePrefix + imported.preset, JSON.stringify(imported.overrides));
    this.pending.set({}); this.errors.set({}); this.imported.set(undefined);
    this.message.set("Imported theme applied.");
  }
  protected cancelImport(): void { this.imported.set(undefined); }
}
