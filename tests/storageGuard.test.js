'use strict';

// The storage guard in js/config.js, run for real in a sandbox. Allowed:
// setItem/removeItem of the one draft key on localStorage. Everything else,
// including the same key on sessionStorage, must throw (CHARTER-AMENDMENT-002.md).
// CHARTER-AMENDMENT-003.md adds exactly one more key, fitrep.settings.v1.

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const code = fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8');
const BLOCKED = /Persistent storage is prohibited in PoC mode/;
const KEY = 'fitrep.draft.v1';
const SETTINGS_KEY = 'fitrep.settings.v1';

function load() {
  const calls = [];
  function Storage() { this.data = {}; }
  Storage.prototype.setItem = function (k, v) { calls.push(['set', this.name, k, v]); this.data[k] = v; };
  Storage.prototype.removeItem = function (k) { calls.push(['remove', this.name, k]); delete this.data[k]; };
  const local = new Storage(); local.name = 'local';
  const session = new Storage(); session.name = 'session';
  const win = {
    location: { href: 'https://example.gov/', origin: 'https://example.gov', hostname: 'example.gov', protocol: 'https:' },
    fetch: function () { return Promise.resolve('REAL'); },
    localStorage: local,
    sessionStorage: session
  };
  win.window = win;
  const sandbox = { window: win, URL, Request, Storage, console: { log() {}, warn() {}, error() {} } };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return { local, session, calls, Storage };
}

test('the draft key may be written and removed on localStorage', () => {
  const { local, calls } = load();
  local.setItem(KEY, '{"a":1}');
  assert.strictEqual(local.data[KEY], '{"a":1}');
  local.removeItem(KEY);
  assert.strictEqual(local.data[KEY], undefined);
  assert.strictEqual(calls.length, 2);
});

test('the settings key may be written and removed on localStorage, and is blocked on sessionStorage', () => {
  const { local, session, calls } = load();
  local.setItem(SETTINGS_KEY, '{"v":1}');
  assert.strictEqual(local.data[SETTINGS_KEY], '{"v":1}');
  local.removeItem(SETTINGS_KEY);
  assert.strictEqual(local.data[SETTINGS_KEY], undefined);
  assert.strictEqual(calls.length, 2);
  assert.throws(() => session.setItem(SETTINGS_KEY, 'x'), BLOCKED);
  assert.throws(() => session.removeItem(SETTINGS_KEY), BLOCKED);
});

test('exactly the draft and settings keys are allowed', () => {
  assert.match(code, /localStorageAllowedKeys: Object\.freeze\(\[DRAFT_STORAGE_KEY, SETTINGS_STORAGE_KEY\]\)/);
});

test('every other localStorage key is blocked for set and remove', () => {
  const { local, calls } = load();
  for (const k of ['fitrep.draft.v2', 'fitrep.draft', 'theme', 'fitrep_error_logs', '', 'FITREP.DRAFT.V1', KEY + ' ', 'x' + KEY, 'fitrep.settings.v2', 'fitrep.settings', SETTINGS_KEY + ' ', 'FITREP.SETTINGS.V1', 'fitrep.theme', 'fitrep.genai.key']) {
    assert.throws(() => local.setItem(k, 'x'), BLOCKED, 'set ' + k);
    assert.throws(() => local.removeItem(k), BLOCKED, 'remove ' + k);
  }
  assert.strictEqual(calls.length, 0);
});

test('the draft key is blocked on sessionStorage', () => {
  const { session, calls } = load();
  assert.throws(() => session.setItem(KEY, 'x'), BLOCKED);
  assert.throws(() => session.removeItem(KEY), BLOCKED);
  assert.strictEqual(calls.length, 0);
});

test('a key object that changes its string value cannot slip through', () => {
  const { local, calls } = load();
  let n = 0;
  const sneaky = { toString() { return n++ === 0 ? KEY : 'other'; } };
  // The guard reads the key once; what it checks is what is written.
  try { local.setItem(sneaky, 'x'); } catch (_) { /* either outcome is fine */ }
  for (const c of calls) assert.strictEqual(c[2], KEY);
});

test('the persistence policy names the one key', () => {
  const src = code;
  assert.ok(/localStorageAllowedKeys/.test(src));
});
