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

// src/products/screen-sizes/options.ts
var options_exports = {};
__export(options_exports, {
  atRest: () => atRest,
  cleanWidths: () => cleanWidths,
  onlyStorybookOwn: () => onlyStorybookOwn,
  readConfig: () => readConfig,
  resolveBreakpoints: () => resolveBreakpoints,
  widthsInMedia: () => widthsInMedia
});
module.exports = __toCommonJS(options_exports);

// src/products/screen-sizes/adapter.ts
var STORYBOOK_OWN_SELECTOR = /(^|[\s>+~(])(\.sb-|#storybook-)/;

// src/products/screen-sizes/options.ts
var cleanWidths = (value) => Array.isArray(value) ? [...new Set(value.filter((n) => typeof n === "number" && Number.isFinite(n) && n > 0).map((n) => Math.round(n)))].sort((a, b) => a - b) : [];
var isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var readConfig = (option) => {
  const given = isObject(option) ? option : {};
  return { breakpoints: cleanWidths(given.breakpoints), start: given.start === "desktop" ? "desktop" : "phone" };
};
var resolveBreakpoints = (given) => {
  const fromOption = cleanWidths(given.option);
  if (fromOption.length) return { list: fromOption, source: "option" };
  const fromCss = cleanWidths(given.detected);
  if (fromCss.length) return { list: fromCss, source: "css" };
  return { list: [], source: "none" };
};
var widthsInMedia = (conditions) => {
  const found = [];
  const unit = (n, u) => Number(n) * (u === "px" ? 1 : 16);
  for (const text of conditions) {
    for (const m of text.matchAll(/(min|max)-width\s*:\s*([\d.]+)(px|em|rem)/g)) {
      const v = unit(m[2], m[3]);
      found.push(m[1] === "max" ? Math.ceil(v + 0.01) : v);
    }
    for (const m of text.matchAll(/width\s*(>=|>|<=|<)\s*([\d.]+)(px|em|rem)/g)) {
      const v = unit(m[2], m[3]);
      found.push(m[1] === "<=" || m[1] === ">" ? Math.ceil(v + 0.01) : v);
    }
  }
  return cleanWidths(found.filter((n) => n >= 200 && n <= 4e3)).filter((n, i, all) => n - (all[i - 1] ?? 0) > 1);
};
var onlyStorybookOwn = (selectors) => selectors.length > 0 && selectors.every((sel) => sel.split(",").every((part) => STORYBOOK_OWN_SELECTOR.test(part.trim())));
var atRest = (selector) => selector.replace(/(?<!\\)(::[\w-]+(\([^)]*\))?|:(before|after|hover|focus|focus-visible|focus-within|active|visited|target|checked|disabled|enabled|open|placeholder-shown)(?![\w-]))/g, ":is(*)");
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  atRest,
  cleanWidths,
  onlyStorybookOwn,
  readConfig,
  resolveBreakpoints,
  widthsInMedia
});
