"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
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
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/products/journey/options.ts
var options_exports = {};
__export(options_exports, {
  ENTRIES_DIR: () => ENTRIES_DIR,
  ENTRIES_FILE: () => ENTRIES_FILE,
  ENTRIES_GLOB: () => ENTRIES_GLOB,
  PUBLISHED_DIR: () => PUBLISHED_DIR,
  ensureEntries: () => ensureEntries
});
module.exports = __toCommonJS(options_exports);

// src/products/journey/node/entries.mjs
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");
var ENTRIES_DIR = "design";
var ENTRIES_FILE = "journeys.stories.js";
var ALONE_FILE = "journeys-alone.stories.js";
var ENTRIES_GLOB = "journeys*.stories.js";
var exportName = (id, taken) => {
  const base = `j_${id.replace(/[^\p{ID_Continue}$]/gu, "_")}`;
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base}_${n}`;
  taken.add(name);
  return name;
};
var MARK = "// Written by the design kit (Journeys)";
var entriesText = (journeys, title = "Journeys", all = true) => {
  const taken = /* @__PURE__ */ new Set(["AllJourneys"]);
  return [
    `${MARK} from the app's code: one side-menu entry per journey. Rewritten when the journeys change; don't edit.`,
    `export default { title: ${JSON.stringify(title)}, tags: ['kind:map', '!autodocs', '!test', '!manifest'] };`,
    ...all ? ["export const AllJourneys = { name: 'All journeys', render: () => null };"] : [],
    ...journeys.map(
      (j) => `export const ${exportName(j.id, taken)} = { name: ${JSON.stringify(j.title)}, tags: [${JSON.stringify(`journey:${j.id}`)}], render: () => null };`
    ),
    ""
  ].join("\n");
};
var fileOf = (root) => (0, import_node_path.join)(root, ENTRIES_DIR, ENTRIES_FILE);
var write = (file, text) => {
  try {
    const now = (0, import_node_fs.existsSync)(file) ? (0, import_node_fs.readFileSync)(file, "utf8") : null;
    if (now === text || now && !now.startsWith(MARK)) return false;
    (0, import_node_fs.mkdirSync)((0, import_node_path.dirname)(file), { recursive: true });
    (0, import_node_fs.writeFileSync)(file, text);
    return true;
  } catch (e) {
    console.warn(`[storybook-design-kit] Journeys could not write ${file}: ${e?.message ?? e}`);
    return false;
  }
};
var writeEntries = (root, journeys) => {
  const alone = journeys.filter((j) => (j.pages?.length ?? 0) === 1 && !j.jumps?.length);
  const a = write(fileOf(root), entriesText(journeys.filter((j) => !alone.includes(j))));
  const b = write((0, import_node_path.join)(root, ENTRIES_DIR, ALONE_FILE), entriesText(alone, "Journeys: not linked yet", false));
  return a || b;
};
var ensureEntries = (root) => {
  if (!(0, import_node_fs.existsSync)(fileOf(root))) writeEntries(root, []);
};

// src/products/journey/shared.ts
var PUBLISHED_DIR = "design-kit-journeys";
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  ENTRIES_DIR,
  ENTRIES_FILE,
  ENTRIES_GLOB,
  PUBLISHED_DIR,
  ensureEntries
});
