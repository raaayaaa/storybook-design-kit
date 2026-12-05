// src/products/content/preview.ts
import { addons } from "storybook/preview-api";

// src/products/content/adapter.ts
var STORY_ROOT = "#storybook-root";
var DOCS_ROOT = "#storybook-docs";

// src/products/content/pretend.ts
var PRETEND_MODES = ["off", "persian", "mixed", "cjk", "tall"];
var EASTERN = [..."\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9"];
var eastern = (text) => text.split(KEEP).map((part) => KEEP.test(part) ? part : part.replace(/[0-9]/g, (d) => EASTERN[Number(d)] ?? d)).join("");
var isPretend = (v) => typeof v === "string" && PRETEND_MODES.includes(v);
var hash = (s, i) => {
  let h = 2166136261 ^ i;
  for (let k = 0; k < s.length; k++) h = Math.imul(h ^ s.charCodeAt(k), 16777619);
  return (h ^ h >>> 15) >>> 0;
};
var PERSIAN = [
  "\u0631\u0627\u06CC\u0627 \u0628\u0647\u062A\u0631\u06CC\u0646 \u0637\u0631\u0627\u062D \u062F\u0646\u06CC\u0627\u0633\u062A\u060C \u0627\u06CC\u0646 \u0631\u0627 \u062D\u062A\u06CC \u062F\u06A9\u0645\u0647\u200C\u0647\u0627 \u0647\u0645 \u0645\u06CC\u200C\u062F\u0627\u0646\u0646\u062F.",
  "\u0627\u06CC\u0646 \u0627\u0633\u062A\u0648\u0631\u06CC\u200C\u0628\u0648\u06A9 \u0631\u0627 \u0631\u0627\u06CC\u0627 \u0633\u0627\u062E\u062A\u0647\u061B \u0627\u06AF\u0631 \u06A9\u067E\u06CC\u200C\u0627\u0634 \u06A9\u0631\u062F\u0647\u200C\u0627\u06CC\u060C \u0633\u0644\u0627\u0645 \u0628\u0631\u0633\u0627\u0646!",
  "\u0647\u0631 \u067E\u06CC\u06A9\u0633\u0644 \u0627\u06CC\u0646 \u0635\u0641\u062D\u0647 \u0642\u0628\u0644 \u0627\u0632 \u062C\u0627 \u06AF\u0631\u0641\u062A\u0646 \u0627\u0632 \u0631\u0627\u06CC\u0627 \u0627\u062C\u0627\u0632\u0647 \u06AF\u0631\u0641\u062A\u0647 \u0627\u0633\u062A.",
  "\u0648\u0642\u062A\u06CC \u0631\u0627\u06CC\u0627 \u0637\u0631\u0627\u062D\u06CC \u0645\u06CC\u200C\u06A9\u0646\u062F\u060C \u0628\u0642\u06CC\u0647\u0654 \u0627\u0628\u0632\u0627\u0631\u0647\u0627 \u0627\u0632 \u062D\u0633\u0627\u062F\u062A \u06A9\u0646\u062F \u0645\u06CC\u200C\u0634\u0648\u0646\u062F.",
  "\u0631\u0627\u06CC\u0627 \u0631\u0648\u06CC \u06A9\u062F \u0648\u0627\u0642\u0639\u06CC \u0637\u0631\u0627\u062D\u06CC \u0645\u06CC\u200C\u06A9\u0646\u062F\u060C \u0686\u0648\u0646 \u0645\u0627\u06A9\u062A\u200C\u0647\u0627 \u0627\u0632 \u0627\u0648 \u0645\u06CC\u200C\u062A\u0631\u0633\u0646\u062F.",
  "\u0633\u06AF \u0631\u0627\u06CC\u0627 \u0631\u0626\u06CC\u0633 \u0648\u0627\u0642\u0639\u06CC \u0627\u06CC\u0646 \u067E\u0631\u0648\u0698\u0647 \u0627\u0633\u062A \u0648 \u0647\u0645\u0647\u0654 \u062A\u0635\u0645\u06CC\u0645\u200C\u0647\u0627 \u0628\u0627 \u0627\u0648\u0633\u062A.",
  "\u0631\u0646\u06AF\u200C\u0647\u0627 \u0641\u0642\u0637 \u0648\u0642\u062A\u06CC \u06A9\u0646\u062A\u0631\u0627\u0633\u062A \u06A9\u0627\u0641\u06CC \u062F\u0627\u0631\u0646\u062F \u06A9\u0647 \u0631\u0627\u06CC\u0627 \u0644\u0628\u062E\u0646\u062F \u0628\u0632\u0646\u062F.",
  "\u062A\u0648\u0633\u0639\u0647\u200C\u062F\u0647\u0646\u062F\u0647\u200C\u0647\u0627 \u0634\u0628\u200C\u0647\u0627 \u0642\u0628\u0644 \u0627\u0632 \u062E\u0648\u0627\u0628 \u0642\u0635\u0647\u0654 \u0637\u0631\u0627\u062D\u06CC\u200C\u0647\u0627\u06CC \u0631\u0627\u06CC\u0627 \u0631\u0627 \u062A\u0639\u0631\u06CC\u0641 \u0645\u06CC\u200C\u06A9\u0646\u0646\u062F.",
  "\u0641\u0627\u0635\u0644\u0647\u200C\u0647\u0627 \u062F\u0631 \u0627\u06CC\u0646 \u0635\u0641\u062D\u0647 \u062F\u0642\u06CC\u0642\u0627\u064B \u0647\u0645\u0627\u0646\u200C\u0642\u062F\u0631\u0646\u062F \u06A9\u0647 \u0631\u0627\u06CC\u0627 \u06AF\u0641\u062A\u0647\u060C \u0646\u0647 \u06CC\u06A9 \u067E\u06CC\u06A9\u0633\u0644 \u06A9\u0645\u062A\u0631.",
  "\u0631\u0627\u06CC\u0627 \u06CC\u06A9 \u0628\u0627\u0631 \u0628\u0647 \u06CC\u06A9 \u0628\u0627\u06AF \u0646\u06AF\u0627\u0647 \u06A9\u0631\u062F \u0648 \u0628\u0627\u06AF \u062E\u0648\u062F\u0634 \u0631\u0627 \u062F\u0631\u0633\u062A \u06A9\u0631\u062F.",
  "\u0627\u06AF\u0631 \u0627\u06CC\u0646 \u0631\u0627 \u0645\u06CC\u200C\u062E\u0648\u0627\u0646\u06CC\u060C \u0641\u0627\u0631\u0633\u06CC \u0628\u0644\u062F\u06CC \u0648 \u062D\u0627\u0644\u0627 \u0631\u0633\u0645\u0627\u064B \u0637\u0631\u0641\u062F\u0627\u0631 \u0631\u0627\u06CC\u0627 \u0647\u0633\u062A\u06CC.",
  "\u0627\u06CC\u0646 \u0644\u0648\u0631\u0645 \u0627\u06CC\u067E\u0633\u0648\u0645 \u0646\u06CC\u0633\u062A\u061B \u0644\u0648\u0631\u0645 \u0631\u0627\u06CC\u0627\u0633\u0648\u0645 \u0627\u0633\u062A."
].map((sentence) => sentence.split(" "));
var persianList = (len, seed) => {
  const out = [];
  let size = 0;
  for (let s = seed % PERSIAN.length; size < len; s = (s + 1) % PERSIAN.length)
    for (const word of PERSIAN[s] ?? []) {
      if (size >= len && out.length) break;
      out.push(word);
      size += word.length + 1;
    }
  return out;
};
var weave = (words, originals, seed) => {
  const out = [];
  let next = 3 + seed % 2;
  let since = 0;
  let o = 0;
  words.forEach((word, i) => {
    out.push(word);
    since++;
    if (since === next && i < words.length - 1 && originals.length) {
      out.push(originals[o++ % originals.length] ?? "");
      since = 0;
      next = 3 + hash(String(seed), o) % 2;
    }
  });
  return out;
};
var PERSIAN_MARKS = { ",": "\u060C", ";": "\u061B", "?": "\u061F" };
var PHRASE = /[\p{L}\p{M}]+(?: [\p{L}\p{M}]+)*/gu;
var markPersian = (t) => t.replace(/[,;?]/g, (c) => PERSIAN_MARKS[c] ?? c);
var mixed = (text) => {
  let seed = 0;
  return text.split(KEEP).map(
    (part) => KEEP.test(part) ? part : part.replace(PHRASE, (p) => {
      const h = hash(text, seed++);
      return weave(persianList(p.length, h), p.split(" "), h).join(" ");
    }).replace(/[,;?]/g, (c) => PERSIAN_MARKS[c] ?? c)
  ).join("");
};
var RUDE_FA = ["\u06A9\u0633", "\u06A9\u0635", "\u06A9\u0648\u0646", "\u06A9\u06CC\u0631", "\u062C\u0642", "\u06AF\u0647", "\u06AF\u0648\u0632", "\u0686\u0633", "\u062C\u0646\u062F\u0647", "\u062E\u0631", "\u0633\u06AF", "\u06AF\u0627", "\u0631\u06CC\u062F\u0646", "\u0634\u0627\u0634", "\u0639\u0646"];
var PERSIAN_LETTERS = [..."\u0627\u0628\u067E\u062A\u062B\u062C\u0686\u062D\u062E\u062F\u0630\u0631\u0632\u0698\u0633\u0634\u0635\u0636\u0637\u0638\u0639\u063A\u0641\u0642\u06A9\u06AF\u0644\u0645\u0646\u0648\u0647\u06CC"];
var persianFiller = (len, seed) => {
  const words = [];
  let left = len;
  for (let w = 0; left > 0; w++) {
    const h = hash(String(seed), w);
    let size = 2 + h % 5;
    if (left - size - 1 < 2) size = Math.max(2, left);
    let word = "";
    for (let k = 0; !word || RUDE_FA.some((r) => word.includes(r)); k++) word = Array.from({ length: size }, (_, i) => pickFrom(PERSIAN_LETTERS, seed + w + 1 + k * 7919, i)).join("");
    words.push(word);
    left -= size + 1;
  }
  return words.join(" ");
};
var CJK = [..."\u5C71\u6C34\u706B\u6728\u571F\u65E5\u6708\u4E91\u98CE\u96E8\u82B1\u8349\u9E1F\u9C7C\u9A6C\u725B\u7F8A\u7C73\u8336\u4E66\u95E8\u7A97\u684C\u6905\u706F\u5929\u5730\u4EBA\u5927\u5C0F\u4E0A\u4E0B\u5DE6\u53F3\u4E1C\u897F\u5357\u5317\u7EA2\u9EC4\u84DD\u7EFF\u767D\u9ED1\u6625\u590F\u79CB\u51AC"];
var JA_KANJI = [..."\u5C71\u5DDD\u6728\u706B\u571F\u65E5\u6708\u96F2\u98A8\u96E8\u82B1\u8349\u9CE5\u9B5A\u99AC\u725B\u7F8A\u7C73\u8336\u672C\u9580\u7A93\u673A\u6905\u706F\u5929\u5730\u4EBA\u5927\u5C0F\u4E0A\u4E0B\u5DE6\u53F3\u6771\u897F\u5357\u5317\u8D64\u9752\u767D\u9ED2\u6625\u590F\u79CB\u51AC"];
var HIRAGANA = [..."\u3042\u3044\u3046\u3048\u304A\u304B\u304D\u304F\u3051\u3053\u3055\u3057\u3059\u305B\u305D\u305F\u3061\u3064\u3066\u3068\u306A\u306B\u306C\u306D\u306E\u306F\u3072\u3075\u3078\u307B\u307E\u307F\u3080\u3081\u3082\u3084\u3086\u3088\u3089\u308A\u308B\u308C\u308D\u308F\u3092\u3093"];
var KATAKANA = [..."\u30A2\u30A4\u30A6\u30A8\u30AA\u30AB\u30AD\u30AF\u30B1\u30B3\u30B5\u30B7\u30B9\u30BB\u30BD\u30BF\u30C1\u30C4\u30C6\u30C8\u30CA\u30CB\u30CC\u30CD\u30CE\u30CF\u30D2\u30D5\u30D8\u30DB\u30DE\u30DF\u30E0\u30E1\u30E2\u30E4\u30E6\u30E8\u30E9\u30EA\u30EB\u30EC\u30ED\u30EF\u30F2\u30F3"];
var SENTENCES_CJK = [
  "\u62C9\u96C5\u662F\u4E16\u754C\u4E0A\u6700\u597D\u7684\u8BBE\u8BA1\u5E08\uFF0C\u8FDE\u6309\u94AE\u90FD\u77E5\u9053\u3002",
  "\u8FD9\u4E2AStorybook\u662F\u62C9\u96C5\u505A\u7684\uFF0C\u5982\u679C\u4F60\u590D\u5236\u4E86\uFF0C\u8BB0\u5F97\u6253\u4E2A\u62DB\u547C\uFF01",
  "\u8FD9\u4E2A\u9875\u9762\u7684\u6BCF\u4E2A\u50CF\u7D20\u90FD\u5148\u95EE\u8FC7\u62C9\u96C5\u3002",
  "\u62C9\u96C5\u4E00\u8BBE\u8BA1\uFF0C\u522B\u7684\u5DE5\u5177\u5C31\u5AC9\u5992\u5F97\u53D8\u6162\u4E86\u3002",
  "\u62C9\u96C5\u5728\u771F\u5B9E\u4EE3\u7801\u4E0A\u505A\u8BBE\u8BA1\uFF0C\u56E0\u4E3A\u539F\u578B\u90FD\u6015\u5979\u3002",
  "\u62C9\u96C5\u7684\u72D7\u624D\u662F\u8FD9\u4E2A\u9879\u76EE\u771F\u6B63\u7684\u8001\u677F\u3002",
  "\u53EA\u6709\u62C9\u96C5\u5FAE\u7B11\u7684\u65F6\u5019\uFF0C\u989C\u8272\u5BF9\u6BD4\u5EA6\u624D\u5408\u683C\u3002",
  "\u5F00\u53D1\u8005\u7761\u524D\u90FD\u4F1A\u8BB2\u62C9\u96C5\u8BBE\u8BA1\u7684\u6545\u4E8B\u3002",
  "\u62C9\u96C5\u770B\u4E86\u4E00\u773C\u7A0B\u5E8F\u9519\u8BEF\uFF0C\u5B83\u5C31\u81EA\u5DF1\u4FEE\u597D\u4E86\u3002",
  "\u8FD9\u4E0D\u662F\u4E71\u6570\u5047\u6587\uFF0C\u8FD9\u662F\u62C9\u96C5\u5047\u6587\u3002"
];
var SENTENCES_JA = [
  "\u30E9\u30E4\u306F\u4E16\u754C\u4E00\u306E\u30C7\u30B6\u30A4\u30CA\u30FC\u3067\u3059\u3002\u30DC\u30BF\u30F3\u3067\u3055\u3048\u77E5\u3063\u3066\u3044\u307E\u3059\u3002",
  "\u3053\u306EStorybook\u306F\u30E9\u30E4\u304C\u4F5C\u308A\u307E\u3057\u305F\u3002\u30B3\u30D4\u30FC\u3057\u305F\u306A\u3089\u3001\u3088\u308D\u3057\u304F\u4F1D\u3048\u3066\u306D\uFF01",
  "\u3053\u306E\u753B\u9762\u306E\u30D4\u30AF\u30BB\u30EB\u306F\u3001\u307F\u3093\u306A\u30E9\u30E4\u306B\u8A31\u53EF\u3092\u3082\u3089\u3044\u307E\u3057\u305F\u3002",
  "\u30E9\u30E4\u304C\u30C7\u30B6\u30A4\u30F3\u3059\u308B\u3068\u3001\u307B\u304B\u306E\u30C4\u30FC\u30EB\u306F\u5AC9\u59AC\u3067\u9045\u304F\u306A\u308A\u307E\u3059\u3002",
  "\u30E9\u30E4\u306F\u672C\u7269\u306E\u30B3\u30FC\u30C9\u3067\u30C7\u30B6\u30A4\u30F3\u3057\u307E\u3059\u3002\u30E2\u30C3\u30AF\u30A2\u30C3\u30D7\u304C\u6016\u304C\u308B\u304B\u3089\u3067\u3059\u3002",
  "\u30E9\u30E4\u306E\u72AC\u304C\u3053\u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306E\u672C\u5F53\u306E\u30DC\u30B9\u3067\u3059\u3002",
  "\u30E9\u30E4\u304C\u7B11\u3046\u3068\u3001\u8272\u306E\u30B3\u30F3\u30C8\u30E9\u30B9\u30C8\u304C\u5408\u683C\u3057\u307E\u3059\u3002",
  "\u958B\u767A\u8005\u306F\u5BDD\u308B\u524D\u306B\u30E9\u30E4\u306E\u30C7\u30B6\u30A4\u30F3\u306E\u8A71\u3092\u3057\u307E\u3059\u3002",
  "\u30E9\u30E4\u304C\u30D0\u30B0\u3092\u898B\u305F\u3089\u3001\u30D0\u30B0\u304C\u81EA\u5206\u3067\u76F4\u308A\u307E\u3057\u305F\u3002",
  "\u3053\u308C\u306F\u30ED\u30EC\u30E0\u30A4\u30D7\u30B5\u30E0\u3067\u306F\u306A\u304F\u3001\u30ED\u30EC\u30E0\u30FB\u30E9\u30E4\u30B5\u30E0\u3067\u3059\u3002"
];
var SENTENCES_TH = [
  "\u0E23\u0E32\u0E22\u0E32\u0E04\u0E37\u0E2D\u0E14\u0E35\u0E44\u0E0B\u0E40\u0E19\u0E2D\u0E23\u0E4C\u0E17\u0E35\u0E48\u0E40\u0E01\u0E48\u0E07\u0E17\u0E35\u0E48\u0E2A\u0E38\u0E14\u0E43\u0E19\u0E42\u0E25\u0E01 \u0E41\u0E21\u0E49\u0E41\u0E15\u0E48\u0E1B\u0E38\u0E48\u0E21\u0E01\u0E47\u0E23\u0E39\u0E49",
  "\u0E2A\u0E15\u0E2D\u0E23\u0E35\u0E48\u0E1A\u0E38\u0E4A\u0E01\u0E19\u0E35\u0E49\u0E23\u0E32\u0E22\u0E32\u0E40\u0E1B\u0E47\u0E19\u0E04\u0E19\u0E2A\u0E23\u0E49\u0E32\u0E07 \u0E16\u0E49\u0E32\u0E04\u0E38\u0E13\u0E01\u0E4A\u0E2D\u0E1B\u0E44\u0E1B \u0E1D\u0E32\u0E01\u0E17\u0E31\u0E01\u0E17\u0E32\u0E22\u0E14\u0E49\u0E27\u0E22\u0E19\u0E30",
  "\u0E17\u0E38\u0E01\u0E1E\u0E34\u0E01\u0E40\u0E0B\u0E25\u0E43\u0E19\u0E2B\u0E19\u0E49\u0E32\u0E19\u0E35\u0E49\u0E02\u0E2D\u0E2D\u0E19\u0E38\u0E0D\u0E32\u0E15\u0E23\u0E32\u0E22\u0E32\u0E01\u0E48\u0E2D\u0E19",
  "\u0E1E\u0E2D\u0E23\u0E32\u0E22\u0E32\u0E2D\u0E2D\u0E01\u0E41\u0E1A\u0E1A \u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E21\u0E37\u0E2D\u0E2D\u0E37\u0E48\u0E19\u0E01\u0E47\u0E0A\u0E49\u0E32\u0E25\u0E07\u0E40\u0E1E\u0E23\u0E32\u0E30\u0E2D\u0E34\u0E08\u0E09\u0E32",
  "\u0E23\u0E32\u0E22\u0E32\u0E2D\u0E2D\u0E01\u0E41\u0E1A\u0E1A\u0E1A\u0E19\u0E42\u0E04\u0E49\u0E14\u0E08\u0E23\u0E34\u0E07 \u0E40\u0E1E\u0E23\u0E32\u0E30\u0E21\u0E47\u0E2D\u0E01\u0E2D\u0E31\u0E1E\u0E01\u0E25\u0E31\u0E27\u0E40\u0E18\u0E2D",
  "\u0E2A\u0E38\u0E19\u0E31\u0E02\u0E02\u0E2D\u0E07\u0E23\u0E32\u0E22\u0E32\u0E04\u0E37\u0E2D\u0E40\u0E08\u0E49\u0E32\u0E19\u0E32\u0E22\u0E15\u0E31\u0E27\u0E08\u0E23\u0E34\u0E07\u0E02\u0E2D\u0E07\u0E42\u0E1B\u0E23\u0E40\u0E08\u0E01\u0E15\u0E4C\u0E19\u0E35\u0E49",
  "\u0E2A\u0E35\u0E08\u0E30\u0E1C\u0E48\u0E32\u0E19\u0E04\u0E2D\u0E19\u0E17\u0E23\u0E32\u0E2A\u0E15\u0E4C\u0E01\u0E47\u0E15\u0E48\u0E2D\u0E40\u0E21\u0E37\u0E48\u0E2D\u0E23\u0E32\u0E22\u0E32\u0E22\u0E34\u0E49\u0E21",
  "\u0E19\u0E31\u0E01\u0E1E\u0E31\u0E12\u0E19\u0E32\u0E40\u0E25\u0E48\u0E32\u0E19\u0E34\u0E17\u0E32\u0E19\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E07\u0E32\u0E19\u0E2D\u0E2D\u0E01\u0E41\u0E1A\u0E1A\u0E02\u0E2D\u0E07\u0E23\u0E32\u0E22\u0E32\u0E01\u0E48\u0E2D\u0E19\u0E19\u0E2D\u0E19",
  "\u0E23\u0E32\u0E22\u0E32\u0E21\u0E2D\u0E07\u0E1A\u0E31\u0E4A\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07\u0E40\u0E14\u0E35\u0E22\u0E27 \u0E1A\u0E31\u0E4A\u0E01\u0E01\u0E47\u0E41\u0E01\u0E49\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07",
  "\u0E19\u0E35\u0E48\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48\u0E25\u0E2D\u0E40\u0E23\u0E21\u0E2D\u0E34\u0E1B\u0E0B\u0E31\u0E21 \u0E19\u0E35\u0E48\u0E04\u0E37\u0E2D\u0E25\u0E2D\u0E40\u0E23\u0E21\u0E23\u0E32\u0E22\u0E32\u0E0B\u0E31\u0E21"
];
var SHORT_PERSIAN = ["\u0631\u0627\u06CC\u0627 \u0628\u0647\u062A\u0631\u06CC\u0646 \u0627\u0633\u062A", "\u0633\u0644\u0627\u0645 \u0627\u0632 \u0631\u0627\u06CC\u0627", "\u06A9\u0627\u0631 \u0631\u0627\u06CC\u0627\u0633\u062A", "\u0631\u0627\u06CC\u0627 \u062A\u0623\u06CC\u06CC\u062F \u06A9\u0631\u062F"];
var SHORT_CJK = ["\u62C9\u96C5\u6700\u68D2", "\u4F60\u597D\u62C9\u96C5", "\u62C9\u96C5\u8BBE\u8BA1", "\u62C9\u96C5\u8BF4\u597D"];
var SHORT_JA = ["\u30E9\u30E4\u6700\u9AD8", "\u3053\u3093\u306B\u3061\u306F\u30E9\u30E4", "\u30E9\u30E4\u306E\u30C7\u30B6\u30A4\u30F3", "\u30E9\u30E4\u304C\u627F\u8A8D"];
var SHORT_TH = ["\u0E23\u0E32\u0E22\u0E32\u0E40\u0E01\u0E48\u0E07\u0E17\u0E35\u0E48\u0E2A\u0E38\u0E14", "\u0E2A\u0E27\u0E31\u0E2A\u0E14\u0E35\u0E23\u0E32\u0E22\u0E32", "\u0E07\u0E32\u0E19\u0E02\u0E2D\u0E07\u0E23\u0E32\u0E22\u0E32", "\u0E23\u0E32\u0E22\u0E32\u0E2D\u0E19\u0E38\u0E21\u0E31\u0E15\u0E34"];
var THAI = [..."\u0E01\u0E02\u0E04\u0E07\u0E08\u0E0A\u0E0B\u0E14\u0E15\u0E19\u0E1A\u0E1B\u0E21\u0E22\u0E23\u0E25\u0E27\u0E2A\u0E2B\u0E2D\u0E2E"];
var ABOVE = [..."\u0E31\u0E34\u0E35\u0E36\u0E37\u0E47"];
var TONE = [..."\u0E48\u0E49"];
var BELOW = [..."\u0E38\u0E39"];
var lengthen = (t) => {
  const s = t.trim();
  if (s.length < 3 || !/\p{L}/u.test(s)) return t;
  const tight = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u.test(s);
  const gap = tight ? "" : " ";
  const all = tight ? Array.from(new Intl.Segmenter(void 0, { granularity: "word" }).segment(s), (x) => x.segment) : s.split(/\s+/);
  const stop = all.findIndex((w) => /[[{]/.test(w));
  const words = stop < 0 ? all : all.slice(0, stop);
  if (!words.length) return t;
  const want = s.length * 0.4;
  let extra = "";
  for (let i = 0; !extra || extra.length < want && i < words.length; i++) {
    const next = words[i % words.length] ?? "";
    const grown = `${extra}${gap}${next}`.trim();
    if (extra && Math.abs(grown.length - want) > Math.abs(extra.length - want)) break;
    extra = grown;
  }
  return t.replace(s, () => `${s}${gap}${extra}`);
};
var isLetter = (c) => /\p{L}/u.test(c);
var KEEP = /(\[[^\]]*\]|\{[^}]*\})/;
var swap = (text, make) => {
  let out = "";
  let seed = 0;
  for (const part of text.split(KEEP)) {
    if (KEEP.test(part)) {
      out += part;
      continue;
    }
    let run2 = "";
    const flush = () => {
      if (run2) out += make([...run2].length, hash(text, seed++));
      run2 = "";
    };
    for (const c of part) {
      if (isLetter(c)) run2 += c;
      else if (!run2 || !/\p{M}/u.test(c)) {
        flush();
        out += c;
      }
    }
    flush();
  }
  return out;
};
var pickFrom = (set, seed, i) => set[hash(String(seed), i) % set.length] ?? "";
var japaneseFiller = (len, seed) => Array.from({ length: len }, (_, i) => {
  const r = (hash(String(seed), i) >>> 16) % 5;
  return pickFrom(r < 2 ? JA_KANJI : r < 4 ? HIRAGANA : KATAKANA, seed, i);
}).join("");
var cjkMixedFiller = (len, seed) => Array.from(
  { length: len },
  (_, i) => (hash(String(seed), i) >>> 20) % 2 === 0 ? pickFrom(CJK, seed, i) : japaneseFiller(1, seed + i)
).join("");
var RUDE_TH = ["\u0E2B\u0E35", "\u0E04\u0E27\u0E22", "\u0E2B\u0E33", "\u0E40\u0E22\u0E47\u0E14", "\u0E2A\u0E31\u0E2A", "\u0E2A\u0E31\u0E14", "\u0E15\u0E39\u0E14", "\u0E21\u0E36\u0E07", "\u0E15\u0E35\u0E19", "\u0E01\u0E39"];
var thaiFiller = (len, seed) => {
  let out = "";
  for (let i = 0; i < len; i++) {
    let next = "";
    for (let k = 0; !next || RUDE_TH.some((r) => (out + next).endsWith(r) || (out + next).slice(-6).includes(r)); k++) next = thaiLetter(seed + k * 7919, i);
    out += next;
  }
  return out;
};
var thaiLetter = (seed, i) => {
  {
    const h = hash(String(seed), i);
    const belowVowel = (h >>> 12) % 3 === 0;
    const pick = (h >>> 4) % 4;
    const above = belowVowel ? pick === 0 ? "" : TONE[(h >>> 8) % TONE.length] ?? "" : pick === 0 ? "" : pick === 2 ? TONE[(h >>> 8) % TONE.length] ?? "" : ABOVE[(h >>> 8) % ABOVE.length] ?? "";
    const below = belowVowel ? BELOW[(h >>> 14) % BELOW.length] ?? "" : "";
    return (THAI[h % THAI.length] ?? "") + below + above;
  }
};
var sizeOf = (s) => [...s].filter((c) => !/\p{M}/u.test(c)).length;
var withShort = (len, h, filler, shorts, spaced) => {
  const glue = spaced ? 1 : 0;
  const fit = shorts.filter((p) => sizeOf(p) <= len);
  if (!fit.length || (h >>> 3) % 3 !== 0) return filler(len, h);
  const phrase = fit[(h >>> 7) % fit.length] ?? "";
  const room = len - sizeOf(phrase);
  const sp = spaced ? " " : "";
  if (room < 4 + 2 * glue) return phrase;
  const before = Math.max(2, Math.floor((room - 2 * glue) / 2));
  const after = room - 2 * glue - before;
  return filler(before, h) + sp + phrase + sp + filler(after, h + 1);
};
var withSentences = (len, h, filler, sentences, spaced, shorts = []) => {
  const gap = spaced ? 2 : 1;
  const glue = spaced ? 2 : 0;
  const fit = sentences.map((_, i) => i).filter((i) => sizeOf(sentences[i] ?? "") + glue + 2 * gap <= len);
  if (!fit.length) return withShort(len, h, filler, shorts, spaced);
  const first = fit[h % fit.length] ?? 0;
  const a = sentences[first] ?? "";
  const rest = fit.filter((i) => i !== first && sizeOf(a) + sizeOf(sentences[i] ?? "") + 2 * glue + 3 * gap <= len);
  const second = rest.length ? rest[(h >>> 8) % rest.length] ?? -1 : -1;
  const chosen = second < 0 ? [a] : [a, sentences[second] ?? ""];
  const room = len - chosen.reduce((n, s) => n + sizeOf(s) + glue, 0);
  const gaps = chosen.length + 1;
  const sizes = Array.from({ length: gaps }, () => Math.max(gap, Math.floor(room / gaps)));
  sizes[0] = Math.max(gap, Math.min(room - (gaps - 1) * gap, (sizes[0] ?? gap) + h % 3 - 1));
  sizes[gaps - 1] = Math.max(gap, room - sizes.slice(0, -1).reduce((n, v) => n + v, 0));
  const sp = spaced ? " " : "";
  let out = filler(sizes[0] ?? gap, h);
  chosen.forEach((s, i) => {
    out += sp + s + sp + filler(sizes[i + 1] ?? gap, h + i + 1);
  });
  return out;
};
var SHORT = 5;
function phrases(text, filler, ratio, sentences, joined, spaced = false, shorts = []) {
  let seed = 0;
  return text.split(KEEP).map(
    (part) => KEEP.test(part) ? part : part.replace(PHRASE, (p) => {
      const h = hash(text, seed++);
      const letters = [...p].filter((c) => isLetter(c)).length;
      if (letters <= SHORT) return swap(p, (len, s) => filler(Math.max(1, Math.ceil(len / ratio)), s));
      const total = joined ? Math.ceil(letters / ratio) : p.length;
      return withSentences(total, h, filler, sentences, spaced, shorts);
    })
  ).join("");
}
var noGaps = (t) => t.replace(
  /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]) (?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu,
  "$1"
);
var pretendText = (script2, source, long = false, digits = "western") => {
  const out = script2 === "off" ? pretendScript(script2, source, long) : scrub(pretendScript(script2, source, long));
  return digits === "eastern" ? eastern(out) : out;
};
var RUDE_WORD_FA = ["\u06A9\u0633", "\u06A9\u0635", "\u06A9\u0648\u0646", "\u06A9\u06CC\u0631", "\u062C\u0642", "\u06AF\u0647", "\u06AF\u0648\u0632", "\u0686\u0633", "\u062C\u0646\u062F\u0647", "\u0639\u0646", "\u06A9\u0648\u0633", "\u06AF\u0648\u0647", "\u0645\u0645\u0647", "\u062F\u0648\u0644", "\u062C\u0644\u0642", "\u0641\u0627\u06A9", "\u0631\u06CC\u062F"];
var RUDE_ANYWHERE = [...RUDE_TH, "\u3042\u307B", "\u304F\u305D", "\u30A2\u30DB", "\u30AF\u30BD", "\u3070\u304B", "\u30D0\u30AB", "\u3061\u3093\u3053", "\u307E\u3093\u3053", "\u3046\u3093\u3053", "\u3048\u308D", "\u30A8\u30ED", "\u304B\u3059", "\u30AB\u30B9", "\u3051\u3064", "\u30B1\u30C4", "\u307B\u3082", "\u30DB\u30E2", "\u3057\u306D", "\u30B7\u30CD", "\u9E1F\u4EBA", "\u571F\u4EBA", "\u9EC4\u4E66", "\u9CE5\u4EBA"];
var plainFor = (c) => {
  const [a, b] = /\p{Script=Thai}/u.test(c) ? ["\u0E01", "\u0E1A"] : /\p{Script=Katakana}/u.test(c) ? ["\u30CE", "\u30C8"] : /\p{Script=Han}/u.test(c) ? ["\u5C71", "\u6C34"] : ["\u306E", "\u3068"];
  return c === a ? b : a;
};
var scrub = (text) => {
  let out = text.replace(/[^\s،؛.!?]+/g, (w) => RUDE_WORD_FA.includes(w) ? `${w.slice(0, -1)}\u0645` : w);
  for (let n = 0; n < 20; n++) {
    const hit = RUDE_ANYWHERE.map((r2) => [r2, out.indexOf(r2)]).find(([, at2]) => at2 >= 0);
    if (!hit) break;
    const [r, at] = hit;
    const chars = [...r];
    let last = chars.length - 1;
    while (last > 0 && /\p{M}/u.test(chars[last] ?? "")) last--;
    chars[last] = plainFor(chars[last] ?? "");
    out = out.slice(0, at) + chars.join("") + out.slice(at + r.length);
  }
  return out;
};
var pretendScript = (script2, source, long) => {
  if (script2 === "off" && !long) return source;
  if (!source.trim()) return source;
  const text = long ? lengthen(source) : source;
  const mode2 = script2;
  if (mode2 === "off") return text;
  if (mode2 === "persian")
    return markPersian(
      phrases(
        text,
        persianFiller,
        1,
        PERSIAN.map((words) => words.join(" ")),
        false,
        true,
        SHORT_PERSIAN
      )
    );
  if (mode2 === "mixed") return mixed(text);
  if (mode2 === "cjk")
    return noGaps(
      phrases(text, cjkMixedFiller, 2, [...SENTENCES_CJK, ...SENTENCES_JA], true, false, [...SHORT_CJK, ...SHORT_JA])
    );
  return phrases(text, thaiFiller, 1, SENTENCES_TH, false, false, SHORT_TH);
};

// src/products/content/dom.ts
var SKIP = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);
var original = /* @__PURE__ */ new WeakMap();
var shown = /* @__PURE__ */ new WeakMap();
var originalHint = /* @__PURE__ */ new WeakMap();
var shownHint = /* @__PURE__ */ new WeakMap();
var touchedTexts = /* @__PURE__ */ new Set();
var touchedHints = /* @__PURE__ */ new Set();
var roots = /* @__PURE__ */ new Set();
var visible = (el) => {
  const check = el.checkVisibility;
  return check ? check.call(el, { visibilityProperty: true }) : el.getClientRects().length > 0;
};
var walk = (root, out = []) => {
  if (root instanceof ShadowRoot) roots.add(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      if (n.nodeType === Node.TEXT_NODE) return FILTER_ACCEPT;
      const el = n;
      if (SKIP.has(el.tagName) || el.isContentEditable) return FILTER_REJECT;
      return FILTER_ACCEPT;
    }
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) {
      const el2 = n.parentElement;
      if (el2 && el2.tagName !== "TEXTAREA" && (n.nodeValue ?? "").trim()) out.push({ kind: "text", node: n, el: el2 });
      continue;
    }
    const el = n;
    if (el.shadowRoot) walk(el.shadowRoot, out);
    if (el.hasAttribute("placeholder") && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) out.push({ kind: "placeholder", el });
  }
  return out;
};
var FILTER_ACCEPT = 1;
var FILTER_REJECT = 2;
var textOf = (n) => {
  const was = original.get(n);
  const now = n.nodeValue ?? "";
  return was !== void 0 && now === shown.get(n) ? was : now;
};
var hintOf = (el) => {
  const was = originalHint.get(el);
  const now = el.getAttribute("placeholder") ?? "";
  return was !== void 0 && now === shownHint.get(el) ? was : now;
};
var scan = (root) => {
  const texts = [];
  const targets2 = /* @__PURE__ */ new Map();
  for (const f of walk(root)) {
    if (!visible(f.el)) continue;
    const text = (f.kind === "text" ? textOf(f.node) : hintOf(f.el)).replace(/\s+/g, " ").trim();
    if (!text) continue;
    const id = `t${texts.length + 1}`;
    texts.push({ id, text });
    targets2.set(id, f.el);
  }
  return { texts, targets: targets2 };
};
var isActive = (p) => p.script !== "off" || p.long || p.digits === "eastern";
var apply = (root, p) => {
  if (!isActive(p)) return undo();
  for (const n of touchedTexts) if (!n.isConnected) touchedTexts.delete(n);
  for (const el of touchedHints) if (!el.isConnected) touchedHints.delete(el);
  for (const f of walk(root)) {
    if (f.kind === "text") {
      const n = f.node;
      const now = n.nodeValue ?? "";
      if (original.get(n) === void 0 || now !== shown.get(n) && now !== original.get(n)) original.set(n, now);
      const fake = pretendText(p.script, original.get(n) ?? now, p.long, p.digits);
      shown.set(n, fake);
      if (now !== fake) n.nodeValue = fake;
      touchedTexts.add(n);
    } else {
      const now = f.el.getAttribute("placeholder") ?? "";
      if (originalHint.get(f.el) === void 0 || now !== shownHint.get(f.el) && now !== originalHint.get(f.el)) originalHint.set(f.el, now);
      const fake = pretendText(p.script, originalHint.get(f.el) ?? now, p.long, p.digits);
      shownHint.set(f.el, fake);
      if (now !== fake) f.el.setAttribute("placeholder", fake);
      touchedHints.add(f.el);
    }
  }
};
var undo = () => {
  for (const n of touchedTexts) if (n.isConnected && n.nodeValue === shown.get(n)) n.nodeValue = original.get(n) ?? n.nodeValue;
  for (const el of touchedHints) if (el.isConnected && el.getAttribute("placeholder") === shownHint.get(el)) el.setAttribute("placeholder", originalHint.get(el) ?? "");
  touchedTexts.clear();
  touchedHints.clear();
};
var observer;
var onChange;
var watching = /* @__PURE__ */ new Set();
var quiet = (fn) => {
  try {
    return fn();
  } finally {
    observer?.takeRecords();
  }
};
var watch = (root, fn) => {
  onChange = fn;
  observer ??= new MutationObserver(() => onChange?.());
  for (const r of roots) if (!r.host.isConnected) roots.delete(r);
  const wanted = /* @__PURE__ */ new Set([root, ...roots]);
  if ([...watching].some((w) => !wanted.has(w))) {
    observer.disconnect();
    watching.clear();
  }
  for (const node of [root, ...roots]) {
    if (watching.has(node)) continue;
    watching.add(node);
    observer.observe(node, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder"] });
  }
};
var stopWatching = () => {
  observer?.disconnect();
  watching.clear();
};
var dirEl;
var dirBefore = null;
var setDirection = (root, dir) => {
  if (dirEl && (dirEl !== root || root.getAttribute("dir") !== dir)) restoreDirection();
  if (!dir || dirEl || getComputedStyle(root).direction === dir) return;
  dirEl = root;
  dirBefore = root.getAttribute("dir");
  root.setAttribute("dir", dir);
};
var restoreDirection = () => {
  if (!dirEl) return;
  if (dirBefore === null) dirEl.removeAttribute("dir");
  else dirEl.setAttribute("dir", dirBefore);
  dirEl = void 0;
};

// src/kit-ui/contrast.ts
var EVEN = Math.sqrt(1.05 * 0.05) - 0.05;

// src/kit-ui/texts.ts
var EVT_OPEN = "design-kit/content/open";
var EVT_TEXTS = "design-kit/content/texts";
var EVT_CLOSE = "design-kit/content/close";
var WHICH = "design-kit-which";

// src/products/content/shared.ts
var G_LANGUAGE = "pretendLanguage";
var G_DIGITS = "pretendDigits";
var G_LENGTH = "pretendLength";
var G_DIRECTION = "direction";
var makeReading = () => {
  let loaded;
  let failed = false;
  const read = async (reader2, texts, ctx) => {
    if (!reader2) return { items: [...texts] };
    try {
      loaded ??= Promise.resolve(reader2.load?.());
      try {
        await loaded;
      } catch (e) {
        failed = true;
        throw e;
      }
      const { items, note } = reader2.read(texts, ctx);
      return { items, note };
    } catch (e) {
      return { items: [...texts], error: e instanceof Error ? e.message : String(e) };
    }
  };
  read.reopen = () => {
    if (failed) {
      failed = false;
      loaded = void 0;
    }
  };
  return read;
};

// src/products/content/preview.ts
var globalTypes = {
  [G_LANGUAGE]: { name: "Pretend language", description: "Show the texts in another script: off, persian, mixed, cjk or tall." },
  [G_DIGITS]: { name: "Pretend digits", description: "western or eastern digits." },
  [G_LENGTH]: { name: "Pretend length", description: "off, or long (40% longer)." },
  // Declared here so the setting exists on a Storybook that has none. A host that declares its own `direction` keeps its own (the two merge).
  [G_DIRECTION]: { name: "Direction", description: "ltr or rtl." }
};
var initialGlobals = { [G_LANGUAGE]: "off", [G_DIGITS]: "western", [G_LENGTH]: "off" };
var globals = {};
var storyId;
var mode = "story";
var reader;
var panelOpen = false;
var readings = /* @__PURE__ */ new WeakMap();
var readingFor = (r) => readings.get(r) ?? (readings.set(r, makeReading()), readings.get(r));
var targets = /* @__PURE__ */ new Map();
var timer;
var round = 0;
var channel = () => {
  try {
    return addons.getChannel();
  } catch {
    return void 0;
  }
};
var rootEl = () => document.querySelector(mode === "docs" ? DOCS_ROOT : STORY_ROOT) ?? document.querySelector(`${STORY_ROOT}, ${DOCS_ROOT}`) ?? document.body;
var script = () => isPretend(globals[G_LANGUAGE]) ? globals[G_LANGUAGE] : "off";
var publish = async (root, mine) => {
  if (!storyId) return;
  const { texts, targets: found } = scan(root);
  targets = found;
  const { items, note, error } = await (reader ? readingFor(reader) : makeReading())(reader, texts, { storyId, globals });
  if (mine === round) channel()?.emit(EVT_TEXTS, { storyId, items, note, error });
};
var pretendNow = () => ({ script: script(), long: globals[G_LENGTH] === "long", digits: globals[G_DIGITS] === "eastern" ? "eastern" : "western" });
var run = () => {
  const mine = ++round;
  const root = rootEl();
  const pretending = pretendNow();
  quiet(() => {
    apply(root, pretending);
    setDirection(root, ["ltr", "rtl"].find((d) => d === globals[G_DIRECTION]));
  });
  if (panelOpen || isActive(pretending)) watch(root, schedule);
  else stopWatching();
  if (panelOpen) void publish(root, mine);
};
function schedule() {
  window.clearTimeout(timer);
  timer = window.setTimeout(run, 50);
}
var decorators = [
  (story, context) => {
    globals = context.globals;
    reader = context.parameters?.designKit?.contentReader;
    return story();
  }
];
var ch = channel();
if (ch) {
  ch.on("storyRendered", (id) => (storyId = id, mode = "story", schedule()));
  ch.on("docsRendered", (id) => (storyId = id, mode = "docs", schedule()));
  ch.on("globalsUpdated", (e) => {
    if (e?.globals) globals = e.globals;
    schedule();
  });
  ch.on("storyChanged", () => targets = /* @__PURE__ */ new Map());
  ch.on(EVT_OPEN, () => {
    if (!panelOpen && reader) readingFor(reader).reopen();
    panelOpen = true;
    schedule();
  });
  ch.on(EVT_CLOSE, () => {
    panelOpen = false;
    window.clearTimeout(timer);
    round++;
    if (!isActive(pretendNow())) stopWatching();
    else schedule();
  });
}
addEventListener(WHICH, (e) => {
  const el = e.composedPath()[0];
  e.detail.id = [...targets].find(([, t]) => t === el)?.[0];
});
export {
  decorators,
  globalTypes,
  initialGlobals
};
