// The size picked in Storybook's own viewport toolbar (or set by the project), in px. Pure, shared by the products.
const px = (v: unknown) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+(\.\d+)?(px)?$/.test(v.trim()) ? parseFloat(v) : NaN;
  return Number.isFinite(n) && n >= 200 && n <= 4000 ? Math.round(n) : null;
};
type ViewportOption = { styles?: { width?: unknown; height?: unknown } };
// Storybook's own toolbar sizes, used when a project lists none (storybook/viewport MINIMAL_VIEWPORTS; not a manager global, so copied).
const STORYBOOK_VIEWPORTS: Record<string, ViewportOption> = {
  mobile1: { styles: { width: '320px', height: '568px' } },
  mobile2: { styles: { width: '414px', height: '896px' } },
  tablet: { styles: { width: '834px', height: '1112px' } },
  desktop: { styles: { width: '1280px', height: '1024px' } }
};
export type ViewportParam = { options?: Record<string, ViewportOption>; viewports?: Record<string, ViewportOption> };
/** Storybook 10: { value, isRotated }; older: the key. Nothing picked: null. */
export const viewportSize = (globals: Record<string, unknown> | undefined, param: ViewportParam | undefined): { w: number; h: number } | null => {
  const g = globals?.viewport as { value?: string; isRotated?: boolean } | string | undefined;
  const key = typeof g === 'string' ? g : g?.value;
  const opt = key ? ((param?.options ?? param?.viewports)?.[key] ?? STORYBOOK_VIEWPORTS[key]) : undefined;
  const w = px(opt?.styles?.width), h = px(opt?.styles?.height);
  if (!w || !h) return null;
  return typeof g === 'object' && g?.isRotated ? { w: h, h: w } : { w, h };
};
