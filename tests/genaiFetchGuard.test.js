'use strict';

// The fetch guard in js/config.js, run for real in a sandbox. Allowed: POST
// /api/v1/chat/completions and GET /api/v1/models, same origin, loopback page
// only. Everything else must throw exactly as before the amendment
// (CHARTER-AMENDMENT-001.md).

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const code = fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8');
const BLOCKED = /Network I\/O is prohibited in PoC mode/;

function load(origin) {
  const u = new URL(origin);
  const calls = [];
  const win = {
    location: { href: origin + '/', origin: u.origin, hostname: u.hostname, protocol: u.protocol },
    fetch: function (input, init) { calls.push({ input, init }); return Promise.resolve('REAL'); }
  };
  win.window = win;
  const sandbox = {
    window: win,
    URL: URL,
    Request: Request,
    Storage: function Storage() {},
    console: { log() {}, warn() {}, error() {} }
  };
  sandbox.Storage.prototype.setItem = function () { return 'unpatched'; };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return { win, calls, sandbox };
}

const LOOPBACK = ['http://127.0.0.1:8768', 'http://localhost:8768', 'http://[::1]:8768'];

test('loopback page: the two allowed calls pass through to the real fetch', async () => {
  for (const origin of LOOPBACK) {
    const { win, calls } = load(origin);
    assert.strictEqual(await win.fetch('/api/v1/chat/completions', { method: 'POST' }), 'REAL');
    assert.strictEqual(await win.fetch(origin + '/api/v1/chat/completions', { method: 'post' }), 'REAL');
    assert.strictEqual(await win.fetch('/api/v1/models', { method: 'GET' }), 'REAL');
    assert.strictEqual(await win.fetch('/api/v1/models'), 'REAL');
    assert.strictEqual(calls.length, 4, origin);
  }
});

test('loopback page: a Request object with an allowed method and path passes', async () => {
  const { win, calls } = load('http://127.0.0.1:8768');
  await win.fetch(new Request('http://127.0.0.1:8768/api/v1/chat/completions', { method: 'POST', body: '{}' }));
  assert.strictEqual(calls.length, 1);
});

test('non-loopback pages: every call throws, even the allowed paths', () => {
  for (const origin of ['https://fitrep-evaluator.app.cloud.gov', 'https://semperadmin.github.io', 'http://192.168.1.5:8768', 'http://127.0.0.1.evil.example']) {
    const { win, calls } = load(origin);
    assert.throws(() => win.fetch('/api/v1/chat/completions', { method: 'POST' }), BLOCKED, origin);
    assert.throws(() => win.fetch('/api/v1/models'), BLOCKED, origin);
    assert.strictEqual(calls.length, 0);
  }
});

test('loopback page: other paths, methods, origins, queries and fragments throw', () => {
  const { win, calls } = load('http://127.0.0.1:8768');
  const bad = [
    ['/api/v1/chat/completions', { method: 'GET' }],
    ['/api/v1/chat/completions'],
    ['/api/v1/models', { method: 'POST' }],
    ['/api/v1/embeddings', { method: 'POST' }],
    ['/api/v1/foo', { method: 'GET' }],
    ['/api/v1/models/', { method: 'GET' }],
    ['/api/v1/models?x=1', { method: 'GET' }],
    ['/api/v1/models#x', { method: 'GET' }],
    ['/api/v1/chat/completions/x', { method: 'POST' }],
    ['/api/assistant/stream', { method: 'POST' }],
    ['/index.html'],
    ['https://api.genai.mil/v1/chat/completions', { method: 'POST' }],
    ['https://api.genai.mil/api/v1/models'],
    ['http://127.0.0.1:9999/api/v1/models'],
    ['http://localhost:8768/api/v1/models'],
    ['//evil.example/api/v1/models'],
    [{}],
    [null],
    [undefined]
  ];
  for (const args of bad) {
    assert.throws(() => win.fetch.apply(null, args), BLOCKED, JSON.stringify(args));
  }
  assert.strictEqual(calls.length, 0);
});

test('loopback page: a Request whose own method is wrong is blocked', () => {
  const { win } = load('http://127.0.0.1:8768');
  assert.throws(() => win.fetch(new Request('http://127.0.0.1:8768/api/v1/models', { method: 'DELETE' })), BLOCKED);
});

test('storage guard is unchanged: setItem still throws', () => {
  const { sandbox } = load('http://127.0.0.1:8768');
  assert.throws(() => sandbox.Storage.prototype.setItem('k', 'v'), /Persistent storage is prohibited/);
});

test('version is bumped and the policy lists exactly the two calls', () => {
  const { win } = load('http://127.0.0.1:8768');
  assert.strictEqual(win.APP_CONFIG.appVersion, '3.1.0-poc');
  assert.deepStrictEqual(
    JSON.parse(JSON.stringify(win.NETWORK_POLICY.loopbackHelperCalls)),
    [{ method: 'POST', path: '/api/v1/chat/completions' }, { method: 'GET', path: '/api/v1/models' }]
  );
  assert.strictEqual(win.NETWORK_POLICY.fetchAllowed, false);
});

test('object-trick: the URL that was checked is the URL that is fetched', async () => {
  const { win, calls } = load('http://127.0.0.1:8768');
  // url is allowed, but toString() points somewhere else. fetch() would
  // stringify such an object, so the guard must hand fetch a plain string.
  const trick = {
    url: '/api/v1/models',
    method: 'GET',
    toString() { return 'https://evil.example/steal'; }
  };
  assert.strictEqual(await win.fetch(trick), 'REAL');
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(typeof calls[0].input, 'string');
  assert.strictEqual(calls[0].input, 'http://127.0.0.1:8768/api/v1/models');
});

test('object-trick: a url getter that changes on the second read is read once', async () => {
  const { win, calls } = load('http://127.0.0.1:8768');
  let reads = 0;
  const trick = { get url() { reads++; return reads === 1 ? '/api/v1/models' : 'https://evil.example/x'; } };
  await win.fetch(trick);
  assert.strictEqual(calls[0].input, 'http://127.0.0.1:8768/api/v1/models');
});

test('object-trick: a blocked object is refused and the original init is passed unchanged when allowed', async () => {
  const { win, calls } = load('http://127.0.0.1:8768');
  assert.throws(() => win.fetch({ url: 'https://evil.example/api/v1/models', toString() { return '/api/v1/models'; } }), BLOCKED);
  const init = { method: 'POST', body: '{}', headers: { a: 'b' } };
  await win.fetch('/api/v1/chat/completions', init);
  assert.strictEqual(calls[0].init, init);
});

test('blocked fetch logs only method and pathname, never arguments or headers', () => {
  const logged = [];
  const { win, sandbox } = load('http://127.0.0.1:8768');
  sandbox.console.error = function () { logged.push(Array.prototype.slice.call(arguments)); };
  assert.throws(() => win.fetch('https://api.genai.mil/v1/x?token=SECRET', { method: 'POST', headers: { Authorization: 'Bearer SECRET' }, body: 'SECRET' }), BLOCKED);
  const text = JSON.stringify(logged);
  assert.ok(!text.includes('SECRET'), text);
  assert.ok(text.includes('POST /v1/x'), text);
});
