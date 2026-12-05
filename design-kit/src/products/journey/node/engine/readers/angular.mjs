// Angular components -> move evidence (source 'code').
// Template (inline `template:` or the `templateUrl` file): routerLink="/a", [routerLink]="['/a', id]" (words = the
// element's text, how 'link'); (click)="go()" -> the class's method go, whose router.navigate([...]) /
// router.navigateByUrl('/a') / location.back() is the move. A setTimeout around a move is how 'timer'.
// Relative links ("details", "../") are left out: the screen's own address is not known here.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { move } from '../evidence.mjs';
import { attr, pattern, tags } from './markup.mjs';
import { addressOf, callsIn, functionsOf, handlerMoves, parseScript, ts } from './script.mjs';

const asMove = (file, line, to, how, words, role, ms) =>
  move(file, to, { role, words }, { how, source: 'code', file, line, ...(ms ? { ms } : {}) });

/** A file that holds an Angular component. */
export const isAngularComponent = (code) => /@Component\s*\(/.test(code);

// the class's methods and arrow properties by name, with the plain functions of the file
const methodsOf = (sf) => {
  const map = functionsOf(sf);
  const walk = (n) => {
    if ((ts.isMethodDeclaration(n) || ts.isPropertyDeclaration(n)) && n.name && ts.isIdentifier(n.name)) {
      if (ts.isMethodDeclaration(n)) map.set(n.name.text, n);
      else if (n.initializer && (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer))) map.set(n.name.text, n.initializer);
    }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return map;
};

// the [routerLink] binding as an address: "'/a'", "['/a', id]", "`/a/${id}`"
const boundAddress = (text) => {
  const sf = parseScript(`const __a = ${text}`, 'a.ts');
  const init = sf.statements[0]?.declarationList?.declarations?.[0]?.initializer;
  return addressOf(init);
};

/** @param {string} code the component's .ts file @param {string} [file] @param {(p: string) => string} [readHtml] */
export const readAngular = (code, file = 'file.ts', readHtml = (p) => readFileSync(p, 'utf8'), absFile = file) => {
  const sf = parseScript(code, file);
  const fns = methodsOf(sf);
  const out = [];
  const taken = new Set();
  // the template: inline (lines counted from where it starts) or its own file (moves still belong to the component file)
  let tpl = '';
  let base = 0;
  const inline = /\btemplate\s*:\s*(`)([\s\S]*?)(?<!\\)`/.exec(code);
  const url = /\btemplateUrl\s*:\s*['"`]([^'"`]+)['"`]/.exec(code);
  if (inline) {
    tpl = inline[2];
    base = code.slice(0, inline.index + inline[0].indexOf('`') + 1).split('\n').length - 1;
  } else if (url) {
    try {
      tpl = readHtml(join(dirname(absFile), url[1]));
    } catch {
      tpl = '';
    }
    base = code.slice(0, url.index).split('\n').length - 1;
  }
  const keep = (nav, line, words, role) => {
    if (!nav?.to || (nav.to !== '(previous)' && !nav.to.startsWith('/'))) return;
    if (nav.call) taken.add(nav.call);
    out.push(asMove(file, line, nav.to, nav.how, words, role, nav.ms));
  };
  for (const el of tags(tpl)) {
    const line = inline ? base + el.line : base + 1;
    const plain = attr(el.attrs, 'routerLink');
    const bound = attr(el.attrs, '[routerLink]');
    const to = bound ? boundAddress(bound) : plain ? pattern(plain) : undefined;
    if (to) out.push(asMove(file, line, to, 'link', el.text, 'link'));
    const click = attr(el.attrs, '(click)');
    if (click) for (const nav of handlerMoves(click.replace(/\(\s*\$event\s*\)/, '()'), fns)) keep(nav, line, el.text, 'button');
  }
  for (const nav of callsIn(sf)) if (nav.how === 'timer' && !taken.has(nav.call)) keep(nav, nav.line, '', '');
  return out;
};
