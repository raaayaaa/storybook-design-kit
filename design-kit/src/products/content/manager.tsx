/** @jsxRuntime classic */
// Content, manager side: its card in the Content tab. Pretend language, digits, length and direction.
import React from 'react';
import { addons, useGlobals } from 'storybook/manager-api';
import { Row, Section, Segmented, SelectBox } from '../../kit-ui/panel';
import { addToTab } from '../../kit-ui/tabs';
import { G_DIGITS, G_DIRECTION, G_LANGUAGE, G_LENGTH, LANGUAGES, RTL_LANGUAGES } from './shared';

const ADDON_ID = `${__KIT_NAME__}/content`;

// True when the product itself switched the direction to right to left (a script that reads that way), so it switches back by itself.
let flipped = false;

const Body = () => {
  const [globals, updateGlobals] = useGlobals();

  const value = (name: string, fallback: string) => (typeof globals[name] === 'string' ? (globals[name] as string) : fallback);
  const language = value(G_LANGUAGE, 'off');
  const rtl = value(G_DIRECTION, 'ltr') === 'rtl';

  const pickLanguage = (next: string) => {
    const update: Record<string, string> = { [G_LANGUAGE]: next };
    if (RTL_LANGUAGES.includes(next) && !rtl) {
      update[G_DIRECTION] = 'rtl';
      flipped = true;
    } else if (!RTL_LANGUAGES.includes(next) && flipped) {
      update[G_DIRECTION] = '';
      flipped = false;
    }
    updateGlobals(update);
  };
  const pickDirection = (next: string) => {
    flipped = false; // the person chose: the product leaves it alone from now on
    updateGlobals({ [G_DIRECTION]: next });
  };

  return (
    <Section title="Test the text" icon="globe">
      <Row label="Direction">
        <Segmented label="Direction" items={[['ltr', 'LTR'], ['rtl', 'RTL']]} current={rtl ? 'rtl' : 'ltr'} pick={pickDirection} />
      </Row>
      <Row label="Text length">
        <Segmented label="Length" items={[['off', 'Normal'], ['long', 'Long (+40%)']]} current={value(G_LENGTH, 'off')} pick={(v) => updateGlobals({ [G_LENGTH]: v })} />
      </Row>
      <Row label="Pretend script" labelFor="dk-language">
        <SelectBox id="dk-language" label="Script" items={LANGUAGES.map((l) => [l.value, l.label] as const)} current={language} pick={pickLanguage} />
      </Row>
      <Row label="Digits">
        <Segmented label="Digits" items={[['western', 'Western 123'], ['eastern', 'Eastern ۱۲۳']]} current={value(G_DIGITS, 'western')} pick={(v) => updateGlobals({ [G_DIGITS]: v })} />
      </Row>
    </Section>
  );
};

addons.register(ADDON_ID, () => {
  addToTab('content', { id: 'content', order: 10, render: () => <Body /> });
});

// Makes the file a module for the bundler, so the entry is not wrapped.
export {};
