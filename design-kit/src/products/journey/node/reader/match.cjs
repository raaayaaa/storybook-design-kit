// Part 6: which screen does an address open?
// Scores every route segment by segment; a tie between different screens is "ambiguous", never a guess.
// Redirect routes are followed to where they lead; layouts and catch-all routes are never a target.

function createMatcher(routes) {
  const clean = (p) => p.split(/[?#]/)[0].replace(/\/\([^/)]*\)/g, '').replace(/^\([^/)]*\)\/?/, '').replace(/\/+$/, '') || '/';
  const segs = (p) => clean(p).split('/').filter(Boolean);
  const table = routes.filter((r) => r.kind !== 'layout').map((r) => ({ r, s: segs(r.path), named: !r.path.startsWith('/') && !r.path.includes('/') && /^[A-Za-z]/.test(r.path) }));
  const isParam = (x) => x.startsWith(':') || x.startsWith('$') || /^\[.*\]$/.test(x);
  const unknown = (x) => x === ':x' || x.includes(':x');

  // score of value segments `v` against route segments `s` (null = no match)
  function score(v, s) {
    let total = 0;
    const last = s[s.length - 1];
    const catchAll = last === '*' || (last && last.startsWith('*'));
    const rs = catchAll ? s.slice(0, -1) : s.filter((x, i) => !(x.endsWith('?') && i >= v.length));
    if (catchAll ? v.length < rs.length : v.length !== rs.length) return null;
    for (let i = 0; i < rs.length; i++) {
      const a = v[i], b = rs[i].replace(/\?$/, '');
      if (a === b) total += 3;
      else if (isParam(b) && !unknown(a)) total += isParam(a) ? 2 : 1;
      else if (isParam(b) && unknown(a)) total += 1;
      else if (unknown(a)) return null; // a piece built at runtime is not a fixed word: no guess
      else return null; // '/roles/:roleId' never opens '/roles/create'
    }
    return catchAll ? total - 2 : total + 1;
  }

  function candidates(value) {
    const v = segs(value);
    const relative = !value.startsWith('/') && !value.startsWith('(');
    const out = [];
    for (const t of table) {
      if (t.named) { if (relative && value === t.r.path) out.push({ t, sc: 100 }); continue; }
      let sc = score(v, t.s);
      if (sc === null && relative && t.s.length > v.length) sc = score(v, t.s.slice(t.s.length - v.length)); // 'members/:id' inside '/settings'
      if (sc !== null) out.push({ t, sc, catchAll: (t.s[t.s.length - 1] || '').startsWith('*') });
    }
    return out;
  }

  // -> { decl } | { placeholder: reason }
  function match(value, depth = 0) {
    if (value === '?') return { placeholder: 'target unknown' };
    const c = candidates(value);
    if (!c.length) return { placeholder: value };
    const best = Math.max(...c.map((x) => x.sc));
    const top = c.filter((x) => x.sc === best);
    if (top.every((x) => x.catchAll)) return { placeholder: `${value} (only a catch-all route)` };
    const targets = new Set(top.map((x) => x.t.r.decl || `redirect:${x.t.r.path}`));
    const samePath = new Set(top.map((x) => x.t.r.path)).size === 1 && top.every((x) => x.t.named);
    if (targets.size > 1 && !samePath) return { placeholder: `${value} (ambiguous)` }; // same name in two navigators = one screen, two variants
    const r = top[0].t.r;
    if (r.kind === 'redirect') {
      if (depth > 3) return { placeholder: `${value} (redirect loop)` };
      const outs = r.redirectTo.map((x) => match(x, depth + 1)).filter((m) => m.decl);
      const targets = new Set(outs.map((m) => m.decl));
      return targets.size === 1 ? outs[0] : { placeholder: `${value} (redirects to one of ${r.redirectTo.length})` };
    }
    return { decl: r.decl };
  }
  return { match };
}

module.exports = { createMatcher };
