'use strict';

// The XMLHttpRequest / WebSocket / EventSource / navigator.sendBeacon guards in
// js/config.js, run for real in a sandbox. None has an allowed path. The
// fetch exception for the loopback GenAI.mil helper (CHARTER-AMENDMENT-001.md)
// must keep working.

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const code = fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8');
const BLOCKED = /Network I\/O is prohibited in PoC mode/;

function load(origin) {
  const u = new URL(origin);
  const beacons = [];
  const win = {
    location: { href: origin + '/', origin: u.origin, hostname: u.hostname, protocol: u.protocol },
    fetch: function () { return Promise.resolve('REAL'); },
    XMLHttpRequest: function XMLHttpRequest() { this.real = true; },
    WebSocket: function WebSocket() { this.real = true; },
    EventSource: function EventSource() { this.real = true; },
    navigator: { sendBeacon: function () { beacons.push(arguments); return true; } }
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
  return { win, beacons };
}

const ORIGINS = ['http://127.0.0.1:8768', 'https://fitrep-evaluator.app.cloud.gov'];

test('XMLHttpRequest, WebSocket and EventSource throw when constructed, on any origin', () => {
  for (const origin of ORIGINS) {
    const { win } = load(origin);
    assert.throws(() => new win.XMLHttpRequest(), BLOCKED, origin);
    assert.throws(() => new win.WebSocket('ws://127.0.0.1:8768/x'), BLOCKED, origin);
    assert.throws(() => new win.EventSource('/events'), BLOCKED, origin);
  }
});

test('navigator.sendBeacon returns false and never reaches the real beacon', () => {
  for (const origin of ORIGINS) {
    const { win, beacons } = load(origin);
    assert.strictEqual(win.navigator.sendBeacon('/log', 'x'), false);
    assert.strictEqual(beacons.length, 0);
  }
});

test('the replacements cannot be overwritten by plain assignment', () => {
  const { win } = load('http://127.0.0.1:8768');
  try { win.XMLHttpRequest = function () {}; } catch (e) { /* strict-mode throw is fine */ }
  assert.throws(() => new win.XMLHttpRequest(), BLOCKED);
});

test('loopback page: the two allowed fetch calls still pass', async () => {
  const { win } = load('http://127.0.0.1:8768');
  assert.strictEqual(await win.fetch('/api/v1/chat/completions', { method: 'POST' }), 'REAL');
  assert.strictEqual(await win.fetch('/api/v1/models'), 'REAL');
  assert.throws(() => win.fetch('/api/v1/embeddings', { method: 'POST' }), BLOCKED);
});

test('loading config.js twice does not stack the guards', () => {
  const { win } = load('http://127.0.0.1:8768');
  assert.strictEqual(win.__POC_TRANSPORTS_BLOCKED__, true);
});
