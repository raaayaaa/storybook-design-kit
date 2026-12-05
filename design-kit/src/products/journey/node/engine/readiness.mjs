// Rule 10: is the product ready to be mapped? The items are the gaps that stop a page or a line from being drawn:
// stories that error, pages that are not stories, stories with no component, controls with no role or name,
// no source of moves at all, states split across titles, no addresses (and why: no router, an unknown one).
// Ready / partly ready / not ready. An empty model (no pages, or no lines) is never ready.
import { isReadiness, reason } from './reasons.mjs';

/**
 * @param {object[]} evidence  the records the model was built from
 * @param {{ reasons: object[], pages?: Record<string, object> }} model
 * @returns {{ level: 'ready' | 'partly' | 'not-ready', items: object[] }}
 */
export const readiness = (evidence, model) => {
  const items = model.reasons.filter((r) => isReadiness(r.id));
  const hasMoves = evidence.some((r) => r.type === 'move' || (r.type === 'design' && r.links?.length));
  if (!hasMoves && !items.some((r) => r.id === 'no-moves')) items.push(reason('no-moves'));

  const pages = Object.values(model.pages ?? {});
  const stories = new Set(evidence.filter((r) => r.type === 'story').map((r) => r.id)).size;
  const add = (id, data) => { if (!items.some((r) => r.id === id)) items.push(reason(id, data)); };
  if (!pages.length) add(stories ? 'no-pages' : 'nothing-to-draw', { stories });
  const hasAddress = evidence.some((r) => r.type === 'route') || pages.some((p) => p.patterns?.length);
  if (!hasAddress) add('no-addresses', { stories });
  const links = model.links?.length ?? 0;
  if (hasMoves && pages.length && !links) add('no-links', { moves: evidence.filter((r) => r.type === 'move').length });

  const broken = new Set(items.filter((r) => ['address-no-story', 'seen-no-story', 'story-error'].includes(r.id)).map((r) => r.at));
  const mostBroken = pages.length > 0 && broken.size * 2 > pages.length;
  const level = !hasMoves || !pages.length || !links || mostBroken ? 'not-ready' : items.length ? 'partly' : 'ready';
  return { level, items };
};
