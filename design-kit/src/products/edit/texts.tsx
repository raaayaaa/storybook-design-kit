/** @jsxRuntime classic */
// Edit mode's card for the selected element: its text to type over and its styles, only what can be changed. Content reads
// the screen's texts (kit-ui/texts.ts) and the server says which can be changed: those are underlined on the screen.
import React from 'react';
import { useChannel, useStorybookApi } from 'storybook/manager-api';
import { Badge, Block, Muted, Section, TextArea } from '../../kit-ui/panel';
import { SPACE } from '../../kit-ui/sizes';
import { EVT_CLOSE, EVT_OPEN, EVT_TEXTS, readableOn, type TextsPayload } from '../../kit-ui/texts';
import { EVT_EDITABLE, EVT_LOCKS, EVT_LOCKS_CHECK, type Locks, type Picked } from './shared';

type Props = { active: boolean; picked: Picked; /** the styles, and whether there are none */ styles: React.ReactNode; bare: boolean; typed: (from: string, to: string) => void; inCode: (text: string) => string };

export const Selected = ({ active, picked, styles, bare, typed, inCode }: Props) => {
  const api = useStorybookApi();
  const storyId = api.getCurrentStoryData()?.id ?? '';
  const [payload, setPayload] = React.useState<TextsPayload>();
  const [locks, setLocks] = React.useState<Locks>({ story: '', why: {} });
  const asked = React.useRef(new Set<string>());
  const activeRef = React.useRef(active);
  activeRef.current = active;
  const emit = useChannel({
    [EVT_TEXTS]: (p: TextsPayload) => setPayload(p),
    [EVT_LOCKS]: (a: Locks) => setLocks((l) => ({ story: a.story, why: { ...(l.story === a.story ? l.why : {}), ...a.why } })),
    // a screen that started again (a reload) forgets that the texts are read
    storyRendered: () => activeRef.current && emit(EVT_OPEN)
  });
  React.useEffect(() => {
    emit(active ? EVT_OPEN : EVT_CLOSE);
    asked.current.clear();
  }, [active, storyId]);
  React.useEffect(() => () => void emit(EVT_CLOSE), []);

  const items = payload?.storyId === storyId ? payload.items : [];
  React.useEffect(() => {
    const texts = [...new Set(items.map((i) => inCode(i.text)))].filter((t) => t && !asked.current.has(t)).slice(0, 200);
    for (const t of texts) asked.current.add(t);
    if (texts.length) emit(EVT_LOCKS_CHECK, { story: storyId, texts });
  }, [payload, storyId]);
  // why a text can't be changed: '' when it can, undefined while the server looks
  const whyOf = (text: string) => (inCode(text) ? (locks.story === storyId ? locks.why[inCode(text)] : undefined) : '');
  const open = items.filter((i) => whyOf(i.text) === '').map((i) => i.text);
  React.useEffect(() => {
    emit(EVT_EDITABLE, { story: storyId, texts: open });
  }, [storyId, open.join('\n')]);

  if (!picked) return null;
  const item = items.find((i) => i.id === picked.textId);
  const why = item && whyOf(item.text);
  return (
    <Section title="Selected" icon="type">
      {item && why === '' ? (
        <Block gap={SPACE.tiny}>
          {item.badge ? <Badge label={item.badge.label} color={item.badge.color} textColor={readableOn(item.badge.color)} /> : null}
          <TextArea key={item.id} label="Text" value={item.text} note={item.detail} done={(to) => to && to !== item.text && typed(item.text, to)} />
        </Block>
      ) : null}
      {styles}
      {bare && (!item || why) ? (
        <Block>
          <Muted>Nothing to change here</Muted>
        </Block>
      ) : null}
    </Section>
  );
};
