'use strict';

// js/settings.js (CHARTER-AMENDMENT-003.md): the one settings key, its
// versioned envelope, validation of whatever is read back, the round trip,
// and the prefill of the setup card's Reporting Senior field.

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const Settings = require('../js/settings.js');
const KEY = 'fitrep.settings.v1';

function fakeStorage() {
  const data = {};
  return {
    data,
    getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; }
  };
}

function restore(had) {
  if (had) Object.defineProperty(globalThis, 'localStorage', had);
  else delete globalThis.localStorage;
}

function withStorage(fn) {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const s = fakeStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: s, configurable: true, writable: true });
  try { fn(s); } finally { restore(had); }
}

const env = (data) => JSON.stringify({ v: 1, data });
const DEFAULTS = { rsName: '', rsRank: '', theme: 'light' };

test('the key is fitrep.settings.v1 and the envelope is versioned', () => {
  assert.strictEqual(Settings.KEY, KEY);
  withStorage((s) => {
    const r = Settings.save({ rsName: 'Synthetic RS', rsRank: 'Col' });
    assert.strictEqual(r.ok, true);
    assert.deepStrictEqual(Object.keys(s.data), [KEY]);
    assert.deepStrictEqual(JSON.parse(s.data[KEY]), { v: 1, data: { rsName: 'Synthetic RS', rsRank: 'Col', theme: 'light' } });
  });
});

test('round trip: save, read back, change one field, clear', () => {
  withStorage((s) => {
    assert.deepStrictEqual(Settings.get(), DEFAULTS);
    Settings.save({ rsName: 'A', rsRank: 'Maj' });
    Settings.save({ theme: 'dark' });
    assert.deepStrictEqual(Settings.get(), { rsName: 'A', rsRank: 'Maj', theme: 'dark' });
    Settings.clear();
    assert.strictEqual(s.data[KEY], undefined);
    assert.deepStrictEqual(Settings.get(), DEFAULTS);
  });
});

test('prefill text is "rank name", trimmed, and empty without defaults', () => {
  assert.strictEqual(Settings.defaultRsText({ rsName: 'Smith', rsRank: 'Col' }), 'Col Smith');
  assert.strictEqual(Settings.defaultRsText({ rsName: 'Smith', rsRank: '' }), 'Smith');
  assert.strictEqual(Settings.defaultRsText({ rsName: '', rsRank: 'Col' }), 'Col');
  assert.strictEqual(Settings.defaultRsText({ rsName: '', rsRank: '' }), '');
  withStorage(() => {
    Settings.save({ rsName: 'Jones', rsRank: 'LtCol' });
    assert.strictEqual(Settings.defaultRsText(), 'LtCol Jones');
  });
});

test('validation rejects bad shapes, wrong types, long text, bad theme, unknown fields', () => {
  const bad = [
    null, 'x', 5, [], [1], true,
    { rsName: 5 }, { rsName: null }, { rsRank: {} }, { rsRank: ['Col'] },
    { rsName: 'x'.repeat(101) }, { rsRank: 'x'.repeat(101) },
    { theme: 'blue' }, { theme: 'DARK' }, { theme: 1 }, { theme: ['dark'] },
    { rsName: 'bad\u0000name' }, { rsName: 'line\nbreak' },
    { extra: 'x' }, { rsName: 'a', password: 'x' }
  ];
  bad.forEach((d, i) => assert.strictEqual(Settings.validateData(d).ok, false, 'case ' + i));
  assert.strictEqual(Settings.validateData({ rsName: 'x'.repeat(100), theme: 'dark' }).ok, true);
  assert.strictEqual(Settings.validateData({}).ok, true);
});

test('parse rejects a bad envelope, a wrong version, junk text and prototype keys', () => {
  const bad = [
    '', 'not json', '[]', 'null', '5',
    '{"v":1}', '{"data":{}}', '{"v":2,"data":{}}', '{"v":"1","data":{}}', '{"v":1,"data":[]}',
    '{"v":1,"data":{},"extra":1}',
    '{"v":1,"data":{"__proto__":{"theme":"dark"}}}',
    '{"v":1,"data":{"constructor":{"prototype":{"x":1}}}}',
    '{"__proto__":{"v":1},"v":1,"data":{}}',
    'x'.repeat(5000)
  ];
  bad.forEach((t, i) => assert.strictEqual(Settings.parse(t).ok, false, 'case ' + i));
  assert.strictEqual(Settings.parse(env({ rsName: 'ok' })).ok, true);
  // A prototype key never reaches Object.prototype.
  Settings.parse('{"v":1,"data":{"__proto__":{"polluted":true}}}');
  assert.strictEqual({}.polluted, undefined);
});

test('invalid stored settings are removed and defaults are returned', () => {
  withStorage((s) => {
    s.data[KEY] = env({ theme: 'purple' });
    assert.deepStrictEqual(Settings.get(), DEFAULTS);
    assert.strictEqual(s.data[KEY], undefined);
  });
});

test('save refuses invalid changes and writes nothing', () => {
  withStorage((s) => {
    assert.strictEqual(Settings.save({ theme: 'blue' }).ok, false);
    assert.strictEqual(Settings.save({ rsName: 'x'.repeat(101) }).ok, false);
    assert.strictEqual(s.data[KEY], undefined);
  });
});

test('a blocked storage never throws', () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const boom = () => { throw new Error('blocked'); };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: boom, setItem: boom, removeItem: boom }
  });
  try {
    assert.deepStrictEqual(Settings.get(), DEFAULTS);
    assert.strictEqual(Settings.save({ theme: 'dark' }).ok, false);
    Settings.clear();
  } finally { restore(had); }
});

test('the settings code stores no key and no GenAI value', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'settings.js'), 'utf8');
  assert.ok(!/genai|apiKey|password|sessionStorage|indexedDB|cookie/i.test(src.replace(/\/\*[\s\S]*?\*\//g, '')));
});

test('navigation.js prefills the Reporting Senior only when empty or still the old default', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'navigation.js'), 'utf8');
  const m = src.match(/function prefillReportingSenior\(\) \{[\s\S]*?\n\}/);
  assert.ok(m, 'prefillReportingSenior is in navigation.js');
  const input = { value: '', dataset: {} };
  let text = 'Col Smith';
  const ctx = {
    document: { getElementById: (id) => (id === 'evaluatorCombinedInput' ? input : null) },
    window: { FitrepSettings: { defaultRsText: () => text } }
  };
  vm.createContext(ctx);
  vm.runInContext(m[0] + '\nthis.prefill = prefillReportingSenior;', ctx);
  ctx.prefill();
  assert.strictEqual(input.value, 'Col Smith');
  text = 'Maj Jones';
  ctx.prefill(); // still the previous default: follows the new one
  assert.strictEqual(input.value, 'Maj Jones');
  input.value = 'Capt Typed By User';
  text = 'Col Other';
  ctx.prefill(); // the user typed it: never overwritten
  assert.strictEqual(input.value, 'Capt Typed By User');
});
