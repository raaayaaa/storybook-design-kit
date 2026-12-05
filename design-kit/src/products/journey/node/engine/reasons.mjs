// The reasons list: every gap the engine can name, in two voices. `words` is for the designer (plain, neutral,
// one sentence); `agent` is the technical detail behind "Copy for my agent", filled from the gap's data.
// `who` is who usually fixes it. This list is the backbone of the guide.
//
// DRAFT WORDING. Nothing here is final.

export const DRAFT = 'draft wording';

/** @typedef {{ id: string, words: string, agent: string, who: 'designer' | 'developer', readiness?: boolean }} ReasonDef */

/** @type {ReasonDef[]} */
export const REASONS = [
  {
    id: 'unsupported-file',
    words: 'This page is written in a file type the code reader cannot read yet, so its lines come only from other sources.',
    agent: 'Code reader skipped {file}: file type not supported. Page {at}. Lines for it need a running-app crawl or design data.',
    who: 'developer'
  },
  {
    id: 'moves-by-screen-name',
    words: 'This page moves to other pages by a screen name instead of an address, so the code alone does not show where it goes.',
    agent: 'Navigation by screen name "{target}" at {file}:{line} (page {at}); no address to match against the route table.',
    who: 'developer'
  },
  {
    id: 'move-wired-elsewhere',
    words: 'The buttons on this page are connected to other pages in a different file, so the page itself does not show where they go.',
    agent: 'Handlers {handlers} for component {component} are passed in from {file}:{line}; the page file has no navigation of its own (page {at}).',
    who: 'developer'
  },
  {
    id: 'story-buttons-off',
    words: 'The buttons in this page\'s story are switched off, and no other source showed where they go.',
    agent: 'Story {at} passes stand-in handlers ({handlers}) in its args, and no seen or code move from it exists.',
    who: 'developer'
  },
  {
    id: 'address-no-story',
    words: 'This address has no story yet, so its page shows as an empty frame.',
    agent: 'Route {pattern}[ (component {component})][ in {file}] matched no story: no story meta names that component.',
    who: 'developer',
    readiness: true
  },
  {
    id: 'seen-no-story',
    words: 'This page was seen in the running app, but no address in the code and no story show it, so it is an empty frame.',
    agent: 'Address {pattern} was reached in the running app (crawl); no route record fits it and no story is joined to it.',
    who: 'developer',
    readiness: true
  },
  {
    id: 'story-no-component',
    words: 'This story does not say which component it shows, so it cannot be linked to its code.',
    agent: 'Story {at} ({file}) has no `component` in its meta; the join address -> component -> story cannot use it.',
    who: 'developer',
    readiness: true
  },
  {
    id: 'not-reached',
    words: 'No journey reaches this page.',
    agent: 'Page {at} is not on any journey walk (no non-everywhere link leads to it from a journey start).',
    who: 'designer'
  },
  {
    id: 'two-answers',
    words: 'Two sources give different pages for this one button, so both lines are shown until one is confirmed.',
    agent: 'Control "{words}" on {at} goes to {targets} depending on the source ({sources}).',
    who: 'developer'
  },
  {
    id: 'pressed-nothing',
    words: 'Pressing this button did nothing.',
    agent: 'Pressed "{words}" on {at}: no address change, no dialog, no change to the page.',
    who: 'developer'
  },
  {
    id: 'not-pressed',
    words: 'This button was not pressed on purpose, because its words suggest it could change or remove something.',
    agent: 'Skipped "{words}" on {at}: matched the word "{word}". Confirm its target by design data or code.',
    who: 'designer'
  },
  {
    id: 'story-error',
    words: 'This story shows an error instead of the page.',
    agent: 'Story {at} rendered an error: {error}',
    who: 'developer',
    readiness: true
  },
  {
    id: 'no-role-or-name',
    words: 'This clickable area has no button or link role and no name, so it is hard to tell that it leads somewhere.',
    agent: 'Click handler on a <{tag}> with no role{alsoName} on page {at}[, at {where}].[ Signals: {signals}.]',
    who: 'developer',
    readiness: true
  },
  {
    id: 'states-split',
    words: 'This page\'s states sit under more than one title, so they do not show together.',
    agent: 'Titles {titles} all show component {component}; {title} was taken as the page, the others placed as its states.',
    who: 'developer',
    readiness: true
  },
  {
    id: 'page-only-component',
    words: 'This page exists only as a small part story, with no story that shows the whole page.',
    agent: 'Route {pattern} joins to {at} (title "{title}"), outside the folder "{folder}" where the other pages sit.',
    who: 'developer',
    readiness: true
  },
  {
    id: 'no-moves',
    words: 'No source has shown any moves between pages yet, so the map has no lines.',
    agent: 'Evidence has no move records at all (no code moves, no seen moves, no design links).',
    who: 'developer',
    readiness: true
  },
  {
    id: 'no-pages',
    words: 'This story library has components but no pages, so there is no journey to draw.',
    agent: '{stories} stories, none joined to an address, reached by a move from a page, or in a screens folder; the model has 0 pages.',
    who: 'developer',
    readiness: true
  },
  {
    id: 'nothing-to-draw',
    words: 'No stories, addresses or pages were found, so there is nothing to draw yet.',
    agent: 'Evidence has no story records, no route records and no move that reached a page: the model has 0 pages.',
    who: 'developer',
    readiness: true
  },
  {
    id: 'no-addresses',
    words: 'No addresses were found for this product, so its pages cannot be tied to the running app.',
    agent: 'No route records from any source and no page with an address ({stories} stories). Discovery or a crawl gives addresses.',
    who: 'developer',
    readiness: true
  },
  {
    id: 'no-links',
    words: 'Moves were found, but none of them joins two pages, so the map has no lines.',
    agent: '{moves} move records, 0 links between pages: every move had an end the model could not place (see the address-unknown reasons).',
    who: 'developer',
    readiness: true
  },
  {
    id: 'unknown-router',
    words: 'The app uses a router the code reader does not know yet, so its addresses come only from the running app.',
    agent: 'Discovery: {words}.',
    who: 'developer',
    readiness: true
  },
  {
    id: 'no-router',
    words: 'No router was found in the code, so the app\'s addresses come only from the running app.',
    agent: 'Discovery: {words}.',
    who: 'developer',
    readiness: true
  },
  {
    id: 'goal-unclear',
    words: 'The end of this journey could not be worked out, so every line is shown as a side path.',
    agent: 'Journey "{title}" from {start}: longest-walk ends are {candidates}; no single end with a timer or with no way forward.',
    who: 'designer'
  },
  {
    id: 'goal-not-found',
    words: 'This journey\'s end page could not be found, so every line is shown as a side path.',
    agent: 'Design journey "{title}" names goal "{goal}", which matches no page id, address or page name. No other goal was used instead.',
    who: 'designer'
  },
  {
    id: 'story-conflict',
    words: 'Two sources describe this story differently, so it may show under the wrong page.',
    agent: 'Story id {at} comes with different {fields}: {values}. Used: {used} (the first by name, whatever the order of the sources).',
    who: 'developer'
  },
  {
    id: 'route-conflict',
    words: 'Sources join this address to different pages, so one was picked until it is confirmed.',
    agent: 'Route {pattern} joins to {pages} depending on the source; {page} was used (the page named like the component, then by id).',
    who: 'developer'
  },
  {
    id: 'start-not-found',
    words: 'This journey\'s first page could not be found.',
    agent: 'Design journey "{title}" names start "{start}", which matches no page id, address or page name.',
    who: 'designer'
  },
  {
    id: 'address-unknown',
    words: 'This button goes to an address the app does not list.',
    agent: 'Move from {at} via "{words}" to {address}: no route pattern matches {address}.',
    who: 'developer'
  },
  {
    id: 'not-followed',
    words: 'The code alone does not show where this goes: it needs data from the app, or the kit cannot follow it yet.',
    agent: '"{words}" on {at} ({file}:{line}): {kind}. {why}',
    who: 'developer'
  },
  {
    id: 'redirect-on-arrival',
    words: 'This page sends you to another page as soon as it opens, for example when you are not signed in.',
    agent: 'Opening {from} moved to {to} with nothing pressed (a redirect while the page loaded, not a timer). Often a sign-in guard; drawn as an everywhere line.',
    who: 'designer'
  },
  {
    id: 'page-unknown',
    words: 'This button sits on a page the map does not know, so its line cannot be drawn.',
    agent: 'Move via "{words}" from {from} to {to}: {from} matches no page, address or story.',
    who: 'developer'
  },
  {
    id: 'form-submit-unnamed',
    words: 'A form on this page sends you on when it is sent, but no button in it says so, so that line is left out.',
    agent: 'Form submit at {file}:{line} (page {at}) goes to {to}; the form shows no submit button words and no other control in it goes there. Left out.',
    who: 'developer'
  },
  {
    id: 'list-no-words',
    words: 'The rows of this list only show data from the code, so its line has no words until the running app is seen.',
    agent: 'List line from {at} to {to}: every row\'s words are data parts in the code (like item.name) and no seen row names it.',
    who: 'developer'
  },
  {
    id: 'link-no-words',
    words: 'No source could read the words or the name of the button behind this line, so it is drawn without words.',
    agent: 'Line from {at} to {to} ({where}): its control has no words and no accessible name in any source.',
    who: 'developer'
  },
  {
    id: 'form-not-filled',
    words: 'Pressing this button did not move, maybe because the form on the page was empty.',
    agent: 'Pressed "{words}" on {at} with an unfilled form: no move. The crawl does not fill forms yet.',
    who: 'developer'
  },
  {
    id: 'control-no-name',
    words: 'This control has no name, so it is hard to tell what it does.',
    agent: 'Control with a role but no accessible name on page {at}[, at {where}].[ Signals: {signals}.]',
    who: 'developer',
    readiness: true
  },
  {
    id: 'handler-only',
    words: 'This button only reports that it was pressed; where it leads is set up somewhere else.',
    agent: 'Story {at}: control "{words}" fires handler {action}; no code move wires {action} to an address on this page.',
    who: 'developer'
  },
  {
    id: 'could-not-press',
    words: 'This button could not be pressed, so where it leads is not known yet.',
    agent: 'Skipped "{words}" on {at} (role {role}, accessible name "{name}"): {why}.',
    who: 'developer'
  },
  {
    id: 'source-noted',
    words: 'A source noted a problem on this page that the map does not have words for yet.',
    agent: 'Readiness record "{problem}" on {at}: {detail} ({where}).',
    who: 'developer'
  },
  {
    id: 'code-read-failed',
    words: 'Part of the code could not be read, so some pages or lines may be missing.',
    agent: 'The code source stopped at {part} (file {file}): {error}. Everything else it read was kept.',
    who: 'developer'
  },
  {
    id: 'bad-record',
    words: 'A source wrote something the map could not read, so it was left out.',
    agent: 'Evidence record, or a part of it, not used as written: {problems}. Record: {record}',
    who: 'developer'
  }
];

const BY_ID = new Map(REASONS.map((r) => [r.id, r]));

// A missing detail never shows as "?": a part in [square brackets] is left out when any {field} in it is missing,
// an empty string fills in as nothing (it means "nothing to add"), and any other missing field reads "(unknown)".
const missing = (v) => v === undefined || v === null || (Array.isArray(v) && !v.length);
const put = (v) => (Array.isArray(v) ? v.join(', ') : String(v));
const fill = (template, data) =>
  template
    .replace(/\[([^\[\]]*)\]/g, (_, part) => ([...part.matchAll(/\{(\w+)\}/g)].some(([, k]) => missing(data[k]) || data[k] === '') ? '' : part))
    .replace(/\{(\w+)\}/g, (_, k) => (missing(data[k]) ? '(unknown)' : put(data[k])));

/** One reason instance: the id, where it is, both texts filled in, who fixes it. Unknown ids throw (a typo is a bug). */
export const reason = (id, data = {}) => {
  const def = BY_ID.get(id);
  if (!def) throw new Error(`unknown reason "${id}"`);
  return { id, at: data.at ?? data.pattern ?? null, words: def.words, agent: fill(def.agent, data), who: def.who };
};

export const isReadiness = (id) => !!BY_ID.get(id)?.readiness;
