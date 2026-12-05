// The Notes card: shows or hides the notes on the screen and starts a new one. Notes are written on the screen itself
// (notes-screen.ts) and saved at once in design/edits/notes.
import React, { useSyncExternalStore } from 'react';
import { type API } from 'storybook/manager-api';
import { DOCS_RENDERED, STORY_RENDERED } from 'storybook/internal/core-events';
import { KIT } from '../../kit-ui/colours';
import { KIT_ICONS } from '../../kit-ui/icons';
import { QuietButton, Row, Section, SwitchRow } from '../../kit-ui/panel';
import { addToTab } from '../../kit-ui/tabs';
import { EVT_NOTE_DO, EVT_NOTE_PLACED, EVT_NOTES, EVT_NOTES_ASK, EVT_NOTES_SHOW, type Note, type NoteDo, type NotesShow } from './notes';
import { readStored, writeStored } from '../../kit-ui/stored';

const HIDDEN_KEY = `${__KIT_NAME__}:notes-hidden`;
const PLACING_CLASS = 'dk-placing-note';
// the card's icon as the pointer, its middle on the spot
const CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="${KIT.note.pin}" stroke="${KIT.note.text}" stroke-width="1.5" stroke-linejoin="round">${KIT_ICONS.stickyNote.map((d) => `<path d="${d}"/>`).join('')}</svg>`
)}") 14 14, crosshair`;

type State = { story: string; notes: Note[]; placing: boolean; hidden: boolean };
let state: State = { story: '', notes: [], placing: false, hidden: readStored(HIDDEN_KEY) === 'yes' };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  writeStored(HIDDEN_KEY, state.hidden ? 'yes' : 'no');
  document.documentElement.classList.toggle(PLACING_CLASS, state.placing);
  listeners.forEach((f) => f());
};
const useNotes = () => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => state);

const NotesCard = () => {
  const n = useNotes();
  if (!n.story) return null;
  return (
    <Section title="Notes" icon="stickyNote" count={n.notes.length}>
      <SwitchRow label="Show on screen" on={!n.hidden} set={(on) => set({ hidden: !on, placing: false })} />
      <Row label="New note">
        <QuietButton onClick={() => set({ placing: !n.placing, hidden: false })}>{n.placing ? 'Cancel' : 'Add note'}</QuietButton>
      </Row>
    </Section>
  );
};

export const registerNotes = (api: API) => {
  addToTab('edit', { id: 'edit-notes', order: 9, on: 'screen', render: () => <NotesCard /> });
  const css = document.createElement('style');
  css.textContent = `html.${PLACING_CLASS} * { cursor: ${CURSOR} !important; }`;
  document.head.append(css);

  let asked = 0;
  const ask = (story: string, op?: NoteDo['op']) => api.emit(EVT_NOTES_ASK, { id: ++asked, story, ...(op ? { op } : {}) });
  const show = () => {
    const { story, notes, placing, hidden } = state;
    api.emit(EVT_NOTES_SHOW, { story, notes: hidden ? [] : notes, placing, hidden, cursor: CURSOR, check: KIT_ICONS.check[0] } satisfies NotesShow);
  };
  listeners.add(show);
  const opened = () => {
    const s = api.getCurrentStoryData() as { id: string; type?: string; tags?: string[] } | undefined;
    const story = s?.type === 'story' && !s.tags?.includes('kind:map') ? s.id : '';
    if (story !== state.story) set({ story, notes: [], placing: false });
    else show();
    if (story) ask(story);
  };
  api.on(STORY_RENDERED, opened);
  api.on(DOCS_RENDERED, opened);
  api.on(EVT_NOTES, (a: { story: string; notes?: Note[]; error?: string }) => {
    if (a.error) api.addNotification({ id: `${__KIT_NAME__}/notes`, content: { headline: 'Note not saved', subHeadline: a.error } });
    if (a.story === state.story) set({ notes: a.notes ?? [] });
  });
  api.on(EVT_NOTE_DO, ({ story, op }: NoteDo) => ask(story, op));
  api.on(EVT_NOTE_PLACED, () => set({ placing: false }));
  // Escape stops placing a note, before it ends Edit mode
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !state.placing) return;
      e.stopImmediatePropagation();
      set({ placing: false });
    },
    true
  );
};
