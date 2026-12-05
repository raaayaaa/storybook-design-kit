// Design check: every word it shows, in one place.
import type { Issue, IssueLevel, Prop, Source } from './shared.ts';

export const W = {
  title: 'Off the design system',
  system: 'Compared with',
  source: {
    option: '',
    file: '',
    tailwind: 'Tailwind config',
    story: 'Story settings',
    css: 'CSS variables',
    house: 'This screen'
  } satisfies Record<Source, string>,
  reading: 'Reading…',
  outline: 'Outline issues on the screen',
  noIssues: 'Everything on this screen is from the design system.',
  /** No system: nothing close to a value the screen uses more. */
  noSlips: 'No value here is a slip off the ones this screen uses most.',
  /** No system: a value close to one the screen uses much more. */
  houseNear: 'Almost a common value',
  iconSet: 'Another icon set',
  seeAll: 'See all',
  seeFewer: 'See fewer',
  levels: {
    broken: 'Broken link',
    off: 'Not in the design system',
    near: 'Almost a token',
    theme: "Won't follow the theme"
  } satisfies Record<IssueLevel, string>,
  props: {
    copy: 'Component',
    look: 'Look',
    drawn: 'Component',
    token: 'Token',
    icon: 'Icon colour',
    iconSet: 'Icon set',
    iconSize: 'Icon size',
    text: 'Text colour',
    background: 'Background',
    border: 'Border',
    padding: 'Padding',
    margin: 'Margin',
    gap: 'Gap',
    radius: 'Corner radius',
    fontSize: 'Text size',
    lineHeight: 'Line height',
    fontWeight: 'Font weight',
    fontFamily: 'Font'
  } satisfies Record<Prop, string>,
  /** An issue's title. */
  name: (i: Issue): string => (i.prop === 'copy' ? `Copy of ${i.value}` : i.prop === 'look' ? `${i.value} with a changed look` : i.prop === 'drawn' ? (i.value === 'button' ? 'Button drawn by hand' : 'Box drawn by hand') : i.prop === 'iconSet' ? W.iconSet : i.common ? W.houseNear : W.levels[i.level]),
  /** The line under an issue's title: where, the value, and the token it is or is closest to. */
  detail: (i: Issue): string => {
    if (i.level === 'broken') return `The CSS uses var(--${i.to}), which is set nowhere: what it styles is dropped`;
    if (i.prop === 'copy') return `Made in ${i.token}. The design system has its own ${i.value}`;
    if (i.prop === 'look') return `${i.tokenValue} set in ${i.token}`;
    if (i.prop === 'drawn') return `In ${i.token}, not a design system component`;
    if (i.prop === 'iconSet') return `Icons from ${i.value} next to ${i.tokenValue} from ${i.token}: one icon set per app`;
    const where = `${i.state ? `${W.states[i.state] ?? i.state} ${W.props[i.prop].toLowerCase()}` : W.props[i.prop]} ${i.value}`;
    if (i.common) return `${where}. Used more on this screen: ${i.tokenValue} (${i.common} places)`;
    const tok = i.token ? `${i.token}${i.tokenValue && i.tokenValue !== i.value ? ` (${i.tokenValue})` : ''}` : '';
    if (i.level === 'off') return tok ? `${where}. Nearest: ${tok}` : where;
    if (i.level === 'near') return `${where}. The token is ${tok}`;
    return `${where} is ${tok}, typed by hand: stays the same in ${(i.themes ?? []).map(W.themeName).join(', ')}`;
  },
  states: { hover: 'Hover', focus: 'Focus', pressed: 'Pressed' } as Record<string, string>,
  times: (n: number) => (n > 1 ? `${n} places` : ''),
  /** A theme's name as people say it: 'high-contrast' -> 'High contrast', '' -> 'Default'. */
  themeName: (t: string) => (t ? (t.charAt(0).toUpperCase() + t.slice(1)).replace(/[-_]+/g, ' ') : 'Default')
};
