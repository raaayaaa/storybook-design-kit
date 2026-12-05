// Part 1: load a project the way its code editor does, and the small shared helpers.
// Scope: React and React Native (web: React Router 6+, Next.js 13+, TanStack Router; mobile: Expo Router 3+, React Navigation 6+).
const fs = require('fs');
const path = require('path');

const SKIP_FILES = /(\.stories\.|\.test\.|\.spec\.|__tests__|__mocks__|__stories__|\/testing\/|\/tests?\/|\/e2e\/|\/storybook\/)/;
// the packages every page move ends up in
const ROUTER_PKG = /node_modules\/(@types\/)?(react-router|react-router-dom|react-router-native|@remix-run\/router|next|expo-router|@react-navigation\/[a-z-]+|@tanstack\/react-router|@tanstack\/router-core|history|wouter)\//;
// leaving the app
const OUTSIDE_PKG = /(\/lib\.dom\.d\.ts|node_modules\/(@types\/)?(react-native|expo-linking|expo-web-browser)\/)/;
const OUTSIDE_FNS = new Set(['open', 'assign', 'openURL', 'openSettings', 'openBrowserAsync', 'openAuthSessionAsync']);

function findTypeScript(root, explicit) {
  if (explicit && typeof explicit === 'object') return explicit; // the compiler the kit already loaded
  if (explicit) return require(path.resolve(explicit));
  // TypeScript 7 (native) has no script API yet: fall back to a 5.x/6.x one
  for (const from of [root, __dirname]) {
    try {
      const p = require.resolve('typescript', { paths: [from] });
      const ts = require(p);
      if (ts.createProgram) return ts;
    } catch {}
  }
  throw new Error('No TypeScript with a script API found (need 5.x or 6.x).');
}

// Packages linked from the same repo (monorepo) are read from source: their built types may be missing.
function workspaceSourcePaths(root, existing, packageDirs) {
  const paths = { ...(existing || {}) };
  for (let dir = root; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const nm = path.join(dir, 'node_modules');
    if (!fs.existsSync(nm)) continue;
    const names = fs.readdirSync(nm).flatMap((n) => (n.startsWith('@') ? safeList(path.join(nm, n)).map((m) => `${n}/${m}`) : [n]));
    for (const name of names) {
      const link = path.join(nm, name);
      let real;
      try { if (!fs.lstatSync(link).isSymbolicLink()) continue; real = fs.realpathSync(link); } catch { continue; }
      if (real.includes('node_modules')) continue;
      packageDirs.add(real); // sibling package of a monorepo: its screens and moves count too
      if (paths[name] || !fs.existsSync(path.join(real, 'src'))) continue;
      const hasTypes = (() => { try { const pj = JSON.parse(fs.readFileSync(path.join(real, 'package.json'), 'utf8')); const t = pj.types || pj.typings; return t && fs.existsSync(path.join(real, t)); } catch { return false; } })();
      if (hasTypes) continue;
      paths[name] = [path.join(real, 'src/index.ts'), path.join(real, 'src/index.tsx')];
      paths[`${name}/*`] = [path.join(real, 'src/*/index.ts'), path.join(real, 'src/*'), path.join(real, 'src/*.ts')];
    }
  }
  return paths;
}
const safeList = (d) => { try { return fs.readdirSync(d); } catch { return []; } };

// a plain JavaScript project: no tsconfig, maybe a jsconfig.json (its import shortcuts)
const JS_OPTIONS = { allowJs: true, jsx: 'preserve', module: 'esnext', moduleResolution: 'bundler', target: 'esnext' };
const BUILT = ['**/node_modules', 'dist', 'build', 'out', 'coverage', 'storybook-static'];
const jsConfig = (ts, root) => {
  const own = ts.readConfigFile(path.join(root, 'jsconfig.json'), ts.sys.readFile).config || {};
  return { exclude: BUILT, ...own, compilerOptions: { ...JS_OPTIONS, ...own.compilerOptions } };
};

// a config, or the ones it points to when it lists no files itself (Vite: tsconfig.json -> tsconfig.app.json)
function readConfig(ts, file, seen = new Set()) {
  if (seen.has(file) || !fs.existsSync(file)) return [];
  seen.add(file);
  const p = ts.parseJsonConfigFileContent(ts.readConfigFile(file, ts.sys.readFile).config || {}, ts.sys, path.dirname(file), undefined, file);
  const refs = p.fileNames.length ? [] : (p.projectReferences || []).flatMap((r) => readConfig(ts, ts.resolveProjectReferencePath(r), seen));
  return refs.length ? refs : [p];
}

function loadProject(root, tsPath) {
  root = path.resolve(root);
  const ts = findTypeScript(root, tsPath);
  // tsconfig.json, or the project's variants (tsconfig.web.json, tsconfig.native.json ...) read together
  const configs = fs.existsSync(path.join(root, 'tsconfig.json')) ? ['tsconfig.json'] : safeList(root).filter((f) => /^tsconfig.*\.json$/.test(f)).sort();
  const parsed = configs.length ? configs.flatMap((c) => readConfig(ts, path.join(root, c))) : [ts.parseJsonConfigFileContent(jsConfig(ts, root), ts.sys, root)];
  const cfg = parsed.find((p) => p.options.paths) || parsed[0];
  // a config that lists no files: read the folder instead
  let rootNames = [...new Set(parsed.flatMap((p) => p.fileNames))];
  if (!rootNames.length) rootNames = ts.sys.readDirectory(root, ['.ts', '.tsx', '.js', '.jsx'], BUILT, ['**/*']);
  const options = { ...cfg.options, allowJs: true, noEmit: true, skipLibCheck: true, composite: false, declaration: false };
  const packageDirs = new Set();
  options.paths = workspaceSourcePaths(root, cfg.options.paths, packageDirs);
  if (!options.baseUrl && Object.keys(options.paths).length) options.baseUrl = cfg.options.pathsBasePath || root;
  const program = ts.createProgram({ rootNames, options });
  const checker = program.getTypeChecker();
  const dirs = [root, ...packageDirs].map((d) => d + '/');
  // the project's own folder may be called test or e2e: only what is inside it is looked at
  const inProject = (name) => { const d = dirs.find((x) => name.startsWith(x)); return !!d && !SKIP_FILES.test(name.slice(d.length - 1)); };
  const files = program.getSourceFiles().filter((f) => !f.isDeclarationFile && !f.fileName.includes('/node_modules/') && inProject(f.fileName));
  return makeContext(ts, program, checker, files, root);
}

function makeContext(ts, program, checker, files, root) {
  const cx = { ts, program, checker, files, root };
  cx.rel = (f) => path.relative(root, f);
  cx.where = (n) => { const sf = n.getSourceFile(); return `${cx.rel(sf.fileName)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`; };
  cx.fileOf = (n) => n && n.getSourceFile && n.getSourceFile().fileName.replace(/\\/g, '/');
  cx.inRouter = (n) => !!n && ROUTER_PKG.test(cx.fileOf(n));
  cx.isOutsideFn = (d) => {
    if (!d || !OUTSIDE_PKG.test(cx.fileOf(d)) || !d.name || !OUTSIDE_FNS.has(d.name.getText())) return false;
    if (/lib\.dom/.test(cx.fileOf(d))) return !!d.parent && ts.isInterfaceDeclaration(d.parent) && /^(Window|Location)$/.test(d.parent.name.text); // window.open, not xhr.open / indexedDB.open
    return true;
  };
  cx.isOwnCode = (n) => !!n && !n.getSourceFile().isDeclarationFile && !cx.fileOf(n).includes('/node_modules/');
  cx.strip = (e) => {
    while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e) || ts.isTypeAssertionExpression(e) || (ts.isSatisfiesExpression && ts.isSatisfiesExpression(e)))) e = e.expression;
    return e;
  };
  cx.resolveSym = (s) => { try { return s && s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s; } catch { return s; } };
  cx.declOfSym = (s) => { s = cx.resolveSym(s); return s && s.declarations && s.declarations[0]; };
  cx.declOf = (node) => { try { return cx.declOfSym(checker.getSymbolAtLocation(node)); } catch { return undefined; } };
  cx.isFn = (n) => !!n && (ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n));
  cx.signature = (call) => { try { return checker.getResolvedSignature(call); } catch { return undefined; } };
  cx.jsxAttr = (el, ...names) => el.attributes.properties.find((p) => ts.isJsxAttribute(p) && names.includes(p.name.getText()));
  cx.jsxValue = (attr) => (attr && attr.initializer ? (ts.isJsxExpression(attr.initializer) ? attr.initializer.expression : attr.initializer) : undefined);
  cx.prop = (obj, ...names) => obj.properties.find((p) => p.name && names.includes(p.name.getText().replace(/['"]/g, '')));
  cx.propValue = (p) => (!p ? undefined : ts.isPropertyAssignment(p) ? p.initializer : ts.isShorthandPropertyAssignment(p) ? p.name : ts.isMethodDeclaration(p) ? p : undefined);
  cx.hasPackage = (name) => { try { require.resolve(`${name}/package.json`, { paths: [root] }); return true; } catch { return false; } };
  return cx;
}

module.exports = { loadProject };
