// Journey, Node side: pictures of the screens on a journey map, taken by a hidden browser from the real stories and kept on
// disk. Only screens someone looks at are taken, nearest the middle of the view
// first, 2 to 4 at a time, by one hidden browser that closes when idle. A picture is fresh while the files its screen loaded
// are the same as when it was taken (a Storybook that bundles: all the project's files); an older one shows until the new one is in.
// The hidden browser is the project's own Playwright (playwright or playwright-core); without it the map draws live screens.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { cpus, homedir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { promisify } from 'node:util';
import { EVT_PIC, EVT_PIC_ASK, picKey } from '../shared.ts';
export const AT_ONCE = Math.max(2, Math.min(4, Math.floor(cpus().length / 4)));
const IDLE_MS = 5 * 60 * 1000;
// a Storybook story id: any script's letters and emoji stay in it
const ID_RE = /^[^\s/\\?#&%]{1,300}--[^\s/\\?#&%]{1,300}$/u;
const GLOBALS_RE = /^[A-Za-z0-9_.:;!#\- ]{0,2000}$/;
export const validSpec = (s) => !!s &&
    typeof s.id === 'string' &&
    ID_RE.test(s.id) &&
    Number.isInteger(s.w) &&
    Number.isInteger(s.h) &&
    s.w >= 200 &&
    s.w <= 4000 &&
    s.h >= 200 &&
    s.h <= 4000 &&
    typeof s.globals === 'string' &&
    GLOBALS_RE.test(s.globals);
/** The project's Playwright: playwright, else playwright-core. None: no pictures. */
export const findDriver = (root) => {
    for (const from of [join(root, 'package.json')])
        for (const name of ['playwright', 'playwright-core'])
            try {
                return createRequire(from)(name).chromium;
            }
            catch {
                /* next */
            }
    return null;
};
/** Playwright's own downloaded headless browser, when the driver's exact version is not there. */
const installedShell = () => {
    const dirs = [
        process.env.PLAYWRIGHT_BROWSERS_PATH,
        join(homedir(), 'Library/Caches/ms-playwright'),
        join(homedir(), '.cache/ms-playwright'),
        process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'ms-playwright')
    ].filter((d) => !!d && existsSync(d));
    for (const d of dirs)
        for (const v of readdirSync(d).filter((x) => x.startsWith('chromium_headless_shell-')).sort().reverse())
            for (const p of readdirSync(join(d, v))) {
                const exe = join(d, v, p, process.platform === 'win32' ? 'chrome-headless-shell.exe' : 'chrome-headless-shell');
                if (existsSync(exe))
                    return exe;
            }
    return undefined;
};
export const openBrowser = async (chromium) => {
    try {
        return await chromium.launch();
    }
    catch {
        const exe = installedShell();
        try {
            if (exe)
                return await chromium.launch({ executablePath: exe });
        }
        catch {
            /* next */
        }
        // the installed Chrome
        return chromium.launch({ channel: 'chrome' });
    }
};
/** The story at the picture's window size, as the map's live frame shows it. */
const frameUrl = (base, s) => `${base}iframe.html?id=${encodeURIComponent(s.id)}&viewMode=story&globals=${encodeURIComponent(`${s.globals ? `${s.globals};` : ''}a11y.manual:!true;clickThrough:off`)}`;
export const capture = async (browser, base, s) => {
    const page = await browser.newPage({ viewport: { width: s.w, height: s.h } });
    const urls = new Set();
    page.on('request', (r) => r.url().startsWith(base) && urls.add(r.url()));
    try {
        await page.goto(frameUrl(base, s), { waitUntil: 'load', timeout: 90000 });
        await page.waitForFunction(() => (document.getElementById('storybook-root')?.childElementCount ?? 0) > 0, null, { timeout: 60000 });
        // drawn and still: fonts are in and nothing changed for 600 ms (8 s at most)
        await page.evaluate(() => new Promise((done) => {
            let quiet;
            const end = () => {
                observer.disconnect();
                done();
            };
            const settle = () => {
                clearTimeout(quiet);
                quiet = setTimeout(end, 600);
            };
            const observer = new MutationObserver(settle);
            observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
            void document.fonts.ready.then(settle);
            setTimeout(end, 8000);
        }));
        // where each clickable sits (screen pixels), its names and address: the map finds the one that fires a line
        const els = await page.evaluate(() => {
            const sel = 'a, button, [role="button"], [role="link"], [role="tab"], [role="menuitem"], input[type="submit"], input[type="button"], summary';
            const norm = (t) => (t ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
            return Array.from(document.querySelectorAll(sel)).slice(0, 300).flatMap((el) => {
                const r = el.getBoundingClientRect();
                if (!r.width || !r.height) return [];
                return [{ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
                    names: [norm(el.getAttribute('aria-label')), norm(el.getAttribute('title')), norm(el.textContent).slice(0, 120), norm(el.closest('[data-testid]')?.getAttribute('data-testid'))].filter(Boolean),
                    href: el.getAttribute('href') ?? undefined }];
            });
        });
        const jpeg = await page.screenshot({ type: 'jpeg', quality: 82 });
        // after the picture, so nothing the checks do is on it; a check that gives no answer counts for nothing
        const issues = await page.evaluate(async () => {
            const late = new Promise((done) => setTimeout(() => done([]), 10000));
            const lists = await Promise.all((globalThis.__designKitIssues ?? []).map((check) => Promise.race([check().catch(() => []), late])));
            const kinds = {};
            for (const kind of lists.flat()) kinds[kind] = (kinds[kind] ?? 0) + 1;
            return kinds;
        });
        return { jpeg, els, issues, urls: [...urls] };
    }
    finally {
        await page.close();
    }
};
/** The project's files a screen loaded: Vite serves each at its own address. Null when they can't be told (a bundled Storybook). */
export const filesLoaded = (urls, root) => {
    const files = new Set();
    let code = false;
    for (const u of urls) {
        const p = decodeURIComponent(new URL(u).pathname);
        if (p.includes('/node_modules/') || p.includes('virtual:') || (p.startsWith('/@') && !p.startsWith('/@fs/')))
            continue;
        const file = p.startsWith('/@fs/') ? p.slice(4).replace(/^\/(?=[A-Za-z]:)/, '') : join(root, p);
        const source = /\.(tsx?|jsx|vue|svelte)$/.test(p);
        if (statSync(file, { throwIfNoEntry: false })?.isFile()) {
            files.add(file);
            code ||= source;
        }
        else if (source)
            return null;
    }
    return code ? [...files].sort() : null;
};
/** What every screen depends on besides its own files: the packages and Storybook's settings. */
const sharedFiles = (root, configDir) => {
    const out = [join(root, 'package.json')];
    for (let dir = root; ; dir = dirname(dir)) {
        const locks = ['pnpm-lock.yaml', 'package-lock.json', 'yarn.lock', 'bun.lock'].map((f) => join(dir, f)).filter((f) => existsSync(f));
        out.push(...locks);
        if (locks.length || dirname(dir) === dir)
            break;
    }
    if (configDir && existsSync(configDir))
        out.push(...readdirSync(configDir).filter((f) => /^(main\.|preview-)/.test(f)).map((f) => join(configDir, f)));
    return out;
};
const sha = (x) => createHash('sha1').update(x).digest('hex').slice(0, 16);
/** A version of a list of files, from what is in them. Each file is looked at again at most every 3 seconds. */
export const fileVersions = () => {
    const seen = new Map();
    const one = (f) => {
        const was = seen.get(f);
        if (was && Date.now() - was.at < 3000)
            return was.hash;
        const st = statSync(f, { throwIfNoEntry: false });
        const same = was && st && was.time === st.mtimeMs && was.size === st.size;
        const hash = same ? was.hash : st ? sha(readFileSync(f)) : 'gone';
        seen.set(f, { at: Date.now(), time: st?.mtimeMs, size: st?.size, hash });
        return hash;
    };
    return (files) => sha(files.map(one).join());
};
const execFileP = promisify(execFile);
// the whole repository (a screen can come from a shared package), without what the kit itself writes there and log files
// (a log that grows while Storybook runs made every picture old again, for ever)
const FILES = [':/', ':(top,exclude,glob)**/design/edits/**', ':(top,exclude,glob)**/design/journeys*.stories.js', ':(top,exclude,glob)**/*.log'];
/** The project's files as they are on disk: git's index, what is not staged and what git does not know yet. */
export const codeVersion = async (root) => {
    const git = async (...args) => (await execFileP('git', ['-C', root, ...args], { maxBuffer: 1 << 28 })).stdout;
    try {
        const untracked = await git('ls-files', '--others', '--exclude-standard', '-z', '--', ...FILES);
        const stats = untracked
            .split('\0')
            .filter(Boolean)
            .map((f) => {
            const st = statSync(join(root, f), { throwIfNoEntry: false });
            return `${f}:${st?.size}:${st?.mtimeMs}`;
        })
            .join('|');
        return createHash('sha1')
            .update(await git('ls-files', '-s', '--', ...FILES))
            .update(await git('diff', '--no-ext-diff', '--', ...FILES))
            .update(stats)
            .digest('hex')
            .slice(0, 16);
    }
    catch {
        // not a git project: a picture is kept until Storybook's Reload story button is pressed on the map
        return 'no-git';
    }
};
const KEEP_DAYS = 30;
/** Pictures not taken again for 30 days go (screens that were renamed or deleted), so the cache doesn't only grow. */
export const dropOldPictures = (dir, now = Date.now()) => {
    let names;
    try {
        names = readdirSync(dir);
    }
    catch {
        return 0;
    }
    let n = 0;
    for (const f of names) {
        try {
            const p = join(dir, f);
            if (now - statSync(p).mtimeMs > KEEP_DAYS * 864e5) {
                rmSync(p, { force: true });
                n++;
            }
        }
        catch { /* gone already, or not ours to remove */ }
    }
    return n;
};
/** Which Storybook of the project took a picture (two can share one picture folder): its settings folder. */
export const configOf = (root, configDir) => (configDir ? relative(root, configDir) || '.' : undefined);
/** Called by server.ts with Storybook's server channel. */
export const initPictures = (channel, { root, port, configDir }) => {
    const dir = join(root, 'node_modules/.cache/design-kit/pictures');
    dropOldPictures(dir);
    const fileOf = (s) => join(dir, createHash('sha1').update(picKey(s)).digest('hex').slice(0, 24));
    let chromium;
    let browser = null;
    let idle;
    let base = port ? `http://localhost:${port}/` : '';
    // the code version, worked out again at most every few seconds (never blocks an answer from the disk)
    let version = { v: '', at: 0, p: null };
    const currentVersion = () => {
        if (!version.p && Date.now() - version.at > 4000)
            version.p = codeVersion(root).then((v) => {
                version = { v, at: Date.now(), p: null };
                return v;
            });
        return version.p ?? Promise.resolve(version.v);
    };
    const versionOf = fileVersions();
    const failed = new Map();
    const queue = [];
    const busy = new Set();
    // a retake (Reload story) while that picture was being taken: taken once more when it is done
    const again = new Set();
    const send = (a) => channel.emit(EVT_PIC, a);
    // what the tab was last told about each picture, so asking again sends only what changed
    const told = new Map();
    const tell = (s, state, a) => {
        told.set(picKey(s), state);
        send({ ...s, ...a });
    };
    // what is known about each picture on the disk: the files its screen loaded and their version
    const metas = new Map();
    const metaOf = (s) => {
        const key = picKey(s);
        if (!metas.has(key))
            try {
                const { ver, files, kinds } = JSON.parse(readFileSync(`${fileOf(s)}.json`, 'utf8'));
                metas.set(key, kinds && existsSync(`${fileOf(s)}.jpg`) ? { ver, files } : null);
            }
            catch {
                metas.set(key, null);
            }
        return metas.get(key);
    };
    const diskAnswer = (s, stale) => {
        const d = fromDisk(s);
        return d ? { img: d.img, els: d.els, issues: d.issues, stale } : {};
    };
    const fromDisk = (s) => {
        const f = fileOf(s);
        if (!existsSync(`${f}.jpg`))
            return null;
        try {
            const meta = JSON.parse(readFileSync(`${f}.json`, 'utf8'));
            return { img: `data:image/jpeg;base64,${readFileSync(`${f}.jpg`).toString('base64')}`, ver: meta.ver, els: meta.els ?? [], issues: meta.kinds };
        }
        catch {
            return null;
        }
    };
    const pump = () => {
        clearTimeout(idle);
        while (busy.size < AT_ONCE && queue.length) {
            const s = queue.shift();
            const key = picKey(s);
            busy.add(key);
            void (async () => {
                const code = await currentVersion();
                const began = Date.now();
                try {
                    if (!browser) {
                        // a browser that closes or crashes (even while idle) is forgotten at once: the next picture opens a new one
                        const opening = (browser = openBrowser(chromium));
                        void opening.then((x) => x.on('disconnected', () => browser === opening && (browser = null))).catch(() => undefined);
                    }
                    const { jpeg, els, issues, urls } = await capture(await browser, base, s);
                    const loaded = filesLoaded(urls, root);
                    const files = loaded && [...loaded, ...sharedFiles(root, configDir)];
                    // a file saved while the picture was taken: taken again
                    const late = files?.some((f) => (statSync(f, { throwIfNoEntry: false })?.mtimeMs ?? 0) > began);
                    const ver = late ? 'late' : files ? versionOf(files) : code;
                    mkdirSync(dir, { recursive: true });
                    const f = fileOf(s);
                    writeFileSync(`${f}.jpg`, jpeg);
                    writeFileSync(`${f}.json`, JSON.stringify({ ...s, ver, files, at: new Date().toISOString(), config: configOf(root, configDir), els, kinds: issues }));
                    metas.set(key, { ver, files });
                    failed.delete(key);
                    told.set(key, `fresh:${ver}`);
                    send({ ...s, img: `data:image/jpeg;base64,${jpeg.toString('base64')}`, els, issues });
                }
                catch (e) {
                    failed.set(key, code);
                    told.set(key, `failed:${code}`);
                    // a browser that would not open, or that closed or crashed, is opened again next time
                    const b = browser;
                    if (String(e).includes('launch') || !b || !(await b.then((x) => x.isConnected?.() ?? true).catch(() => false)))
                        browser = null;
                    send({ ...s, ...(fromDisk(s) ? { img: fromDisk(s).img, stale: true } : {}), failed: true });
                }
                finally {
                    busy.delete(key);
                    if (again.delete(key))
                        want(s, 0);
                    pump();
                }
            })();
        }
        if (!busy.size && !queue.length)
            idle = setTimeout(() => {
                const b = browser;
                browser = null;
                void b?.then((x) => x.close()).catch(() => undefined);
            }, IDLE_MS);
    };
    const want = (s, i) => {
        const key = picKey(s);
        if (busy.has(key))
            return;
        const at = queue.findIndex((q) => picKey(q) === key);
        if (at >= 0)
            queue.splice(at, 1);
        queue.splice(Math.min(i, queue.length), 0, s);
    };
    channel.on(EVT_PIC_ASK, async (data) => {
        const ask = (data ?? {});
        if (!port && typeof ask.base === 'string' && /^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d+\/$/.test(ask.base))
            base = ask.base;
        chromium ??= findDriver(root);
        const specs = (Array.isArray(ask.specs) ? ask.specs : []).filter(validSpec).slice(0, 400);
        if (!chromium || !base) {
            for (const s of specs)
                send({ ...s, noBrowser: true });
            return;
        }
        const code = await currentVersion();
        let n = 0;
        for (const s of specs) {
            const key = picKey(s);
            const retake = ask.retake === true || ask.retake === s.id;
            const pending = busy.has(key) || queue.some((q) => picKey(q) === key);
            const meta = metaOf(s);
            const ver = meta?.files ? versionOf(meta.files) : code;
            const fresh = meta?.ver === ver && !retake && !pending;
            const gaveUp = !retake && !pending && failed.get(key) === code;
            const state = fresh ? `fresh:${ver}` : gaveUp ? `failed:${code}` : `taking:${ver}`;
            // the tab already has this answer: nothing is sent again (all: a tab that just opened)
            const quiet = !ask.all && told.get(key) === state;
            if (fresh || gaveUp) {
                if (!quiet) tell(s, state, { ...diskAnswer(s, !fresh), ...(gaveUp ? { failed: true } : {}) });
                continue;
            }
            if (!quiet) tell(s, state, { ...diskAnswer(s, true), taking: true });
            if (!busy.has(key)) want(s, n++);
            else if (retake) again.add(key);
        }
        pump();
    });
};
