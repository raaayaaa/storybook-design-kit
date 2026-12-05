// The journey as text: Level 0 sitemap, Level 1 user flow, Level 2 pages (with states if asked), layouts, shared pieces.

function report(res, opts = {}) {
  const out = [];
  const label = (e) => (e.label ? `"${e.label}" (${e.element.split('.').pop()})` : e.element);
  const ends = (v) => (v.kind === 'page' ? `→ ${v.to.join(', ')}${v.partly ? `  (+ ⚠ ${v.partly})` : ''}` : v.kind.startsWith('⚠') ? `${v.kind}: ${v.why}` : `(${v.kind})`);
  const line = (e) => `    ${label(e).padEnd(36).slice(0, 36)} ${ends(e.ends)}`;
  const group = (items, keyOf) => { const m = new Map(); for (const x of items) { const k = keyOf(x); if (!m.has(k)) m.set(k, new Map()); m.get(k).set(x.at, x); } return m; };

  out.push('LEVEL 0: SITEMAP');
  const tree = {};
  for (const p of res.pages) for (const a of p.paths) { let n = tree; for (const s of a.startsWith('/') ? a.split('/').filter(Boolean) : [a]) n = n[s] = n[s] || {}; n['='] = p.name; }
  const show = (n, d) => { for (const k of Object.keys(n).filter((x) => x !== '=').sort()) { out.push(`${'  '.repeat(d + 1)}${k}${n[k]['='] ? `  (${n[k]['=']})` : ''}`); show(n[k], d + 1); } };
  show(tree, 0);

  out.push('', 'LEVEL 1: USER FLOW (page → page)');
  for (const p of res.pages) {
    const moves = p.elements.filter((e) => e.ends.kind === 'page');
    if (moves.length) out.push(`  ${p.name}`, ...new Set(moves.map((e) => `    ${label(e)} → ${e.ends.to.join(', ')}`)));
  }

  out.push('', `LEVEL 2: PAGES${opts.edge ? ' (with states)' : ''}`);
  for (const p of res.pages) {
    out.push(`  ${p.name}  ${p.paths.join(', ')}`);
    for (const e of p.elements.filter((x) => !x.layout)) out.push(line(e));
    if (opts.edge) for (const s of p.states) out.push(`    [state] when ${s.when}  shows ${s.shows || '?'}`);
  }

  const layouts = group(res.pages.flatMap((p) => p.elements.filter((e) => e.layout)), (e) => e.layout);
  if (layouts.size) { out.push('', 'LAYOUTS (around the pages inside them: guards, tab bars, headers)'); for (const [l, m] of layouts) out.push(`  ${l}`, ...[...m.values()].map(line)); }
  const shared = group(res.shared, (e) => e.piece);
  if (shared.size) { out.push('', 'SHARED (the same on every page that has it)'); for (const [piece, m] of shared) out.push(`  ${piece}`, ...[...m.values()].map(line)); }

  const all = res.pages.flatMap((p) => p.elements.filter((e) => !e.layout));
  const count = {};
  for (const e of all) count[e.ends.kind] = (count[e.ends.kind] || 0) + 1;
  out.push('', `COUNT: ${res.pages.length} pages | ${all.length} elements | ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join(' | ')} | states ${res.pages.reduce((a, p) => a + p.states.length, 0)} | shared elements ${res.shared.length}`);
  return out.join('\n');
}

module.exports = { report };
