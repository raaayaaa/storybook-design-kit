// Svelte components -> move evidence (source 'code').
// <a href>, goto('...') from $app/navigation, history.back(), tied to the control that calls them
// (onclick / on:click, or the <a> itself). A setTimeout around a move is how 'timer'.
// {plant.id} and ${id} become :id. A literal address stays as written.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { move } from '../evidence.mjs';
import { attr, pattern, tags } from './markup.mjs';
import { callsIn, functionsOf, handlerMoves, parseScript } from './script.mjs';

const SKIP = new Set(['node_modules', 'dist', 'build', '.git', '.svelte-kit']);

const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    if (n.startsWith('.') || SKIP.has(n)) return [];
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : n.endsWith('.svelte') ? [p] : [];
  });

const blank = (code, re) => code.replace(re, (m) => m.replace(/[^\n]/g, ' '));

const asMove = (file, line, to, how, words, role, ms) =>
  move(file, to, { role, words }, { how, source: 'code', file, line, ...(ms ? { ms } : {}) });

/** @param {string} code @param {string} [file] */
export const readSvelte = (code, file = 'file.svelte') => {
  const scriptM = /<script\b[^>]*>([\s\S]*?)<\/script>/.exec(code);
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
  const markup = blank(blank(code, /<script\b[^>]*>[\s\S]*?<\/script>/g), /<style\b[^>]*>[\s\S]*?<\/style>/g);
  for (const el of tags(markup)) {
    if (el.tag === 'a') {
      const to = pattern(attr(el.attrs, 'href') ?? '');
      if (to) out.push(asMove(file, el.line, to, 'link', el.text, 'link'));
    }
    const click = attr(el.attrs, 'onclick', 'on:click');
    if (click) for (const nav of handlerMoves(click, fns)) keep(nav, el.line, el.text, 'button');
  }
  for (const nav of callsIn(sf)) if (nav.how === 'timer' && !taken.has(nav.call)) keep(nav, scriptBase + nav.line - 1, '', '');
  return out;
};

/** Every .svelte file under an app. `from` is the file; a story id is a later join. */
// Kept on purpose, not used yet: part of the older code reader kept for journey maps in Vue, Svelte and other apps.
export const svelteMoves = (appDir) =>
  walk(appDir).flatMap((f) => readSvelte(readFileSync(f, 'utf8'), relative(appDir, f)));
