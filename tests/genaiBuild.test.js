'use strict';

// POA&M 05: the build-time flag GENAI_ENABLED (scripts/build.mjs), the CI
// guard (scripts/check-genai-strings.mjs) and the notice-only stub
// (js/gunnybotNotice.js).

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const GUARD = path.join(root, 'scripts', 'check-genai-strings.mjs');
const BUILD = path.join(root, 'scripts', 'build.mjs');

const tmp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), 'fitrep-' + name + '-'));
const rm = (d) => fs.rmSync(d, { recursive: true, force: true });
const guard = (dir) => spawnSync(process.execPath, [GUARD, dir], { encoding: 'utf8' });
const build = async (opts) => (await import(BUILD)).build(opts);

// ---- CI guard -----------------------------------------------------------------

test('guard passes on a clean directory', () => {
  const d = tmp('clean');
  try {
    fs.mkdirSync(path.join(d, 'js'));
    fs.writeFileSync(path.join(d, 'index.html'), '<!doctype html><p>GunnyBot helper not yet available</p>');
    fs.writeFileSync(path.join(d, 'js', 'a.js'), 'const host = "localhost"; // no port');
    const r = guard(d);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.match(r.stdout, /OK/);
  } finally { rm(d); }
});

test('guard fails on each planted string, naming the file and the string', async () => {
  const { FORBIDDEN } = await import(GUARD);
  assert.deepStrictEqual(FORBIDDEN, ['api.genai.mil', '127.0.0.1', 'localhost:87', ':8443', ':8765', ':8766', ':8767', ':8768']);
  for (const s of FORBIDDEN) {
    const d = tmp('planted');
    try {
      fs.mkdirSync(path.join(d, 'deep', 'er'), { recursive: true });
      fs.writeFileSync(path.join(d, 'ok.txt'), 'clean');
      fs.writeFileSync(path.join(d, 'deep', 'er', 'bad.js'), 'fetch("http://x' + s + '/v1")');
      const r = guard(d);
      assert.strictEqual(r.status, 1, s);
      assert.ok(r.stderr.includes('deep/er/bad.js: ' + s) || r.stderr.includes(path.join('deep', 'er', 'bad.js') + ': ' + s), r.stderr);
    } finally { rm(d); }
  }
});

test('guard reads binary files as latin1', () => {
  const d = tmp('binary');
  try {
    const buf = Buffer.concat([Buffer.from([0, 255, 1, 2]), Buffer.from('127.0.0.1', 'latin1'), Buffer.from([0xfe, 0])]);
    fs.writeFileSync(path.join(d, 'blob.wasm'), buf);
    assert.strictEqual(guard(d).status, 1);
  } finally { rm(d); }
});

test('guard: usage error on a missing directory', () => {
  assert.strictEqual(guard(path.join(os.tmpdir(), 'no-such-dir-fitrep-genai')).status, 2);
});

// ---- build-time flag ---------------------------------------------------------------

test('stripGenai cuts marked regions when off, keeps them when on, and rejects bad markers', async () => {
  const { stripGenai } = await import(BUILD);
  const src = 'a\n  // @genai-start\nsecret\n  // @genai-end\n<!-- @genai-start -->\nx\n<!-- @genai-end -->\nb\n// mentions @genai-start in prose\n';
  assert.strictEqual(stripGenai(src, false), 'a\nb\n// mentions @genai-start in prose\n');
  assert.strictEqual(stripGenai(src, true), 'a\nsecret\nx\nb\n// mentions @genai-start in prose\n');
  assert.throws(() => stripGenai('// @genai-start\nx\n', false), /never closed/);
  assert.throws(() => stripGenai('x\n// @genai-end\n', false), /without/);
  assert.throws(() => stripGenai('// @genai-start\n// @genai-start\n', false), /nested/);
});

test('default build (flag off): no GunnyBot code, notice stub only, guard passes', async () => {
  const d = tmp('dist');
  try {
    const r = await build({ outDir: d, enabled: false });
    assert.strictEqual(r.enabled, false);
    const has = (p) => fs.existsSync(path.join(d, p));
    assert.ok(!has('js/gunnybot'), 'js/gunnybot excluded');
    assert.ok(!has('css/assistant-panel.css'), 'assistant css excluded');
    assert.ok(!has('host-python') && !has('downloads'), 'helper never shipped');
    assert.ok(has('index.html') && has('Staticfile') && has('js/gunnybotNotice.js') && has('PRIVACY_POLICY.md'));
    const html = fs.readFileSync(path.join(d, 'index.html'), 'utf8');
    assert.ok(!/gunnybot\//.test(html), 'no GunnyBot script tags');
    assert.ok(!/assistant-panel\.css/.test(html));
    assert.match(html, /<script src="js\/gunnybotNotice\.js"><\/script>/);
    assert.ok(html.indexOf('src="js/headerMenus.js"') < html.indexOf('src="js/gunnybotNotice.js"'));
    for (const f of r.files.filter((x) => /\.(js|html|css)$/.test(x))) {
      const t = fs.readFileSync(path.join(d, f), 'utf8');
      assert.ok(!/^\s*(\/\/|<!--|\/\*)\s*@genai-(start|end)/m.test(t), 'marker left in ' + f);
    }
    const g = guard(d);
    assert.strictEqual(g.status, 0, g.stderr);
  } finally { rm(d); }
});

test('default build: built headerMenus.js has only the notice GunnyBot menu, even if a panel is present', async () => {
  const d = tmp('dist-menus');
  try {
    await build({ outDir: d, enabled: false });
    const src = fs.readFileSync(path.join(d, 'js', 'headerMenus.js'), 'utf8');
    assert.ok(!/openConsistencyDialog|openSectionKDialog|buildSettingsPane|Set up GunnyBot/.test(src));
    const Menus = require(path.join(d, 'js', 'headerMenus.js'));
    global.window = { FitrepAssistantPanel: { openConsistencyDialog() {} } };
    try {
      const def = Menus.menuDefs().find((x) => x.id === 'gunnybot');
      assert.strictEqual(typeof def.notice, 'function');
      assert.strictEqual(def.getItems, undefined);
    } finally { delete global.window; }
  } finally { rm(d); }
});

test('default build: built config.js blocks every fetch, even the helper paths on a loopback page', async () => {
  const d = tmp('dist-config');
  try {
    await build({ outDir: d, enabled: false });
    const code = fs.readFileSync(path.join(d, 'js', 'config.js'), 'utf8');
    assert.ok(!/isLoopbackHost|normalizeHelperCall|chat\/completions/.test(code));
    const origin = 'http://' + ['127', '0', '0', '1'].join('.') + ':' + (8700 + 68);
    const calls = [];
    const win = { location: { href: origin + '/', origin, hostname: new URL(origin).hostname }, fetch: (i) => { calls.push(i); return 'REAL'; } };
    win.window = win;
    const sandbox = { window: win, URL, Request, Storage: function Storage() {}, console: { log() {}, warn() {}, error() {} } };
    sandbox.Storage.prototype.setItem = function () {};
    vm.createContext(sandbox);
    vm.runInContext(code, sandbox);
    assert.strictEqual(win.NETWORK_POLICY.loopbackHelperCalls.length, 0);
    assert.throws(() => win.fetch('/api/v1/models'), /Network I\/O is prohibited/);
    assert.throws(() => win.fetch('/api/v1/chat/completions', { method: 'POST' }), /Network I\/O is prohibited/);
    assert.strictEqual(calls.length, 0);
  } finally { rm(d); }
});

test('GENAI_ENABLED build keeps the GunnyBot files and script tags, without marker lines', async () => {
  const d = tmp('dist-genai');
  try {
    await build({ outDir: d, enabled: true });
    assert.ok(fs.existsSync(path.join(d, 'js', 'gunnybot', 'panel.js')));
    assert.ok(fs.existsSync(path.join(d, 'css', 'assistant-panel.css')));
    assert.ok(!fs.existsSync(path.join(d, 'host-python')));
    const html = fs.readFileSync(path.join(d, 'index.html'), 'utf8');
    assert.match(html, /<script src="js\/gunnybot\/panel\.js"><\/script>/);
    const cfg = fs.readFileSync(path.join(d, 'js', 'config.js'), 'utf8');
    assert.match(cfg, /normalizeHelperCall/);
    assert.ok(!/^\s*\/\/\s*@genai-(start|end)\s*$/m.test(cfg));
  } finally { rm(d); }
});

test('only the literal string true turns the flag on (CLI)', () => {
  for (const [val, on] of [[undefined, false], ['', false], ['1', false], ['TRUE', false], ['yes', false], ['true', true]]) {
    const d = tmp('cli');
    try {
      const env = Object.assign({}, process.env);
      delete env.GENAI_ENABLED;
      if (val !== undefined) env.GENAI_ENABLED = val;
      const r = spawnSync(process.execPath, [BUILD, d], { encoding: 'utf8', env, cwd: root });
      assert.strictEqual(r.status, 0, r.stderr);
      assert.strictEqual(fs.existsSync(path.join(d, 'js', 'gunnybot')), on, String(val));
      assert.match(r.stdout, new RegExp('GENAI_ENABLED=' + on));
    } finally { rm(d); }
  }
});

test('build refuses to write over the repository or a source folder', async () => {
  await assert.rejects(build({ outDir: root }), /refusing/);
  await assert.rejects(build({ outDir: path.join(root, 'js') }), /refusing/);
});

// ---- notice stub ---------------------------------------------------------------------

test('notice text is the approved wording, and names no address or port', () => {
  const N = require('../js/gunnybotNotice.js');
  assert.strictEqual(N.TITLE, 'GunnyBot helper not yet available');
  assert.strictEqual(N.TEXT, 'GunnyBot explains your work using GenAI.mil through a small helper that runs on your own computer. The helper is not available for download until this app is approved for official use.');
  assert.strictEqual(N.MUTED, 'How it would work: the helper runs only on your computer, talks only to GenAI.mil, and keeps your key in memory only.');
  const src = fs.readFileSync(path.join(root, 'js', 'gunnybotNotice.js'), 'utf8');
  assert.ok(!/<(input|button|a|textarea|select)\b|createElement\('(input|button|a|textarea|select)'\)|addEventListener|href/.test(src), 'no controls');
  assert.ok(!/Storage|fetch\(|indexedDB/.test(src), 'no storage or network');
});
