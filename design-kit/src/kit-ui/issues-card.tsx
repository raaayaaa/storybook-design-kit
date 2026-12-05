/** @jsxRuntime classic */
// What every card of issues shares (Accessibility issues, Off the design system): when it is live, what is outlined and picked,
// and the numbered list with its "see all".
import React from 'react';
import { addons, useChannel, useStorybookState, type API } from 'storybook/manager-api';
import { Block, QuietButton, usePanel } from './panel';
import { onReload } from './reload';
import { SPACE, TEXT } from './sizes';
import { tabId } from './tabs';

/** A screen is shown: a story, not a map or a docs page. */
export const isScreenNow = (api: API): boolean => {
  const s = api.getCurrentStoryData() as { type?: string; tags?: string[] } | undefined;
  return s?.type === 'story' && !s.tags?.includes('kind:map');
};

/** The last answer of a check that runs also while its card is closed. */
export const answerStore = <T,>() => {
  let last: T | undefined;
  const subs = new Set<() => void>();
  return {
    set: (next: T) => {
      last = next;
      subs.forEach((f) => f());
    },
    use: () => React.useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => last)
  };
};

/** The card's state, and its messages to the screen: `open` asks for a fresh look, `show` says what to outline. */
export const useIssues = (o: { shown: boolean; isScreen: boolean; storyId: string | undefined; answer: unknown; open: string; show: string }) => {
  // Storybook does not draw a tab again when another one opens: its own state says which tab is open, and whether the panel shows.
  const state = useStorybookState() as unknown as { selectedPanel?: string; layout?: { showPanel?: boolean } };
  const live = (state.selectedPanel ? state.selectedPanel === tabId('kit') : o.shown) && state.layout?.showPanel !== false && o.isScreen;
  const emit = useChannel({});
  const [outline, setOutline] = React.useState(false);
  const [pick, setPick] = React.useState<string | null>(null);
  const [all, setAll] = React.useState(false);
  React.useEffect(() => {
    if (live) emit(o.open);
  }, [live, o.storyId]);
  React.useEffect(() => setPick(null), [o.storyId]);
  React.useEffect(() => onReload(addons.getChannel(), () => (setOutline(false), setPick(null))), []);
  React.useEffect(() => {
    emit(o.show, { outline: live && outline, pick: live ? pick : null });
  }, [live, outline, pick, o.storyId, o.answer]);
  React.useEffect(() => () => emit(o.show, { outline: false, pick: null }), []);
  return { outline, setOutline, pick, setPick, all, setAll };
};

export type IssueRow = { id: string; n: number; title: string; beside: string; detail: string; small?: string };
type Props = {
  card: ReturnType<typeof useIssues>;
  rows: IssueRow[];
  /** How many show before "see all". */
  first: number;
  /** A label over a row that starts a new part of the list. */
  part: (index: number) => string;
  /** The number's colours and corners: as on the screen. */
  badge: React.CSSProperties;
  /** The attribute that holds a row's id. */
  mark: string;
  words: { seeAll: string; seeFewer: string };
};
export const IssueList = ({ card, rows, first, part, badge, mark, words }: Props) => {
  const P = usePanel();
  return (
    <>
      <div role="list" style={{ padding: `${SPACE.tiny}px 0` }}>
        {(card.all ? rows : rows.slice(0, first)).map((r, i) => (
          <div role="listitem" key={r.id}>
            {part(i) ? <div style={{ padding: `${SPACE.medium}px ${SPACE.card}px ${SPACE.hair}px`, fontSize: TEXT.small, fontWeight: 700, color: P.muted }}>{part(i)}</div> : null}
            <button
              type="button"
              {...{ [mark]: r.id }}
              aria-pressed={card.pick === r.id}
              onClick={() => card.setPick(card.pick === r.id ? null : r.id)}
              style={{ display: 'flex', gap: SPACE.row, width: '100%', textAlign: 'start', font: 'inherit', fontSize: TEXT.body, lineHeight: '18px', color: P.text, background: card.pick === r.id ? P.well : 'transparent', border: 'none', padding: `${SPACE.small}px ${SPACE.card}px`, cursor: 'pointer' }}
            >
              <span aria-hidden="true" style={{ flex: 'none', minWidth: 20, height: 20, boxSizing: 'border-box', padding: `0 ${SPACE.small}px`, fontSize: TEXT.small, fontWeight: 700, lineHeight: '20px', textAlign: 'center', ...badge }}>
                {r.n}
              </span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: SPACE.hair, minWidth: 0 }}>
                <span style={{ overflowWrap: 'anywhere' }}>
                  <span style={{ fontWeight: 700 }}>{r.title}</span> <span style={{ color: P.muted }}>{r.beside}</span>
                </span>
                <span style={{ overflowWrap: 'anywhere' }}>{r.detail}</span>
                {r.small ? <span style={{ fontSize: TEXT.small, color: P.muted, overflowWrap: 'anywhere' }}>{r.small}</span> : null}
              </span>
            </button>
          </div>
        ))}
      </div>
      {rows.length > first ? (
        <Block>
          <span>
            <QuietButton onClick={() => card.setAll(!card.all)} expanded={card.all}>
              {card.all ? words.seeFewer : words.seeAll}
            </QuietButton>
          </span>
        </Block>
      ) : null}
    </>
  );
};
