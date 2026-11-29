'use strict';

// UIStates.guardNavigation (js/ui-states.js) must not ask "Navigate anyway?"
// when the autosaved draft (CHARTER-AMENDMENT-002) has just been written.

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui-states.js'), 'utf8');

function load(flushResult) {
  const asked = [];
  const body = { classList: { add() {}, remove() {} } };
  const ctx = {
    console,
    document: { body, querySelectorAll: () => [], getElementById: () => null },
    confirm: (m) => { asked.push(m); return false; }
  };
  ctx.window = ctx;
  if (flushResult !== undefined) ctx.FitrepDraft = { flush: () => flushResult };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { UI: ctx.UIStates, asked };
}

test('a saved draft means no prompt, even after edits', () => {
  const { UI, asked } = load(true);
  UI.markDirty();
  assert.strictEqual(UI.guardNavigation(), true);
  assert.deepStrictEqual(asked, []);
  assert.strictEqual(UI.hasUnsavedChanges(), false);
});

test('unsaved edits still ask when the draft did not save', () => {
  const { UI, asked } = load(false);
  UI.markDirty();
  assert.strictEqual(UI.guardNavigation(), false);
  assert.strictEqual(asked.length, 1);
});

test('no edits, no prompt', () => {
  const { UI, asked } = load(undefined);
  assert.strictEqual(UI.guardNavigation(), true);
  assert.deepStrictEqual(asked, []);
});
