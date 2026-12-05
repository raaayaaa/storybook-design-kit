// The line under Storybook's title: "Storybook for designers by Raya", the name linked. Put back whenever Storybook redraws the sidebar.
const ID = 'pawprint-byline';

const line = () => {
  const el = document.createElement('div');
  el.id = ID;
  // the last row of the sidebar's top, under the title
  el.style.cssText = 'order:99;flex-basis:100%;font-size:11px;line-height:1.3;opacity:.75;margin-top:6px';
  el.append('Storybook for designers by ');
  const a = document.createElement('a');
  a.textContent = 'Raya';
  a.href = 'https://www.linkedin.com/in/raayaa';
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.style.cssText = 'color:inherit;text-decoration:underline;white-space:nowrap';
  el.append(a);
  return el;
};

const keep = () => {
  const header = document.querySelector<HTMLElement>('.sidebar-header');
  if (!header || header.querySelector(`#${ID}`)) return;
  header.style.flexWrap = 'wrap';
  // the title shrinks beside the settings button instead of pushing it to a second row
  for (const child of Array.from(header.children) as HTMLElement[])
    if (getComputedStyle(child).flexShrink !== '0') Object.assign(child.style, { flex: '1 1 0%', minWidth: '0' });
  header.append(line());
};

new MutationObserver(keep).observe(document.body, { childList: true, subtree: true });
keep();
