// Design kit: the kit's tools on one page, as in the first Pawprint. A picture of this Storybook with numbered spots, then one
// group per place with a row per tool, each with "Try it". The icons are the kit's own (read from design-kit/src/kit-ui/icons).
import { KIT_ICONS } from '../../design-kit/src/kit-ui/icons';
import shot from './storybook.jpg';
import './DesignKit.css';

type Icon = keyof typeof KIT_ICONS;
type Row = { icon: Icon; title: string; text: string; globals?: string; panel?: 'kit' | 'content' | 'edit'; map?: boolean; story?: string };
type Group = { n: number; label: string; note?: string; rows: Row[] };

// Edit writes into the code, so it runs only in `storybook dev`, not in a published Storybook
const LOCAL = import.meta.env.DEV;
const SCREEN = 'journeys-home-home--default';
const MAP = 'journeys-journey-map--journey-map';

// where the numbers sit on the picture, in % of its width and height
const MARKS = [
  { n: 1, left: '31%', top: '6.5%', text: "Top bar: the kit's buttons" },
  { n: 2, left: '74.5%', top: '7%', text: "Add-ons panel: the design kit's tabs" },
  { n: 3, left: '17.5%', top: '26%', text: "Side menu: the journey map, then each part's screens" }
];

const GROUPS: Group[] = [
  {
    n: 1,
    label: 'Top bar',
    rows: [
      { icon: 'devices', title: 'Side by side', text: 'Phone, tablet and desktop side by side.', globals: 'screenThree:on' },
      { icon: 'zoomIn', title: 'Zoom', text: 'Zoom in and out on a sized screen: Cmd + scroll, or the zoom box in the top bar.' },
      { icon: 'frame', title: 'Layout guides', text: "The screen's margins, top and bottom padding and content column, read from the app's CSS.", globals: 'layoutGuides:on' },
      { icon: 'construction', title: 'Hide work in progress', text: 'Shows only finished screens. One click shows the rest again.', globals: 'reviewMode:on', story: 'journeys-walk-walk-history--empty' },
      { icon: 'pointer', title: 'Click-through', text: 'Buttons and links on a screen open the screen they lead to, like the real app.', globals: 'clickThrough:on' },
      { icon: 'qrCode', title: 'Share', text: 'Open this screen on your phone, or put it inside another page.' }
    ]
  },
  {
    n: 2,
    label: 'Add-ons panel: Design kit tab',
    rows: [
      { icon: 'phone', title: 'Screen size', text: 'Native app or web, phone, tablet or desktop, portrait or landscape, frame on or off.', globals: 'screenSize:phone;screenFrame:on', panel: 'kit' },
      { icon: 'eye', title: 'Simulate', text: 'See the screen as others do: colour blindness, bigger text, the smallest screen, inverted or forced colours, text spacing, reduced motion.', globals: 'vision:deuteranopia', panel: 'kit' },
      { icon: 'scan', title: 'Highlight on the screen', text: 'Marks on the screen: tap targets under 44 px, the keyboard order, and what shows no focus ring.', globals: 'focusOrder:on', panel: 'kit' },
      { icon: 'a11y', title: 'Accessibility issues', text: "The kit's own accessibility checks on this screen, numbered on a list and on the screen." },
      { icon: 'contrast', title: 'Mode', text: "Light, dark and high contrast: the app's own when it has them, else a rough look from its own colours.", globals: 'modeTheme:dark', panel: 'kit' },
      { icon: 'palette', title: 'Off the design system', text: "What on the screen isn't from the app's design system (a tokens file, Tailwind, CSS variables)." }
    ]
  },
  {
    n: 2,
    label: 'Add-ons panel: Content tab',
    rows: [{ icon: 'globe', title: 'Test the text', text: 'Longer text, pretend scripts (not real languages) and Eastern digits, to see what breaks.', globals: 'pretendLength:long', panel: 'content' }]
  },
  {
    n: 2,
    label: 'Add-ons panel: Edit tab',
    note: 'Edit saves into the code, so it only works when you run this Storybook on your computer with the code. The online demo doesn\'t have it.',
    rows: [
      { icon: 'squarePen', title: 'Edit mode', text: 'Double-click a text on the screen and type. Also text sizes, colours, spacing and notes. Saved into the code.', panel: 'edit' },
      { icon: 'move', title: 'Edit journeys layout', text: "On a journey map: move screens and lines. Saved into the project's files.", map: true, panel: 'edit' }
    ]
  },
  {
    n: 3,
    label: 'Side menu: journey maps',
    rows: [{ icon: 'map', title: 'Journey maps', text: 'The app drawn as a map of its real screens, in stages, with the links between them.', map: true }]
  }
];

const KitIcon = ({ name }: { name: Icon }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {(KIT_ICONS[name] as readonly string[]).map((d) => (
      <path key={d} d={d} />
    ))}
  </svg>
);

/* The address that opens the tool in Storybook: the screen or a map, its settings, its tab. */
const tryHref = (r: Row) => {
  const top = window.parent.location;
  const g = r.globals ? `&globals=${r.globals}` : '';
  const panel = r.panel ? `&addonPanel=${encodeURIComponent(`storybook-design-kit/tab/${r.panel}`)}` : '';
  return `${top.pathname}?path=/story/${r.story ?? (r.map ? MAP : SCREEN)}${g}${panel}`;
};

export function DesignKit() {
  return (
    <div className="dkg-page">
      <div className="dkg">
        <header className="dkg__head">
          <h1>Design kit</h1>
          <p>The design kit adds design tools to this Storybook. Storybook's own parts stay as they are.</p>
        </header>
        <figure className="dkg__shot">
          <img src={shot} width="1440" height="900" alt="This Storybook with the design kit: the side menu, the top bar, a screen and the add-ons panel" />
          {MARKS.map((m) => (
            <span className="dkg__mk" key={m.n} style={{ left: m.left, top: m.top }} aria-hidden="true">
              <span className="dkg__num">{m.n}</span>
            </span>
          ))}
        </figure>
        <ul className="dkg__legend" role="list">
          {MARKS.map((m) => (
            <li key={m.n}>
              <span className="dkg__num">{m.n}</span>
              {m.text}
            </li>
          ))}
        </ul>
        {GROUPS.map((g) => (
          <section className="dkg__group" key={g.label} aria-label={`${g.n} ${g.label}`}>
            <h2 className="dkg__label">
              <span className="dkg__num">{g.n}</span>
              {g.label}
            </h2>
            {g.note && !LOCAL ? <p className="dkg__gnote">{g.note}</p> : null}
            <ul className="dkg__rows">
              {g.rows.map((r) => (
                <li className="dkg__row" key={r.title}>
                  <h3 className="dkg__name">
                    <KitIcon name={r.icon} />
                    {r.title}
                  </h3>
                  <p className="dkg__text">{r.text}</p>
                  {(r.globals || r.panel || r.map) && !(r.panel === 'edit' && !LOCAL) ? (
                    // a button, not a link: the kit's Click-through catches links on a screen
                    <button type="button" className="dkg__try" onClick={() => window.parent.location.assign(tryHref(r))}>
                      Try it
                    </button>
                  ) : (
                    <span />
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
