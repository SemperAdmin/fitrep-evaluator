'use strict';

// The helper download is suspended pending approval: no served copy, no
// download link in the setup UI. The page still names the helper's real port,
// and the helper and its tests stay out of the cloud.gov push.

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const LocalHost = require('../js/gunnybot/localHost.js');

const root = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p));

test('the helper download is suspended: no downloads files are present', () => {
  assert.ok(!fs.existsSync(path.join(root, 'downloads', 'fitrep_host.py')));
  assert.ok(!fs.existsSync(path.join(root, 'downloads', 'start_fitrep_host.bat')));
  assert.strictEqual(LocalHost.HELPER_DOWNLOAD_ENABLED, false);
});

test('the setup UI with the flag off renders no .py or .bat link, command or address', () => {
  const spec = LocalHost.setupSpec();
  assert.strictEqual(spec.enabled, false);
  assert.deepStrictEqual(spec.links, []);
  assert.strictEqual(spec.command, '');
  const shown = JSON.stringify(spec);
  assert.ok(!/\.py|\.bat|downloads\/|powershell|8768/i.test(shown), shown);
  assert.match(spec.notice, /not available for download until this app is approved/);
  assert.match(spec.how, /127\.0\.0\.1/);
  assert.match(spec.how, /GenAI\.mil/);
  assert.match(spec.how, /memory/);
});

test('setupSpec(true) still builds the links, so the flag can re-enable them', () => {
  const spec = LocalHost.setupSpec(true);
  assert.strictEqual(spec.links.length, 2);
  assert.ok(spec.links.every((l) => l.href.startsWith('downloads/')));
});

test('panel.js hard-codes no helper file name or run command', () => {
  const src = read('js', 'gunnybot', 'panel.js').toString('utf8');
  assert.ok(!src.includes('start_fitrep_host'));
  assert.ok(!/fitrep_host\.py/.test(src.replace(/LocalHost\.HOST_SCRIPT_NAME/g, '')));
  assert.ok(!src.includes('8768'));
});

test('the page names the same port as the script DEFAULT_PORT', () => {
  const m = /^DEFAULT_PORT = (\d+)/m.exec(read('host-python', 'fitrep_host.py').toString('utf8'));
  assert.ok(m, 'DEFAULT_PORT not found');
  assert.strictEqual(LocalHost.HOST_DEFAULT_PORT, Number(m[1]));
  assert.strictEqual(LocalHost.HOST_DEFAULT_PORT, 8768);
  assert.strictEqual(LocalHost.HOST_DEFAULT_ORIGIN, 'http://127.0.0.1:8768');
});

test('the helper site URL and CSP match the app', () => {
  const py = read('host-python', 'fitrep_host.py').toString('utf8');
  assert.ok(py.includes('SITE_URL = "https://fitrep-evaluator.app.cloud.gov"'));
  const meta = /Content-Security-Policy" content="([^"]+)"/.exec(read('index.html').toString('utf8'));
  assert.ok(meta, 'index.html CSP not found');
  const header = /CONTENT_SECURITY_POLICY = \(([^)]*)\)/.exec(py);
  assert.ok(header, 'helper CSP not found');
  const csp = [...header[1].matchAll(/"([^"]*)"/g)].map((m) => m[1]).join('');
  // meta CSP + connect-src; frame-ancestors is header-only (ignored in meta).
  assert.strictEqual(csp, meta[1] + "; connect-src 'self'; frame-ancestors 'none'");
  assert.ok(meta[1].includes("form-action 'self'"));
});

test('.gitattributes pins line endings; .cfignore excludes downloads/ and the helper tests', () => {
  const ga = read('.gitattributes').toString('utf8');
  assert.match(ga, /^\*\.py text eol=lf$/m);
  const cf = read('.cfignore').toString('utf8').split(String.fromCharCode(10)).map((l) => l.trim());
  assert.ok(cf.includes('downloads/'));
  assert.ok(cf.includes('host-python/'));
});

test('the Pages workflow does not publish downloads/', async () => {
  // Pages publishes dist/, which scripts/build.mjs assembles (POA&M 05).
  const yml = read('.github/workflows/pages.yml').toString('utf8');
  assert.match(yml, /npm run build/);
  assert.match(yml, /^\s*path: dist\s*$/m);
  const B = await import(path.join(__dirname, '..', 'scripts', 'build.mjs'));
  assert.ok(![...B.SITE_FILES, ...B.SITE_DIRS].some((p) => /downloads|host-python/.test(p)));
  assert.ok(B.NEVER.includes('downloads') && B.NEVER.includes('host-python'));
});

test('index.html loads the assistant scripts in dependency order', () => {
  const html = read('index.html').toString('utf8');
  const order = ['keyring', 'localHost', 'securityScan', 'prompts', 'client', 'panel']
    .map((n) => html.indexOf('js/gunnybot/' + n + '.js'));
  assert.ok(order.every((i) => i > 0), 'missing script tag');
  assert.deepStrictEqual(order.slice().sort((a, b) => a - b), order);
  assert.ok(html.indexOf('js/config.js') < order[0]);
});
