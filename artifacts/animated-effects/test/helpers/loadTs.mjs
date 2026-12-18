// Loads a TypeScript module of the editor with all its relative imports (transpiled, CommonJS, cached),
// so tests can use the real effect registry and exporters without a browser.
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const here = dirname(fileURLToPath(import.meta.url));
const srcRoot = resolve(here, "../../src");

export function createLoader(stubs = {}) {
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;
    const source = readFileSync(file, "utf8");
    const javascript = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
      fileName: file,
    }).outputText;
    const module = { exports: {} };
    cache.set(file, module);
    const requireFn = (id) => {
      if (id in stubs) return stubs[id];
      if (!id.startsWith(".")) throw new Error(`Unexpected package import ${id} in ${file}`);
      const base = resolve(dirname(file), id);
      const target = [base + ".ts", base + "/index.ts", base].find((candidate) => existsSync(candidate) && candidate.endsWith(".ts"));
      if (!target) throw new Error(`Cannot resolve ${id} from ${file}`);
      return load(target);
    };
    runInNewContext(javascript, { exports: module.exports, module, require: requireFn, console, structuredClone, URL, Math, JSON, Date });
    return module.exports;
  }
  return (relativeToSrc) => load(resolve(srcRoot, relativeToSrc));
}
