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

// src/products/review-mode/options.ts
var options_exports = {};
__export(options_exports, {
  DEFAULT_TAGS: () => DEFAULT_TAGS,
  isWip: () => isWip,
  readConfig: () => readConfig
});
module.exports = __toCommonJS(options_exports);
var DEFAULT_TAGS = ["wip"];
var clean = (value) => Array.isArray(value) ? [...new Set(value.filter((t) => typeof t === "string").map((t) => t.trim()).filter(Boolean))] : [];
var isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var readConfig = (option) => {
  const given = isObject(option) ? option : {};
  const tags = clean(given.tags);
  return { tags: tags.length > 0 ? tags : [...DEFAULT_TAGS], keepTags: clean(given.keepTags) };
};
var isWip = (storyTags, config) => {
  if (!storyTags || storyTags.length === 0) return false;
  if (storyTags.some((t) => config.keepTags.includes(t))) return false;
  return storyTags.some((t) => config.tags.includes(t));
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  DEFAULT_TAGS,
  isWip,
  readConfig
});
