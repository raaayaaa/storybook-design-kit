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

// src/products/accessibility/options.ts
var options_exports = {};
__export(options_exports, {
  readConfig: () => readConfig
});
module.exports = __toCommonJS(options_exports);
var readConfig = (option) => {
  if (typeof option !== "object" || option === null || Array.isArray(option)) return null;
  const n = Number(option.minTextPx);
  return Number.isFinite(n) && n > 0 && n < 100 ? { minTextPx: n } : null;
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  readConfig
});
