'use strict';

// The served helper copy is the tested source, byte for byte; the page names
// the helper's real port; the starter is CRLF, ASCII and names the port; the
// helper is pushed to cloud.gov but its tests are not.

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const LocalHost = require('../js/gunnybot/localHost.js');

const root = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p));

test('downloads/fitrep_host.py is byte-identical to host-python/fitrep_host.py', () => {
  assert.ok(read('downloads', 'fitrep_host.py').equals(read('host-python', 'fitrep_host.py')));
});

test('the page names the same port as the script DEFAULT_PORT', () => {
  const m = /^DEFAULT_PORT = (\d+)/m.exec(read('host-python', 'fitrep_host.py').toString('utf8'));
  assert.ok(m, 'DEFAULT_PORT not found');
  assert.strictEqual(LocalHost.HOST_DEFAULT_PORT, Number(m[1]));
  assert.strictEqual(LocalHost.HOST_DEFAULT_PORT, 8768);
  assert.strictEqual(LocalHost.HOST_DEFAULT_ORIGIN, 'http://127.0.0.1:8768');
});

test('script and starter names match the files served', () => {
  assert.ok(fs.existsSync(path.join(root, 'downloads', LocalHost.HOST_SCRIPT_NAME)));
  assert.ok(fs.existsSync(path.join(root, 'downloads', LocalHost.HOST_LAUNCHER_NAME)));
  assert.strictEqual(LocalHost.HOST_SCRIPT_PUBLIC_URL, 'https://fitrep-evaluator.app.cloud.gov/downloads/fitrep_host.py');
  assert.ok(LocalHost.HOST_LAUNCH_COMMAND.includes(LocalHost.HOST_SCRIPT_NAME));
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

test('start_fitrep_host.bat is CRLF throughout, ASCII only, and names port 8768', () => {
  const buf = read('downloads', 'start_fitrep_host.bat');
  assert.ok(buf.every((b) => b < 128), 'non-ASCII byte');
  const text = buf.toString('latin1');
  const lf = text.split('\n').length - 1;
  const crlf = text.split('\r\n').length - 1;
  assert.ok(lf > 0 && lf === crlf, 'every LF must follow a CR');
  assert.ok(text.includes('8768'));
  assert.ok(text.includes('where $PATH:python.exe $PATH:py.exe'));
});

test('.gitattributes pins the line endings; .cfignore ships downloads/ and not helper tests', () => {
  const ga = read('.gitattributes').toString('utf8');
  assert.match(ga, /^\*\.bat text eol=crlf$/m);
  assert.match(ga, /^\*\.py text eol=lf$/m);
  const cf = read('.cfignore').toString('utf8').split(/\r?\n/);
  assert.ok(!cf.includes('downloads/'));
  assert.ok(cf.includes('host-python/'));
});

test('index.html loads the assistant scripts in dependency order', () => {
  const html = read('index.html').toString('utf8');
  const order = ['keyring', 'localHost', 'securityScan', 'prompts', 'client', 'panel']
    .map((n) => html.indexOf('js/gunnybot/' + n + '.js'));
  assert.ok(order.every((i) => i > 0), 'missing script tag');
  assert.deepStrictEqual(order.slice().sort((a, b) => a - b), order);
  assert.ok(html.indexOf('js/config.js') < order[0]);
});
