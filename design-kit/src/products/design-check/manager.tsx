/** @jsxRuntime classic */
// Design check, manager side: the "Off the design system" card in the Design kit tab: what the screen was compared with and
// what on it is off. The preview reads; this only shows.
import React from 'react';
import { addons, useStorybookApi } from 'storybook/manager-api';
import { STORY_RENDERED } from 'storybook/internal/core-events';
import { KIT } from '../../kit-ui/colours';
import { answerStore, IssueList, isScreenNow, useIssues } from '../../kit-ui/issues-card';
import { Block, Muted, Row, Section, SwitchRow } from '../../kit-ui/panel';
import { addToTab, setTabCount } from '../../kit-ui/tabs';
import { EVT_CLOSE, EVT_OPEN, EVT_SHOW, EVT_SYSTEM, type Summary } from './shared';
import { W } from './words';
import { Tip } from '../../kit-ui/tip';

const ADDON_ID = `${__KIT_NAME__}/design-check`;
const FIRST_ROWS = 8;

// The screen is checked after every render while the product is on, so the tab shows its number before it is opened.
const answer = answerStore<Summary>();

// where it came from, in a few words: the file's name (its path in the tooltip), or what kind of place
const sourceText = (s: Summary) => (s.source === 'option' || s.source === 'file' ? s.from.split('/').pop() || s.from : W.source[s.source]);

const Card = ({ active: shown }: { active: boolean }) => {
  const api = useStorybookApi();
  const isScreen = isScreenNow(api);
  const storyId = api.getCurrentStoryData()?.id;
  const summary = answer.use();
  const mine = isScreen && summary?.storyId === storyId ? summary : undefined;
  const card = useIssues({ shown, isScreen, storyId, answer: summary, open: EVT_OPEN, show: EVT_SHOW });
  const house = mine?.source === 'house';
  const list = mine?.issues ?? [];
  return (
    <Section title={W.title} icon="palette">
      {!isScreen ? null : !mine ? (
        <Block>
          <Muted>{W.reading}</Muted>
        </Block>
      ) : (
        <>
          <Row label={W.system} note={mine.note}>
            {mine.from ? (
              <Tip text={mine.from}>
                <span tabIndex={0}>
                  <Muted>{sourceText(mine)}</Muted>
                </span>
              </Tip>
            ) : (
              <Muted>{sourceText(mine)}</Muted>
            )}
          </Row>
          <SwitchRow label={W.outline} on={card.outline} disabled={!list.length} set={card.setOutline} />
          {!list.length ? (
            <Block>
              <Muted>{house ? W.noSlips : W.noIssues}</Muted>
            </Block>
          ) : (
            <IssueList
              card={card}
              rows={list.map((i) => ({ id: i.id, n: i.n, title: W.name(i), beside: W.times(i.count), detail: W.detail(i) }))}
              first={FIRST_ROWS}
              part={() => ''}
              badge={{ background: KIT.design.issue, color: KIT.design.issueText }}
              mark="data-dk-design-issue"
              words={W}
            />
          )}
        </>
      )}
    </Section>
  );
};

addons.register(ADDON_ID, (api) => {
  addToTab('kit', { id: 'design-check', order: 60, render: (active) => <Card active={active} /> });
  api.on(EVT_SYSTEM, (s: Summary) => {
    answer.set(s);
    setTabCount('kit', 'design-check', s.storyId === api.getCurrentStoryData()?.id ? s.issues.length : 0);
  });
  api.on(STORY_RENDERED, () => {
    const screen = isScreenNow(api);
    if (!screen) setTabCount('kit', 'design-check', 0);
    api.emit(screen ? EVT_OPEN : EVT_CLOSE);
  });
});

export {};
