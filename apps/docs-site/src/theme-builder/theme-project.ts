import { cleanOverrides, themeFieldKeys, themeFields, themePresets, validateThemeValue } from "./theme-builder-model.js";
import type { ThemePreset } from "./theme-builder-model.js";

export interface ImportedTheme {
  readonly preset: ThemePreset;
  readonly overrides: Readonly<Record<string, string>>;
}

interface Token { readonly text: string; readonly value?: string; readonly offset: number; }
interface ImportBinding { readonly source: string; readonly exported: string; }
interface Module {
  readonly imports: Readonly<Record<string, ImportBinding>>;
  readonly declarations: Readonly<Record<string, readonly Token[]>>;
  readonly exports: ReadonlySet<string>;
}

function tokenize(source: string): readonly Token[] {
  const result: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index]!;
    if (/\s/u.test(char)) { index++; continue; }
    if (source.startsWith("//", index)) {
      index = source.indexOf("\n", index + 2);
      if (index < 0) break;
      continue;
    }
    if (source.startsWith("/*", index)) {
      const end = source.indexOf("*/", index + 2);
      if (end < 0) throw new Error("Unterminated comment in TypeScript file.");
      index = end + 2; continue;
    }
    if (char === "'" || char === '"') {
      const start = index++;
      let value = "";
      let closed = false;
      while (index < source.length) {
        const current = source[index++]!;
        if (current === char) { closed = true; break; }
        if (current === "\\") {
          const escaped = source[index++];
          if (escaped === undefined) break;
          if (escaped === "u") {
            const code = source.slice(index, index + 4);
            if (!/^[0-9a-fA-F]{4}$/u.test(code)) throw new Error("Invalid Unicode escape.");
            value += String.fromCharCode(Number.parseInt(code, 16)); index += 4;
          } else value += ({ n: "\n", r: "\r", t: "\t" } as Record<string, string>)[escaped] ?? escaped;
        } else value += current;
      }
      if (!closed) throw new Error("Unterminated string in TypeScript file.");
      result.push({ text: "string", value, offset: start }); continue;
    }
    if (/[a-zA-Z_$]/u.test(char)) {
      const start = index++;
      while (index < source.length && /[a-zA-Z0-9_$]/u.test(source[index]!)) index++;
      result.push({ text: source.slice(start, index), offset: start }); continue;
    }
    if (/[0-9]/u.test(char)) {
      const start = index++;
      while (index < source.length && /[0-9.]/u.test(source[index]!)) index++;
      result.push({ text: "number", value: source.slice(start, index), offset: start }); continue;
    }
    if (source.startsWith("...", index)) { result.push({ text: "...", offset: index }); index += 3; continue; }
    result.push({ text: char, offset: index++ });
  }
  return result;
}

function parseModule(source: string): Module {
  const tokens = tokenize(source);
  const imports: Record<string, ImportBinding> = Object.create(null) as Record<string, ImportBinding>;
  const declarations: Record<string, readonly Token[]> = Object.create(null) as Record<string, readonly Token[]>;
  const exports = new Set<string>();
  let index = 0;
  let depth = 0;
  while (index < tokens.length) {
    const current = tokens[index]?.text;
    if (depth > 0) {
      if (current === "{" || current === "(" || current === "[") depth++;
      if (current === "}" || current === ")" || current === "]") depth--;
      index++; continue;
    }
    if (current === "import" && tokens[index + 1]?.text === "{") {
      index += 2;
      const names: Array<{ exported: string; local: string }> = [];
      while (index < tokens.length && tokens[index]?.text !== "}") {
        if (tokens[index]?.text === ",") { index++; continue; }
        const exported = tokens[index++]?.text;
        if (!exported) throw new Error("Invalid import declaration.");
        let local = exported;
        if (tokens[index]?.text === "as") { index++; local = tokens[index++]?.text ?? ""; }
        names.push({ exported, local });
      }
      if (tokens[index++]?.text !== "}" || tokens[index++]?.text !== "from") throw new Error("Invalid import declaration.");
      const path = tokens[index++];
      if (path?.text !== "string" || path.value === undefined) throw new Error("Invalid import path.");
      for (const name of names) imports[name.local] = { source: path.value, exported: name.exported };
      if (tokens[index]?.text === ";") index++;
      continue;
    }
    let exported = false;
    if (current === "export") { exported = true; index++; }
    if (tokens[index]?.text === "const") {
      index++;
      const name = tokens[index++]?.text;
      if (!name || !/^[a-zA-Z_$][\w$]*$/u.test(name)) throw new Error("Invalid constant name.");
      let annotationDepth = 0;
      while (index < tokens.length && (tokens[index]?.text !== "=" || annotationDepth !== 0)) {
        const text = tokens[index++]?.text;
        if (text === "{" || text === "[" || text === "<" || text === "(") annotationDepth++;
        if (text === "}" || text === "]" || text === ">" || text === ")") annotationDepth--;
        if (text === ";") throw new Error(`Constant '${name}' has no value.`);
      }
      if (tokens[index++]?.text !== "=") throw new Error(`Constant '${name}' has no value.`);
      const start = index;
      let expressionDepth = 0;
      while (index < tokens.length) {
        const text = tokens[index]?.text;
        if ((text === ";" || text === "export") && expressionDepth === 0) break;
        if (text === "{" || text === "[" || text === "(") expressionDepth++;
        if (text === "}" || text === "]" || text === ")") expressionDepth--;
        index++;
      }
      declarations[name] = tokens.slice(start, index);
      if (exported) exports.add(name);
      if (tokens[index]?.text === ";") index++;
      continue;
    }
    if (current === "{" || current === "(" || current === "[") depth++;
    index++;
  }
  return { imports, declarations, exports };
}

function resolvePath(current: string, request: string, files: Readonly<Record<string, string>>): string {
  if (!request.startsWith("./") && !request.startsWith("../")) throw new Error(`Unsupported import '${request}'.`);
  const parts = [...current.split("/").slice(0, -1), ...request.split("/")];
  const clean: string[] = [];
  for (const part of parts) {
    if (part === ".") continue;
    if (part === "..") { if (!clean.length) throw new Error("Import escapes theme folder."); clean.pop(); }
    else clean.push(part);
  }
  const path = clean.join("/");
  const choices = [path, path.replace(/\.js$/u, ".ts"), `${path}.ts`];
  const found = choices.find((candidate) => files[candidate] !== undefined);
  if (!found) throw new Error(`Missing imported file '${request}' from '${current}'.`);
  return found;
}

interface ValueObject { [key: string]: Value; }
type Value = string | ValueObject;
const presetMarker = "__gethenThemePreset";

export function importThemeProject(files: Readonly<Record<string, string>>): ImportedTheme {
  const paths = Object.keys(files).filter((path) => path.endsWith(".ts"));
  if (paths.length === 0 || paths.length > 32) throw new Error("Select one or more TypeScript theme files.");
  const modules = new Map(paths.map((path) => [path, parseModule(files[path]!)]));
  const cache = new Map<string, Value>();
  const resolving = new Set<string>();

  function resolve(path: string, name: string): Value {
    const key = `${path}:${name}`;
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    if (resolving.has(key)) throw new Error(`Circular theme reference at '${name}'.`);
    const module = modules.get(path);
    if (!module) throw new Error(`Missing TypeScript file '${path}'.`);
    resolving.add(key);
    try {
      const binding = module.imports[name];
      if (binding) {
        if (binding.source === "@thefoolspath/gethen-core") {
          const matchedPreset = themePresets.find((preset) => preset.exportName === binding.exported);
          if (!matchedPreset) {
            throw new Error(`Unsupported Gethen import '${binding.exported}'.`);
          }
          const value: Value = { [presetMarker]: matchedPreset.id };
          cache.set(key, value); return value;
        }
        const target = resolvePath(path, binding.source, files);
        if (!modules.get(target)?.exports.has(binding.exported)) throw new Error(`'${binding.exported}' is not exported by '${target}'.`);
        const value = resolve(target, binding.exported); cache.set(key, value); return value;
      }
      const expression = module.declarations[name];
      if (!expression) throw new Error(`Unknown theme value '${name}' in '${path}'.`);
      const valueTokens: readonly Token[] = expression;
      let position = 0;
      function take(expected?: string): Token {
        const token = valueTokens[position++];
        if (!token || (expected && token.text !== expected)) throw new Error(`Unsupported expression for '${name}' in '${path}'.`);
        return token;
      }
      function evaluate(): Value {
        const token = take();
        let value: Value;
        if (token.text === "string") value = token.value ?? "";
        else if (token.text === "{") {
          const object: Record<string, Value> = Object.create(null) as Record<string, Value>;
          while (valueTokens[position]?.text !== "}") {
            if (position >= valueTokens.length) throw new Error(`Unclosed theme object in '${path}'.`);
            if (valueTokens[position]?.text === ",") { position++; continue; }
            if (valueTokens[position]?.text === "...") {
              position++;
              const spread = evaluate();
              if (typeof spread === "string") throw new Error("Theme spread must be an object.");
              Object.assign(object, spread);
            } else {
              const property = take();
              const propertyName = property.text === "string" ? property.value : property.text;
              if (!propertyName || !/^[a-zA-Z_$][\w$]*$/u.test(propertyName)
                || ["__proto__", "prototype", "constructor"].includes(propertyName)) {
                throw new Error("Unsupported theme property.");
              }
              if (valueTokens[position]?.text === ":") { position++; object[propertyName] = evaluate(); }
              else object[propertyName] = resolve(path, propertyName);
            }
            if (valueTokens[position]?.text === ",") position++;
            else if (valueTokens[position]?.text !== "}") throw new Error(`Unsupported theme object syntax in '${path}'.`);
          }
          take("}"); value = object;
        } else if (/^[a-zA-Z_$][\w$]*$/u.test(token.text)) value = resolve(path, token.text);
        else throw new Error(`Dynamic expression in '${path}' cannot be imported.`);
        while (valueTokens[position]?.text === ".") {
          position++;
          const property = take().text;
          if (typeof value === "string" || value[property] === undefined) throw new Error(`Unknown property '${property}' in '${path}'.`);
          value = value[property];
        }
        return value;
      }
      const value = evaluate();
      if (position < valueTokens.length && valueTokens[position]?.text !== "as" && valueTokens[position]?.text !== "satisfies") {
        throw new Error(`Dynamic expression in '${path}' cannot be imported.`);
      }
      cache.set(key, value); return value;
    } finally { resolving.delete(key); }
  }

  const candidates: ImportedTheme[] = [];
  for (const [path, module] of modules) {
    for (const name of module.exports) {
      const value = resolve(path, name);
      if (typeof value === "string" || typeof value[presetMarker] !== "string") continue;
      const preset = value[presetMarker];
      if (!themePresets.some((item) => item.id === preset)) throw new Error("Unknown Gethen preset.");
      const overrides: Record<string, string> = {};
      for (const [key, entry] of Object.entries(value)) {
        if (key === presetMarker) continue;
        if (!themeFieldKeys.has(key) || typeof entry !== "string") throw new Error(`Unsupported theme field '${key}'.`);
        const field = themeFields.find((item) => item.key === key)!;
        const error = validateThemeValue(field, entry);
        if (error) throw new Error(`Invalid '${key}': ${error}`);
        overrides[key] = entry;
      }
      candidates.push({ preset: preset as ThemePreset, overrides: cleanOverrides(preset as ThemePreset, overrides) });
    }
  }
  if (candidates.length !== 1) throw new Error(`Expected one exported Gethen theme; found ${candidates.length}.`);
  return candidates[0]!;
}

export function exportThemeProject(preset: ThemePreset, values: Readonly<Record<string, string>>): Record<string, string> {
  const overrides = cleanOverrides(preset, values);
  const lines = Object.entries(overrides).map(([key, value]) => `  ${key}: ${JSON.stringify(value)},`);
  const presetName = themePresets.find((item) => item.id === preset)!.exportName;
  return {
    "theme-values.ts": `import type { VirtualDomGridTheme } from "@thefoolspath/gethen-core";\n\nexport const themeOverrides = {\n${lines.join("\n")}${lines.length ? "\n" : ""}} satisfies Partial<VirtualDomGridTheme>;\n`,
    "theme.ts": `import { ${presetName} } from "@thefoolspath/gethen-core";\nimport type { VirtualDomGridTheme } from "@thefoolspath/gethen-core";\nimport { themeOverrides } from "./theme-values.js";\n\nexport const customTheme: VirtualDomGridTheme = {\n  ...${presetName},\n  ...themeOverrides\n};\n`,
    "grid-example.component.ts": `import { Component } from "@angular/core";\nimport { GethenGridComponent } from "@thefoolspath/gethen-angular";\nimport type { GridRow } from "@thefoolspath/gethen-core";\nimport type { GethenAngularGridColumn } from "@thefoolspath/gethen-angular";\nimport { customTheme } from "./theme.js";\n\n@Component({\n  standalone: true,\n  selector: "gethen-theme-example",\n  imports: [GethenGridComponent],\n  templateUrl: "./grid-example.component.html"\n})\nexport class GridExampleComponent {\n  readonly theme = customTheme;\n  readonly columns: readonly GethenAngularGridColumn[] = [\n    { id: "product", title: "Product", dataType: "text" },\n    { id: "revenue", title: "Revenue", dataType: "number" }\n  ];\n  readonly rows: readonly GridRow[] = [\n    { id: "sample-1", cells: { product: "Gethen Grid", revenue: 24500 } },\n    { id: "sample-2", cells: { product: "Theme Builder", revenue: 16800 } }\n  ];\n}\n`,
    "grid-example.component.html": `<div style="height: 320px">\n  <gethen-grid [columns]="columns" [rows]="rows" [theme]="theme" />\n</div>\n`,
    "README.md": `# Gethen theme\n\nCopy these files into an Angular application that depends on \`@thefoolspath/gethen-core\` and \`@thefoolspath/gethen-angular\`. Import \`customTheme\` from \`theme.ts\` or use \`GridExampleComponent\` as a working example.\n\nThe theme is based on \`${presetName}\`; only changed values appear in \`theme-values.ts\`.\n`
  };
}
