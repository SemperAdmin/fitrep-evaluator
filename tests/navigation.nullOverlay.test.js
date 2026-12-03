'use strict';

// The slide-out nav overlay (#navMenuOverlay) was replaced by the header menus
// and no longer exists in index.html. js/navigation.js must not throw on any
// step change, Escape press, touch, or Ctrl+S because of it.

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const src = fs.readFileSync(path.join(root, 'js', 'navigation.js'), 'utf8');

function load(extra) {
  const listeners = {};
  const toasts = [];
  const document = {
    getElementById: () => null,
    querySelectorAll: () => [],
    addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
    body: { style: {} }
  };
  const ctx = Object.assign({
    document, console,
    UI: { CSS: { ACTIVE: 'active' } },
    showToast: (m, t) => toasts.push([m, t]),
    setTimeout, clearTimeout
  }, extra || {});
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { ctx, listeners, toasts };
}

test('index.html no longer carries the nav overlay', () => {
  assert.doesNotMatch(html, /id="navMenuOverlay"/);
});

test('toggleMenu is a no-op when the overlay is absent', () => {
  const { ctx } = load();
  assert.doesNotThrow(() => ctx.toggleMenu());
});

test('Escape and touch handlers do not throw without the overlay', () => {
  const { ctx, listeners } = load();
  ctx.initializeKeyboardNavigation();
  ctx.initializeTouchHandlers();
  for (const fn of listeners.keydown || []) assert.doesNotThrow(() => fn({ key: 'Escape', ctrlKey: false, preventDefault() {} }));
  for (const fn of listeners.touchstart || []) assert.doesNotThrow(() => fn({ target: {} }));
});

test('Ctrl+S flushes the draft and says whether it saved', () => {
  let flushed = 0;
  const { ctx, listeners, toasts } = load({ FitrepDraft: { flush: () => { flushed++; return true; } } });
  ctx.initializeKeyboardNavigation();
  for (const fn of listeners.keydown || []) fn({ key: 's', ctrlKey: true, preventDefault() {} });
  assert.strictEqual(flushed, 1);
  assert.deepStrictEqual(toasts.at(-1), ['Draft saved on this device.', 'success']);
});
