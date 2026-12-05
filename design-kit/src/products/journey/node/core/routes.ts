// Click-through's route table: app addresses (':name' parts, trailing '*') -> screen story ids. Pure.

export type Routes = Record<string, string>;

/** '/a/b/?x=1#y' -> '/a/b'. A full URL of this origin loses its origin; one of another origin gives undefined. */
export const addressOf = (href: string, origin?: string): string | undefined => {
  let rest = href.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(rest) || rest.startsWith('//')) {
    try {
      const url = new URL(rest, origin ?? 'http://local.invalid');
      if (origin && url.origin !== origin) return undefined;
      if (!origin) return undefined;
      rest = url.pathname;
    } catch {
      return undefined;
    }
  }
  rest = rest.split(/[#?]/, 1)[0] ?? '';
  if (!rest.startsWith('/')) return undefined;
  rest = rest.replace(/\/{2,}/g, '/');
  if (rest.length > 1) rest = rest.replace(/\/+$/, '');
  return rest || '/';
};

const parts = (path: string) => (path === '/' ? [] : path.slice(1).split('/'));

// How well a pattern fits an address: undefined = no fit; a higher score = more specific (static parts count most).
const score = (pattern: string[], address: string[]): number | undefined => {
  let total = 0;
  for (let i = 0; i < pattern.length; i++) {
    const p = pattern[i] ?? '';
    const a = address[i];
    if (a === undefined) return undefined;
    if (p === '*' && i === pattern.length - 1) return total;
    if (p.startsWith(':')) total += 1;
    else if (p === a) total += 3;
    else return undefined;
  }
  return pattern.length === address.length ? total + 1 : undefined;
};

/** The story id for an address: an exact key first, else the most specific pattern. undefined = no screen. */
export const matchRoute = (routes: Routes | undefined, href: string, origin?: string): string | undefined => {
  if (!routes) return undefined;
  const address = addressOf(href, origin);
  if (address === undefined) return undefined;
  const keys = Object.keys(routes);
  const exact = keys.find((k) => addressOf(k) === address);
  if (exact) return routes[exact];
  const a = parts(address);
  let best: { story: string; score: number } | undefined;
  for (const key of keys) {
    const p = addressOf(key);
    if (p === undefined || !/[:*]/.test(p)) continue;
    const s = score(parts(p), a);
    const story = routes[key];
    if (story && s !== undefined && (!best || s > best.score)) best = { story, score: s };
  }
  return best?.story;
};
