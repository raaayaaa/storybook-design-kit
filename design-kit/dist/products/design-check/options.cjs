"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/design-system/find.cjs
var require_find = __commonJS({
  "src/design-system/find.cjs"(exports2, module2) {
    "use strict";
    var fs = require("node:fs");
    var path = require("node:path");
    var { createRequire } = require("node:module");
    var SKIP = /* @__PURE__ */ new Set(["node_modules", "dist", "build", "out", "coverage", "storybook-static", ".git", ".next", ".nuxt", ".svelte-kit", ".turbo", ".cache"]);
    var MAX_ENTRIES = 6e3;
    var MAX_DEPTH = 6;
    var MAX_BYTES = 5 * 1024 * 1024;
    var TOKENISH = /"\$value"\s*:|"value"\s*:\s*[^{}[\]]*,\s*"type"\s*:|"type"\s*:\s*"[a-zA-Z]+"\s*,\s*"value"\s*:/g;
    var readJson = (file) => {
      try {
        if (fs.statSync(file).size > MAX_BYTES) return void 0;
        return JSON.parse(fs.readFileSync(file, "utf8"));
      } catch {
        return void 0;
      }
    };
    var score = (file) => {
      try {
        if (fs.statSync(file).size > MAX_BYTES) return 0;
        return (fs.readFileSync(file, "utf8").match(TOKENISH) || []).length;
      } catch {
        return 0;
      }
    };
    var themesOf = (list) => Array.isArray(list) ? list.filter((t) => t && typeof t.name === "string").map((t) => ({
      name: String(t.group ? `${t.name}` : t.name),
      sets: Object.entries(t.selectedTokenSets || {}).filter(([, v]) => v === "enabled" || v === "source").map(([k]) => k)
    })) : [];
    var fromFolder = (dir) => {
      const sets = {};
      let themes = [];
      const walk = (d, depth) => {
        if (depth > 4) return;
        let names;
        try {
          names = fs.readdirSync(d);
        } catch {
          return;
        }
        for (const n of names) {
          const p = path.join(d, n);
          let st;
          try {
            st = fs.lstatSync(p);
          } catch {
            continue;
          }
          if (st.isSymbolicLink()) continue;
          if (st.isDirectory()) walk(p, depth + 1);
          else if (n === "$themes.json") themes = themesOf(readJson(p));
          else if (n.endsWith(".json") && n !== "$metadata.json") {
            const j = readJson(p);
            if (j !== void 0) sets[path.relative(dir, p).replace(/\.json$/, "").split(path.sep).join("/")] = j;
          }
        }
      };
      walk(dir, 0);
      return { sets, themes };
    };
    var fromFile = (file) => {
      const j = readJson(file);
      if (j === void 0 || typeof j !== "object" || j === null) return void 0;
      if (Array.isArray(j.$themes) || j.$metadata) {
        const sets = {};
        for (const [k, v] of Object.entries(j)) if (!k.startsWith("$")) sets[k] = v;
        return { sets, themes: themesOf(j.$themes) };
      }
      return { sets: { "": j }, themes: [] };
    };
    var inside = (root, p) => {
      const r = path.relative(root, p);
      return r && !r.startsWith("..") && !path.isAbsolute(r);
    };
    var fromOption = (root, tokens) => {
      const p = path.resolve(root, String(tokens));
      if (!inside(root, p) && p !== root) return { error: `The tokens path ${tokens} is outside the project.` };
      if (!fs.existsSync(p)) return { error: `The tokens path ${tokens} was not found.` };
      const read = fs.statSync(p).isDirectory() ? fromFolder(p) : fromFile(p);
      return read ? { source: "option", from: path.relative(root, p) || ".", ...read } : { error: `The tokens file ${tokens} is not JSON.` };
    };
    var search = (root) => {
      let seen = 0;
      let best = null;
      let themed = null;
      const walk = (d, depth) => {
        if (depth > MAX_DEPTH || themed) return;
        let names;
        try {
          names = fs.readdirSync(d);
        } catch {
          return;
        }
        for (const n of names) {
          if (++seen > MAX_ENTRIES || themed) return;
          if (SKIP.has(n) || n.startsWith(".") && n !== ".tokens") continue;
          const p = path.join(d, n);
          let st;
          try {
            st = fs.lstatSync(p);
          } catch {
            continue;
          }
          if (st.isSymbolicLink()) continue;
          if (st.isDirectory()) walk(p, depth + 1);
          else if (n === "$themes.json") themed = d;
          else if (/token/i.test(n) && n.endsWith(".json") && n !== "package.json") {
            const s = score(p);
            if (s >= 3 && (!best || s > best.score)) best = { file: p, score: s };
          }
        }
      };
      walk(root, 0);
      if (themed) return { source: "file", from: path.relative(root, themed), ...fromFolder(themed) };
      if (best) {
        const read = fromFile(best.file);
        if (read) return { source: "file", from: path.relative(root, best.file), ...read };
      }
      return null;
    };
    var TAILWIND_KEYS = ["colors", "spacing", "borderRadius", "fontSize", "fontWeight", "fontFamily", "lineHeight", "letterSpacing", "boxShadow"];
    var fromTailwind = (root) => {
      const file = ["tailwind.config.js", "tailwind.config.cjs", "tailwind.config.mjs"].map((n) => path.join(root, n)).find((p) => fs.existsSync(p));
      if (!file) return null;
      try {
        const req = createRequire(path.join(root, "package.json"));
        const resolveConfig = req("tailwindcss/resolveConfig");
        const mod = req(file);
        const config = mod && mod.default ? mod.default : mod;
        const theme = (resolveConfig.default || resolveConfig)(config).theme || {};
        const picked = {};
        for (const k of TAILWIND_KEYS) if (theme[k]) picked[k] = theme[k];
        return { source: "tailwind", from: path.relative(root, file), sets: { "": JSON.parse(JSON.stringify(picked)) }, themes: [] };
      } catch {
        return null;
      }
    };
    var findTokens2 = (root, option) => {
      const tokens = option && typeof option === "object" && !Array.isArray(option) ? option.tokens : void 0;
      if (typeof tokens === "string" && tokens.trim()) return fromOption(root, tokens.trim());
      return search(root) || fromTailwind(root);
    };
    module2.exports = { findTokens: findTokens2, fromFile, fromFolder, search, fromTailwind };
  }
});

// src/products/design-check/options.ts
var options_exports = {};
__export(options_exports, {
  readConfig: () => readConfig
});
module.exports = __toCommonJS(options_exports);
var import_find = __toESM(require_find(), 1);
var readConfig = (option) => (0, import_find.findTokens)(process.cwd(), option);
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  readConfig
});
