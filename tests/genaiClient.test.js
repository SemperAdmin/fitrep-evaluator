'use strict';

// js/gunnybot/client.js: loopback-only base, one attempt, host error text
// verbatim, unlock-link allowlist, request id, assist-lane refusal.

const test = require('node:test');
const assert = require('assert');

const KEY = 'STARK_' + 'k'.repeat(40);
const LOOP = { protocol: 'http:', hostname: '127.0.0.1', origin: 'http://127.0.0.1:8768', href: 'http://127.0.0.1:8768/' };

let fetchCalls = [];
let nextResponse = null;

function reply(status, body, headers) {
  const h = Object.assign({}, headers || {});
  return {
    ok: status >= 200 && status < 300,
    status: status,
    headers: { get: (n) => (h[n.toLowerCase()] === undefined ? null : h[n.toLowerCase()]) },
    text: () => Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body))
  };
}

global.fetch = function (url, init) {
  fetchCalls.push({ url, init });
  if (nextResponse instanceof Error) return Promise.reject(nextResponse);
  return Promise.resolve(nextResponse);
};
global.window = { location: LOOP };

const Client = require('../js/gunnybot/client.js');

function setup(resp) { fetchCalls = []; nextResponse = resp; }
const params = { apiKey: KEY, model: Client.DEFAULT_MODEL, messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }] };

test('default model is the Portal default', () => {
  assert.strictEqual(Client.DEFAULT_MODEL, 'gemini-3.8-flash-withtools');
});

test('base URL is loopback origin + /api, null elsewhere', () => {
  assert.strictEqual(Client.loopbackApiBase(LOOP), 'http://127.0.0.1:8768/api');
  assert.strictEqual(Client.loopbackApiBase({ protocol: 'http:', hostname: 'localhost', origin: 'http://localhost:8768' }), 'http://localhost:8768/api');
  assert.strictEqual(Client.loopbackApiBase({ protocol: 'https:', hostname: 'fitrep-evaluator.app.cloud.gov', origin: 'https://fitrep-evaluator.app.cloud.gov' }), null);
  assert.strictEqual(Client.loopbackApiBase({ protocol: 'file:', hostname: '', origin: 'null' }), null);
});

test('success: one POST with bearer key, non-streaming, text and request id returned', async () => {
  setup(reply(200, { choices: [{ message: { content: 'Answer.' } }] }, { 'x-request-id': 'req-1' }));
  const r = await Client.chat(params);
  assert.deepStrictEqual(r, { ok: true, text: 'Answer.', requestId: 'req-1' });
  assert.strictEqual(fetchCalls.length, 1);
  assert.strictEqual(fetchCalls[0].url, 'http://127.0.0.1:8768/api/v1/chat/completions');
  assert.strictEqual(fetchCalls[0].init.method, 'POST');
  assert.strictEqual(fetchCalls[0].init.headers.authorization, 'Bearer ' + KEY);
  const body = JSON.parse(fetchCalls[0].init.body);
  assert.strictEqual(body.stream, false);
  assert.strictEqual(body.model, params.model);
  assert.ok(!fetchCalls[0].url.includes(KEY) && !fetchCalls[0].init.body.includes(KEY));
});

test('errors are never retried: one fetch on 500, 401 and a network failure', async () => {
  setup(reply(500, 'oops'));
  await Client.chat(params);
  assert.strictEqual(fetchCalls.length, 1);
  setup(reply(401, { error: { message: 'bad' } }));
  await Client.chat(params);
  assert.strictEqual(fetchCalls.length, 1);
  setup(new Error('socket hang up'));
  const r = await Client.chat(params);
  assert.strictEqual(fetchCalls.length, 1);
  assert.match(r.error, /Could not reach the local helper/);
});

test('host error text is shown verbatim, with the request id appended', async () => {
  setup(reply(421, { error: 'Host header refused. Open the page from http://127.0.0.1.' }, { 'x-request-id': 'abc' }));
  const r = await Client.chat(params);
  assert.strictEqual(r.ok, false);
  assert.ok(r.error.startsWith('Host header refused. Open the page from http://127.0.0.1.'));
  assert.ok(r.error.endsWith('Quote request ID abc on a STARK support ticket.'));
});

test('401 with a trusted unlock_url shows the link', async () => {
  const url = 'https://genai.mil/stark/unlock?key=1';
  setup(reply(401, { error: { message: 'key locked', unlock_url: url } }));
  const r = await Client.chat(params);
  assert.ok(r.error.includes(url));
  assert.ok(r.error.includes('locked'));
});

test('401 with an untrusted unlock_url falls back to the user-ui page', async () => {
  const bad = [
    'https://evil.example/stark/unlock',
    'http://genai.mil/stark/unlock',
    'https://genai.mil/stark/unlock#frag',
    'https://genai.mil.evil.example/stark/x',
    'https://genai.mil:8443/stark/x',
    'https://user:pw@genai.mil/stark/x',
    'https://genai.mil/starkx/x',
    'https://genai.mil/other',
    42,
    null
  ];
  for (const u of bad) {
    assert.strictEqual(Client.trustedUnlockUrl(u), '', String(u));
    setup(reply(401, { error: { message: 'locked', unlock_url: u } }));
    const r = await Client.chat(params);
    assert.ok(r.error.includes('https://genai.mil/stark/user-ui'), String(u));
    if (typeof u === 'string') assert.ok(!r.error.includes(u), String(u));
  }
});

test('plain 401 with no body points at the user-ui page', async () => {
  setup(reply(401, ''));
  const r = await Client.chat(params);
  assert.ok(r.error.includes('https://genai.mil/stark/user-ui'));
});

test('the key is scrubbed from an error body', () => {
  const text = Client.describeHttpError(502, JSON.stringify({ error: { message: 'echo ' + KEY } }), null, KEY);
  assert.ok(!text.includes(KEY));
});

test('assist-lane models are refused before any request', async () => {
  for (const id of Client.ASSIST_LANE_MODEL_IDS) {
    setup(reply(200, {}));
    const r = await Client.chat(Object.assign({}, params, { model: id }));
    assert.strictEqual(r.ok, false, id);
    assert.strictEqual(fetchCalls.length, 0, id);
  }
});

test('off loopback: refuses without calling fetch', async () => {
  setup(reply(200, {}));
  global.window.location = { protocol: 'https:', hostname: 'fitrep-evaluator.app.cloud.gov', origin: 'https://fitrep-evaluator.app.cloud.gov' };
  try {
    const r = await Client.chat(params);
    assert.strictEqual(r.ok, false);
    assert.match(r.error, /^Blocked\./);
    assert.strictEqual(fetchCalls.length, 0);
    const m = await Client.listModels(KEY);
    assert.strictEqual(m.ok, false);
    assert.strictEqual(fetchCalls.length, 0);
  } finally {
    global.window.location = LOOP;
  }
});

test('listModels: GET /v1/models, assist-lane models filtered', async () => {
  setup(reply(200, { data: [{ id: 'gemini-3.8-flash-withtools' }, { id: 'gemini-4-neon' }, { id: 'x-withtools' }] }));
  const r = await Client.listModels(KEY);
  assert.deepStrictEqual(r, { ok: true, models: ['gemini-3.8-flash-withtools', 'x-withtools'] });
  assert.strictEqual(fetchCalls[0].url, 'http://127.0.0.1:8768/api/v1/models');
  assert.strictEqual(fetchCalls[0].init.method, 'GET');
});

test('empty answer text is an error, not a success', async () => {
  setup(reply(200, { choices: [{ message: { content: '  ' } }] }, { 'x-request-id': 'r9' }));
  const r = await Client.chat(params);
  assert.strictEqual(r.ok, false);
  assert.ok(r.error.includes('r9'));
});

test('answers are shown as plain text: Markdown markers are stripped, citations kept', () => {
  assert.strictEqual(Client.toPlainText('### **MCO 1610.7B Verification Flags**\n1. **Sentence Fragment (Grammar/Clarity):**\n   * *Draft:* *"In mission accomplishment, MRO results achieved."*\n   * *Issue:* Lacks an active verb.\n\n---\n\n* The phrase *"during the reporting period"* appears twice. See [the order](https://example.mil/x) and cite [2].\nUse `snake_case_name` as is.'), 'MCO 1610.7B Verification Flags\n1. Sentence Fragment (Grammar/Clarity):\n   - Draft: "In mission accomplishment, MRO results achieved."\n   - Issue: Lacks an active verb.\n\n- The phrase "during the reporting period" appears twice. See the order (https://example.mil/x) and cite [2].\nUse snake_case_name as is.');
  assert.strictEqual(Client.toPlainText('Plain text stays as is.'), 'Plain text stays as is.');
});
