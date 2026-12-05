// Before the demo is built on GitHub: open each journey map once in storybook dev, so the design kit takes the screens'
// pictures at the size the maps show (phone). The build then uses them. Ends when no new picture came for 20 seconds.
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';

const BASE = 'http://localhost:6006/';
const MAPS = ['journeys-journey-map--journey-map', 'journeys-reminders-map--map'];
const DIR = 'node_modules/.cache/design-kit/pictures';
const count = () => (existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.jpg')).length : 0);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
for (const id of MAPS) {
  await page.goto(`${BASE}?path=/story/${id}`, { waitUntil: 'load' });
  let last = -1;
  for (let still = 0, end = Date.now() + 300000; still < 20000 && Date.now() < end; await wait(2000)) {
    const n = count();
    still = n === last ? still + 2000 : 0;
    last = n;
  }
  console.log(`${id}: ${count()} pictures`);
}
await browser.close();
