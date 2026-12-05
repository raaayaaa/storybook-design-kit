// Vue single-file components -> move evidence (source 'code').
// Template: <RouterLink to> / :to="`/plants/${id}`" (words = the element's text, how 'link').
// Script: router.push / router.replace / router.back, including a handler the template calls
// (@click="save" -> function save). A setTimeout around a move is how 'timer'.
// Addresses are patterns (/plants/:id). A literal such as '/plants/fern' stays as written.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { move } from '../evidence.mjs';
import { attr, pattern, tags } from './markup.mjs';
import { callsIn, functionsOf, handlerMoves, parseScript } from './script.mjs';

const SKIP = new Set(['node_modules', 'dist', 'build', '.git']);

const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    if (n.startsWith('.') || SKIP.has(n)) return [];
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : n.endsWith('.vue') ? [p] : [];
  });

const asMove = (file, line, to, how, words, role, ms) =>
  move(file, to, { role, words }, { how, source: 'code', file, line, ...(ms ? { ms } : {}) });

/** @param {string} code @param {string} [file] */
export const readVue = (code, file = 'file.vue') => {
  const scriptM = /<script\b[^>]*>([\s\S]*?)<\/script>/.exec(code);
  const tplM = /<template\b[^>]*>([\s\S]*?)<\/template>/.exec(code);
  const scriptAt = scriptM ? scriptM.index + scriptM[0].indexOf('>') + 1 : 0;
  const scriptBase = scriptM ? code.slice(0, scriptAt).split('\n').length - 1 : 0;
  const sf = parseScript(scriptM ? code.slice(scriptAt, scriptM.index + scriptM[0].lastIndexOf('</script>')) : '', file);
  const fns = functionsOf(sf);
  const taken = new Set();
  const out = [];
  const keep = (nav, line, words, role) => {
    if (!nav?.to || (nav.to !== '(previous)' && !nav.to.startsWith('/'))) return;
    if (nav.call) taken.add(nav.call);
    out.push(asMove(file, line, nav.to, nav.how, words, role, nav.ms));
  };
  if (tplM) {
    const openEnd = tplM.index + tplM[0].indexOf('>') + 1;
    const inner = code.slice(openEnd, code.lastIndexOf('</template>'));
    const base = code.slice(0, openEnd).split('\n').length - 1;
    for (const el of tags(inner)) {
      const line = base + el.line;
      const to = pattern(attr(el.attrs, ':to', 'v-bind:to', 'to') ?? '');
      if (to && /^RouterLink$|router-link/i.test(el.tag)) out.push(asMove(file, line, to, 'link', el.text, 'link'));
      const click = attr(el.attrs, '@click', 'v-on:click');
      if (click) for (const nav of handlerMoves(click, fns)) keep(nav, line, el.text, 'button');
    }
  }
  for (const nav of callsIn(sf)) if (nav.how === 'timer' && !taken.has(nav.call)) keep({ ...nav, line: scriptBase + nav.line - 1 }, scriptBase + nav.line - 1, '', '');
  return out;
};

/** Every .vue file under an app. `from` is the file; a story id is a later join. */
// Kept on purpose, not used yet: part of the older code reader kept for journey maps in Vue, Svelte and other apps.
export const vueMoves = (appDir) =>
  walk(appDir).flatMap((f) => readVue(readFileSync(f, 'utf8'), relative(appDir, f)));
