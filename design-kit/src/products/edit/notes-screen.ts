// Notes on the screen: a numbered pin for each, its text on hover, and a box at the pin to write, resolve or delete one.
// Plain DOM in a shadow root, so it works whatever framework draws the stories. The manager saves (notes-card.tsx).
import { addons } from 'storybook/preview-api';
import { NOTES_CSS } from '../../kit-ui/notes.ts';
import { SPACE } from '../../kit-ui/sizes.ts';
import { EVT_NOTE_DO, EVT_NOTE_PLACED, EVT_NOTES_SHOW, MAX_NOTE, NOTE_TAGS, type Note, type NoteDo, type NotesShow } from './notes.ts';

let shown: NotesShow = { story: '', notes: [], placing: false, hidden: false, cursor: '', check: '' };
/** The note being written. */
let draft: { story: string; x: number; y: number } | null = null;
let open = '';
let peek = '';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: object = {}, ...children: (Node | string)[]) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};
const host = el('div');
// the kit's own marks: the checks leave them out
host.setAttribute('data-design-kit-ui', 'notes');
host.style.cssText = 'position:absolute;width:0;height:0;z-index:2147483647';
const pins = el('div');
const cursor = el('style');
host.attachShadow({ mode: 'open' }).append(el('style', { textContent: NOTES_CSS }), pins);
let box: HTMLElement | null = null;

export const isNote = (e: Event) => e.target === host;
export const isPlacing = () => shown.placing;

const root = () => document.getElementById('storybook-root') ?? document.body;
const send = (op: NoteDo['op'], story = shown.story) => addons.getChannel().emit(EVT_NOTE_DO, { story, op } satisfies NoteDo);

/** The pins follow the screen; the box stays beside its pin, inside the window. */
const place = () => {
  const r = root().getBoundingClientRect();
  host.hidden = !r.width || !r.height;
  host.style.left = `${r.left + scrollX}px`;
  host.style.top = `${r.top + scrollY}px`;
  for (const p of pins.querySelectorAll<HTMLElement>('.pin')) {
    p.style.left = `${Number(p.dataset.x) * r.width}px`;
    p.style.top = `${Number(p.dataset.y) * r.height}px`;
  }
  const at = draft ?? shown.notes.find((n) => n.id === (open || peek));
  if (!box || !at) return;
  const pin = { x: r.left + at.x * r.width, y: r.top + at.y * r.height };
  const gap = 13 + SPACE.small;
  const right = pin.x + gap + box.offsetWidth <= innerWidth - SPACE.medium;
  box.style.left = `${Math.max(SPACE.medium, right ? pin.x + gap : pin.x - gap - box.offsetWidth)}px`;
  box.style.top = `${Math.max(SPACE.medium, Math.min(pin.y - 13, innerHeight - box.offsetHeight - SPACE.medium))}px`;
};

const button = (textContent: string, onclick: () => void, className = '') => el('button', { type: 'button', textContent, onclick, className });

const writeBox = () => {
  const text = el('textarea', { rows: 1, maxLength: MAX_NOTE, placeholder: 'Write a note', ariaLabel: 'Write a note' });
  text.onkeydown = (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    keep();
  };
  const tag = el('select', { ariaLabel: 'For' }, ...['', ...NOTE_TAGS].map((value) => el('option', { value, textContent: value || 'Anyone' })));
  return el('div', { className: 'box' }, text, el('div', { className: 'acts' }, tag, button('Cancel', () => close()), button('Add', keep, 'go')));
};
const readBox = (n: Note) => {
  const small = [n.tag, n.resolved ? 'Resolved' : ''].filter(Boolean).join(' · ');
  const b = el('div', { className: open ? 'box' : 'box peek' }, n.text, ...(small ? [el('small', { textContent: small })] : []));
  const act = (op: NoteDo['op']) => () => {
    close();
    send(op);
  };
  if (open) b.append(el('div', { className: 'acts' }, button(n.resolved ? 'Reopen' : 'Resolve', act({ op: 'resolve', id: n.id, resolved: !n.resolved })), button('Delete', act({ op: 'delete', id: n.id }))));
  return b;
};
const drawBox = () => {
  const note = shown.notes.find((n) => n.id === (open || peek));
  box?.remove();
  box = draft ? writeBox() : note ? readBox(note) : null;
  if (box) host.shadowRoot!.append(box);
  place();
  if (draft) box?.querySelector('textarea')?.focus();
};

const drawPins = () => {
  const pin = (n: { x: number; y: number }, label: string, props: Partial<HTMLButtonElement>) => {
    const b = el('button', { type: 'button', className: 'pin', textContent: label, ...props });
    Object.assign(b.dataset, { x: n.x, y: n.y });
    return b;
  };
  const look = (id: string) => () => {
    if (open || draft || peek === id) return;
    peek = id;
    drawBox();
  };
  const all = shown.notes.map((n, i) => {
    const b = pin(n, String(i + 1), {
      ariaLabel: `Note ${i + 1}`,
      onmouseenter: look(n.id),
      onmouseleave: look(''),
      onfocus: look(n.id),
      onblur: look(''),
      onclick: () => {
        keep();
        open = open === n.id ? '' : n.id;
        peek = '';
        drawBox();
      }
    });
    if (n.resolved) {
      b.classList.add('done');
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${shown.check}"/></svg>`;
    }
    return b;
  });
  if (draft) all.push(pin(draft, String(all.length + 1), { disabled: true }));
  pins.replaceChildren(...all);
  if (!host.isConnected) document.body.append(host);
  place();
};

const close = () => {
  draft = null;
  open = peek = '';
  drawPins();
  drawBox();
};
/** The note being written is saved; an empty one goes. */
const keep = () => {
  if (!draft) return;
  const { story, x, y } = draft;
  const text = box?.querySelector('textarea')?.value.trim();
  const tag = box?.querySelector('select')?.value;
  close();
  if (text) send({ op: 'add', note: { x, y, text, tag } }, story);
};

const placed = () => {
  shown = { ...shown, placing: false };
  cursor.remove();
  addons.getChannel().emit(EVT_NOTE_PLACED);
};
// while a note is placed the app doesn't feel the click; a click outside the box keeps the note and closes it
for (const kind of ['pointerdown', 'mousedown', 'click'] as const)
  addEventListener(
    kind,
    (e) => {
      if (isNote(e)) return;
      if (shown.placing) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (kind !== 'click') return;
        const r = root().getBoundingClientRect();
        const part = (n: number) => Math.min(1, Math.max(0, n));
        draft = { story: shown.story, x: part((e.clientX - r.left) / r.width), y: part((e.clientY - r.top) / r.height) };
        open = peek = '';
        placed();
        drawPins();
        drawBox();
      } else if (kind === 'pointerdown' && draft) keep();
      else if (kind === 'pointerdown' && open) close();
    },
    true
  );
addEventListener(
  'keydown',
  (e) => {
    if (e.key !== 'Escape' || !(shown.placing || draft || open)) return;
    e.stopImmediatePropagation();
    if (shown.placing) placed();
    else close();
  },
  true
);
// keys typed in a note are not Storybook's shortcuts
host.addEventListener('keydown', (e) => e.stopPropagation());
addEventListener('resize', place);
addEventListener('scroll', place, true);

export const listenNotes = (channel: ReturnType<typeof addons.getChannel>) => {
  new ResizeObserver(place).observe(root());
  channel.on(EVT_NOTES_SHOW, (m: NotesShow) => {
    // another screen, another note or notes hidden: what was written is saved first
    if (draft && (m.story !== draft.story || m.placing || m.hidden)) keep();
    if (m.story !== shown.story) open = peek = '';
    shown = m;
    cursor.textContent = `* { cursor: ${m.cursor} !important; }`;
    if (m.placing) document.head.append(cursor);
    else cursor.remove();
    drawPins();
    if (!draft) drawBox();
  });
};
