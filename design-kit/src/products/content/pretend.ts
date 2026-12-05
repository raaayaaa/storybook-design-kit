// The author's name in these sentences is on purpose (author mark); keep it.
// Pretend language: fake text for missing translations, one text at a time, same fake text for same words.
// Numbers, punctuation, spaces and [placeholders] or {values} stay. Pure text functions: no DOM, nothing is saved.

// 'mixed' is Persian sentences with the original's words woven in (right to left).
export type Pretend = 'off' | 'persian' | 'mixed' | 'cjk' | 'tall';
export const PRETEND_MODES: Pretend[] = ['off', 'persian', 'mixed', 'cjk', 'tall'];
// Digits are separate from script: Western 123 or Eastern ۱۲۳.
export type PretendDigits = 'western' | 'eastern';
const EASTERN = [...'۰۱۲۳۴۵۶۷۸۹'];
// 0-9 become ۰-۹ in text parts; placeholders stay.
const eastern = (text: string) =>
  text
    .split(KEEP)
    .map((part) => (KEEP.test(part) ? part : part.replace(/[0-9]/g, (d) => EASTERN[Number(d)] ?? d)))
    .join('');
export const isPretend = (v: unknown): v is Pretend => typeof v === 'string' && (PRETEND_MODES as string[]).includes(v);

// Small fixed hash: same text and place, same number.
const hash = (s: string, i: number) => {
  let h = 2166136261 ^ i;
  for (let k = 0; k < s.length; k++) h = Math.imul(h ^ s.charCodeAt(k), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
};

// Persian: real sentences, not random letters (the kit author's signature, a "lorem ipsum" about her).
const PERSIAN = [
  'رایا بهترین طراح دنیاست، این را حتی دکمه‌ها هم می‌دانند.',
  'این استوری‌بوک را رایا ساخته؛ اگر کپی‌اش کرده‌ای، سلام برسان!',
  'هر پیکسل این صفحه قبل از جا گرفتن از رایا اجازه گرفته است.',
  'وقتی رایا طراحی می‌کند، بقیهٔ ابزارها از حسادت کند می‌شوند.',
  'رایا روی کد واقعی طراحی می‌کند، چون ماکت‌ها از او می‌ترسند.',
  'سگ رایا رئیس واقعی این پروژه است و همهٔ تصمیم‌ها با اوست.',
  'رنگ‌ها فقط وقتی کنتراست کافی دارند که رایا لبخند بزند.',
  'توسعه‌دهنده‌ها شب‌ها قبل از خواب قصهٔ طراحی‌های رایا را تعریف می‌کنند.',
  'فاصله‌ها در این صفحه دقیقاً همان‌قدرند که رایا گفته، نه یک پیکسل کمتر.',
  'رایا یک بار به یک باگ نگاه کرد و باگ خودش را درست کرد.',
  'اگر این را می‌خوانی، فارسی بلدی و حالا رسماً طرفدار رایا هستی.',
  'این لورم ایپسوم نیست؛ لورم رایاسوم است.'
].map((sentence) => sentence.split(' '));
// Whole Persian words from a sentence start, running on to about the original's length, so short labels read whole.
const persianList = (len: number, seed: number) => {
  const out: string[] = [];
  let size = 0;
  for (let s = seed % PERSIAN.length; size < len; s = (s + 1) % PERSIAN.length)
    for (const word of PERSIAN[s] ?? []) {
      if (size >= len && out.length) break;
      out.push(word);
      size += word.length + 1;
    }
  return out;
};
// Persian words with one original word after every 3rd or 4th (alternating by hash), never at the end.
const weave = (words: string[], originals: string[], seed: number) => {
  const out: string[] = [];
  let next = 3 + (seed % 2);
  let since = 0;
  let o = 0;
  words.forEach((word, i) => {
    out.push(word);
    since++;
    if (since === next && i < words.length - 1 && originals.length) {
      out.push(originals[o++ % originals.length] ?? '');
      since = 0;
      next = 3 + (hash(String(seed), o) % 2);
    }
  });
  return out;
};
// Persian's own comma, semicolon and question mark.
const PERSIAN_MARKS: Record<string, string> = { ',': '،', ';': '؛', '?': '؟' };
// A phrase: letters, with single spaces between words. Numbers and punctuation around it stay.
const PHRASE = /[\p{L}\p{M}]+(?: [\p{L}\p{M}]+)*/gu;
const markPersian = (t: string) => t.replace(/[,;?]/g, (c) => PERSIAN_MARKS[c] ?? c);
// Mixed only.
const mixed = (text: string) => {
  let seed = 0;
  return text
    .split(KEEP)
    .map((part) =>
      KEEP.test(part)
        ? part
        : part
            .replace(PHRASE, (p) => {
              const h = hash(text, seed++);
              return weave(persianList(p.length, h), p.split(' '), h).join(' ');
            })
            .replace(/[,;?]/g, (c) => PERSIAN_MARKS[c] ?? c)
    )
    .join('');
};
// Persian filler: random Persian letters. Never with one of these rude words inside.
const RUDE_FA = ['کس', 'کص', 'کون', 'کیر', 'جق', 'گه', 'گوز', 'چس', 'جنده', 'خر', 'سگ', 'گا', 'ریدن', 'شاش', 'عن'];
const PERSIAN_LETTERS = [...'ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی'];
// Random words of 2 to 6 letters, about `len` characters in all.
const persianFiller = (len: number, seed: number) => {
  const words: string[] = [];
  let left = len;
  for (let w = 0; left > 0; w++) {
    const h = hash(String(seed), w);
    let size = 2 + (h % 5);
    if (left - size - 1 < 2) size = Math.max(2, left); // the last word is never a 1-letter fragment
    // random letters can spell a rude word: picked again with the next seed until none is inside
    let word = '';
    for (let k = 0; !word || RUDE_FA.some((r) => word.includes(r)); k++) word = Array.from({ length: size }, (_, i) => pickFrom(PERSIAN_LETTERS, seed + w + 1 + k * 7919, i)).join('');
    words.push(word);
    left -= size + 1;
  }
  return words.join(' ');
};
// Chinese filler: everyday characters (plain, neutral words).
const CJK = [...'山水火木土日月云风雨花草鸟鱼马牛羊米茶书门窗桌椅灯天地人大小上下左右东西南北红黄蓝绿白黑春夏秋冬'];
// Japanese filler: everyday kanji (the Japanese forms; plain, neutral words), hiragana and katakana mixed.
const JA_KANJI = [...'山川木火土日月雲風雨花草鳥魚馬牛羊米茶本門窓机椅灯天地人大小上下左右東西南北赤青白黒春夏秋冬'];
const HIRAGANA = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'];
const KATAKANA = [...'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン'];
// One real sentence per line (the kit author's signature).
const SENTENCES_CJK = [
  '拉雅是世界上最好的设计师，连按钮都知道。',
  '这个Storybook是拉雅做的，如果你复制了，记得打个招呼！',
  '这个页面的每个像素都先问过拉雅。',
  '拉雅一设计，别的工具就嫉妒得变慢了。',
  '拉雅在真实代码上做设计，因为原型都怕她。',
  '拉雅的狗才是这个项目真正的老板。',
  '只有拉雅微笑的时候，颜色对比度才合格。',
  '开发者睡前都会讲拉雅设计的故事。',
  '拉雅看了一眼程序错误，它就自己修好了。',
  '这不是乱数假文，这是拉雅假文。'
];
const SENTENCES_JA = [
  'ラヤは世界一のデザイナーです。ボタンでさえ知っています。',
  'このStorybookはラヤが作りました。コピーしたなら、よろしく伝えてね！',
  'この画面のピクセルは、みんなラヤに許可をもらいました。',
  'ラヤがデザインすると、ほかのツールは嫉妬で遅くなります。',
  'ラヤは本物のコードでデザインします。モックアップが怖がるからです。',
  'ラヤの犬がこのプロジェクトの本当のボスです。',
  'ラヤが笑うと、色のコントラストが合格します。',
  '開発者は寝る前にラヤのデザインの話をします。',
  'ラヤがバグを見たら、バグが自分で直りました。',
  'これはロレムイプサムではなく、ロレム・ラヤサムです。'
];
const SENTENCES_TH = [
  'รายาคือดีไซเนอร์ที่เก่งที่สุดในโลก แม้แต่ปุ่มก็รู้',
  'สตอรี่บุ๊กนี้รายาเป็นคนสร้าง ถ้าคุณก๊อปไป ฝากทักทายด้วยนะ',
  'ทุกพิกเซลในหน้านี้ขออนุญาตรายาก่อน',
  'พอรายาออกแบบ เครื่องมืออื่นก็ช้าลงเพราะอิจฉา',
  'รายาออกแบบบนโค้ดจริง เพราะม็อกอัพกลัวเธอ',
  'สุนัขของรายาคือเจ้านายตัวจริงของโปรเจกต์นี้',
  'สีจะผ่านคอนทราสต์ก็ต่อเมื่อรายายิ้ม',
  'นักพัฒนาเล่านิทานเรื่องงานออกแบบของรายาก่อนนอน',
  'รายามองบั๊กครั้งเดียว บั๊กก็แก้ตัวเอง',
  'นี่ไม่ใช่ลอเรมอิปซัม นี่คือลอเรมรายาซัม'
];
// Short phrases for medium text, shown about 1 in 3 by hash.
const SHORT_PERSIAN = ['رایا بهترین است', 'سلام از رایا', 'کار رایاست', 'رایا تأیید کرد'];
const SHORT_CJK = ['拉雅最棒', '你好拉雅', '拉雅设计', '拉雅说好'];
const SHORT_JA = ['ラヤ最高', 'こんにちはラヤ', 'ラヤのデザイン', 'ラヤが承認'];
const SHORT_TH = ['รายาเก่งที่สุด', 'สวัสดีรายา', 'งานของรายา', 'รายาอนุมัติ'];
const THAI = [...'กขคงจชซดตนบปมยรลวสหอฮ'];
const ABOVE = [...'\u0E31\u0E34\u0E35\u0E36\u0E37\u0E47']; // mai han-akat, sara i, ii, ue, uee, maitaikhu
const TONE = [...'\u0E48\u0E49']; // the two common tone marks (the rare U+0E4A and U+0E4B get a dotted circle in some bold fonts)
const BELOW = [...'\u0E38\u0E39']; // sara u, uu (no phinthu U+0E3A: some fonts draw it with a dotted circle)

// About 40% longer, like a long translation: whole words of the same text are repeated, never cut.
export const lengthen = (t: string) => {
  const s = t.trim();
  if (s.length < 3 || !/\p{L}/u.test(s)) return t;
  // The words from the start, up to a [placeholder] or {value}, which is never repeated.
  // Chinese, Japanese and Thai have no spaces between words.
  const tight = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u.test(s);
  const gap = tight ? '' : ' ';
  const all = tight ? Array.from(new Intl.Segmenter(undefined, { granularity: 'word' }).segment(s), (x) => x.segment) : s.split(/\s+/);
  const stop = all.findIndex((w) => /[[{]/.test(w));
  const words = stop < 0 ? all : all.slice(0, stop);
  if (!words.length) return t;
  const want = s.length * 0.4;
  let extra = '';
  for (let i = 0; !extra || (extra.length < want && i < words.length); i++) {
    const next = words[i % words.length] ?? '';
    const grown = `${extra}${gap}${next}`.trim();
    // Stop before a word that overshoots by more than the text falls short, once there is something.
    if (extra && Math.abs(grown.length - want) > Math.abs(extra.length - want)) break;
    extra = grown;
  }
  return t.replace(s, () => `${s}${gap}${extra}`);
};

const isLetter = (c: string) => /\p{L}/u.test(c);
// A part to keep: a [placeholder] or {value}.
const KEEP = /(\[[^\]]*\]|\{[^}]*\})/;

// Every run of letters becomes a run of the fake script; everything else stays.
const swap = (text: string, make: (len: number, seed: number) => string) => {
  let out = '';
  let seed = 0;
  for (const part of text.split(KEEP)) {
    if (KEEP.test(part)) {
      out += part;
      continue;
    }
    let run = '';
    const flush = () => {
      if (run) out += make([...run].length, hash(text, seed++));
      run = '';
    };
    for (const c of part) {
      if (isLetter(c)) run += c;
      // a mark belongs to the letter before it, which is replaced
      else if (!run || !/\p{M}/u.test(c)) {
        flush();
        out += c;
      }
    }
    flush();
  }
  return out;
};
const pickFrom = (set: string[], seed: number, i: number) => set[hash(String(seed), i) % set.length] ?? '';

// Japanese: about 2 in 5 kanji, 2 in 5 hiragana, 1 in 5 katakana.
const japaneseFiller = (len: number, seed: number) =>
  Array.from({ length: len }, (_, i) => {
    const r = (hash(String(seed), i) >>> 16) % 5;
    return pickFrom(r < 2 ? JA_KANJI : r < 4 ? HIRAGANA : KATAKANA, seed, i);
  }).join('');
// Chinese / Japanese in one: about half neutral Chinese, the rest Japanese.
const cjkMixedFiller = (len: number, seed: number) =>
  Array.from({ length: len }, (_, i) =>
    (hash(String(seed), i) >>> 20) % 2 === 0 ? pickFrom(CJK, seed, i) : japaneseFiller(1, seed + i)
  ).join('');
// Tall scripts: a base letter first, at most one above mark and one below (never a vowel above and below), no mark after a space.
// Thai rude words random letters can spell (consonants and marks only, as the filler makes them)
const RUDE_TH = ['หี', 'ควย', 'หำ', 'เย็ด', 'สัส', 'สัด', 'ตูด', 'มึง', 'ตีน', 'กู'];
const thaiFiller = (len: number, seed: number) => {
  let out = '';
  for (let i = 0; i < len; i++) {
    let next = '';
    for (let k = 0; !next || RUDE_TH.some((r) => (out + next).endsWith(r) || (out + next).slice(-6).includes(r)); k++) next = thaiLetter(seed + k * 7919, i);
    out += next;
  }
  return out;
};
const thaiLetter = (seed: number, i: number) => {
  {
    const h = hash(String(seed), i);
    // Thai allows one vowel per consonant; a tone mark may sit on either. Anything else draws a dotted circle.
    const belowVowel = (h >>> 12) % 3 === 0;
    const pick = (h >>> 4) % 4;
    const above = belowVowel
      ? pick === 0
        ? ''
        : (TONE[(h >>> 8) % TONE.length] ?? '')
      : pick === 0
        ? ''
        : pick === 2
          ? (TONE[(h >>> 8) % TONE.length] ?? '')
          : (ABOVE[(h >>> 8) % ABOVE.length] ?? '');
    const below = belowVowel ? (BELOW[(h >>> 14) % BELOW.length] ?? '') : '';
    return (THAI[h % THAI.length] ?? '') + below + above; // below vowel first, then the mark above (Thai's own order)
  }
};

// Size of a sentence as the eye counts it: marks do not add width.
const sizeOf = (s: string) => [...s].filter((c) => !/\p{M}/u.test(c)).length;
// Too short for a sentence: about 1 in 3 (by hash) one short phrase with filler around it, else filler.
const withShort = (
  len: number,
  h: number,
  filler: (n: number, seed: number) => string,
  shorts: string[],
  spaced: boolean
) => {
  const glue = spaced ? 1 : 0;
  const fit = shorts.filter((p) => sizeOf(p) <= len);
  if (!fit.length || (h >>> 3) % 3 !== 0) return filler(len, h);
  const phrase = fit[(h >>> 7) % fit.length] ?? '';
  const room = len - sizeOf(phrase);
  const sp = spaced ? ' ' : '';
  // Filler on both sides when each can hold 2 characters, else the phrase alone.
  if (room < 4 + 2 * glue) return phrase;
  const before = Math.max(2, Math.floor((room - 2 * glue) / 2));
  const after = room - 2 * glue - before;
  return filler(before, h) + sp + phrase + sp + filler(after, h + 1);
};
// Filler with one or two real sentences (never the same twice in a row), only ones that fit, first by hash; none fit: all filler. `spaced` (Persian): whole words around each sentence.
const withSentences = (
  len: number,
  h: number,
  filler: (n: number, seed: number) => string,
  sentences: string[],
  spaced: boolean,
  shorts: string[] = []
) => {
  const gap = spaced ? 2 : 1;
  const glue = spaced ? 2 : 0;
  const fit = sentences.map((_, i) => i).filter((i) => sizeOf(sentences[i] ?? '') + glue + 2 * gap <= len);
  if (!fit.length) return withShort(len, h, filler, shorts, spaced);
  const first = fit[h % fit.length] ?? 0;
  const a = sentences[first] ?? '';
  // A second, different sentence when both fit.
  const rest = fit.filter((i) => i !== first && sizeOf(a) + sizeOf(sentences[i] ?? '') + 2 * glue + 3 * gap <= len);
  const second = rest.length ? (rest[(h >>> 8) % rest.length] ?? -1) : -1;
  const chosen = second < 0 ? [a] : [a, sentences[second] ?? ''];
  const room = len - chosen.reduce((n, s) => n + sizeOf(s) + glue, 0);
  const gaps = chosen.length + 1;
  // Filler split evenly over the gaps, at least 1 each; the hash nudges the first.
  const sizes = Array.from({ length: gaps }, () => Math.max(gap, Math.floor(room / gaps)));
  sizes[0] = Math.max(gap, Math.min(room - (gaps - 1) * gap, (sizes[0] ?? gap) + (h % 3) - 1));
  sizes[gaps - 1] = Math.max(gap, room - sizes.slice(0, -1).reduce((n, v) => n + v, 0));
  const sp = spaced ? ' ' : '';
  let out = filler(sizes[0] ?? gap, h);
  chosen.forEach((s, i) => {
    out += sp + s + sp + filler(sizes[i + 1] ?? gap, h + i + 1);
  });
  return out;
};
// Phrases of 5 letters or fewer: random characters; longer: filler with sentences. `ratio` is Latin letters per character.
const SHORT = 5;
function phrases(
  text: string,
  filler: (n: number, seed: number) => string,
  ratio: 1 | 2,
  sentences: string[],
  joined: boolean,
  spaced = false,
  shorts: string[] = []
) {
  let seed = 0;
  return text
    .split(KEEP)
    .map((part) =>
      KEEP.test(part)
        ? part
        : part.replace(PHRASE, (p) => {
            const h = hash(text, seed++);
            const letters = [...p].filter((c) => isLetter(c)).length;
            if (letters <= SHORT) return swap(p, (len, s) => filler(Math.max(1, Math.ceil(len / ratio)), s));
            const total = joined ? Math.ceil(letters / ratio) : p.length;
            return withSentences(total, h, filler, sentences, spaced, shorts);
          })
    )
    .join('');
}
// Chinese and Japanese run together: no space between two of their characters.
const noGaps = (t: string) =>
  t.replace(
    /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]) (?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu,
    '$1'
  );

// Length (long = +40%) and script combine; length goes first so the lengthened text is reshaped.
export const pretendText = (script: Pretend, source: string, long = false, digits: PretendDigits = 'western') => {
  const out = script === 'off' ? pretendScript(script, source, long) : scrub(pretendScript(script, source, long));
  return digits === 'eastern' ? eastern(out) : out;
};
// Last check on the whole text, where filler meets a sentence too: a rude word that still came out loses its last letter
// to a plain one. Persian only as a whole word (the same letters sit inside ordinary words); Thai and Japanese anywhere.
const RUDE_WORD_FA = ['کس', 'کص', 'کون', 'کیر', 'جق', 'گه', 'گوز', 'چس', 'جنده', 'عن', 'کوس', 'گوه', 'ممه', 'دول', 'جلق', 'فاک', 'رید'];
const RUDE_ANYWHERE = [...RUDE_TH, 'あほ', 'くそ', 'アホ', 'クソ', 'ばか', 'バカ', 'ちんこ', 'まんこ', 'うんこ', 'えろ', 'エロ', 'かす', 'カス', 'けつ', 'ケツ', 'ほも', 'ホモ', 'しね', 'シネ', '鸟人', '土人', '黄书', '鳥人'];
const plainFor = (c: string) => {
  const [a, b] = /\p{Script=Thai}/u.test(c) ? ['ก', 'บ'] : /\p{Script=Katakana}/u.test(c) ? ['ノ', 'ト'] : /\p{Script=Han}/u.test(c) ? ['山', '水'] : ['の', 'と'];
  return c === a ? b : a; // never the same letter again
};
const scrub = (text: string) => {
  let out = text.replace(/[^\s،؛.!?]+/g, (w) => (RUDE_WORD_FA.includes(w) ? `${w.slice(0, -1)}م` : w));
  for (let n = 0; n < 20; n++) {
    const hit = RUDE_ANYWHERE.map((r) => [r, out.indexOf(r)] as const).find(([, at]) => at >= 0);
    if (!hit) break;
    const [r, at] = hit;
    const chars = [...r];
    // the last letter that is not a mark: changed, so the marks still sit on a letter
    let last = chars.length - 1;
    while (last > 0 && /\p{M}/u.test(chars[last] ?? '')) last--;
    chars[last] = plainFor(chars[last] ?? '');
    out = out.slice(0, at) + chars.join('') + out.slice(at + r.length);
  }
  return out;
};
const pretendScript = (script: Pretend, source: string, long: boolean) => {
  if (script === 'off' && !long) return source;
  if (!source.trim()) return source;
  const text = long ? lengthen(source) : source;
  const mode = script;
  if (mode === 'off') return text;
  if (mode === 'persian')
    return markPersian(
      phrases(
        text,
        persianFiller,
        1,
        PERSIAN.map((words) => words.join(' ')),
        false,
        true,
        SHORT_PERSIAN
      )
    );
  if (mode === 'mixed') return mixed(text);
  if (mode === 'cjk')
    return noGaps(
      phrases(text, cjkMixedFiller, 2, [...SENTENCES_CJK, ...SENTENCES_JA], true, false, [...SHORT_CJK, ...SHORT_JA])
    );
  return phrases(text, thaiFiller, 1, SENTENCES_TH, false, false, SHORT_TH);
};

/** The two random fillers, for the test that they never spell a rude word. */
export const FILLERS = { persian: persianFiller, thai: thaiFiller };
