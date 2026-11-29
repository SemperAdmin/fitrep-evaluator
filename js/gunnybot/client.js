/**
 * GenAI.mil chat client. OpenAI-compatible, Bearer auth, non-streaming.
 *
 * api.genai.mil refuses every browser client (no CORS), so the only base URL
 * this module uses is the local helper's own origin plus /api, and only when
 * the page itself is served from loopback. Anywhere else it refuses, because
 * a remote proxy would receive the key and the text. Nothing here retries: a
 * completion bills STARK credits. Ported from the Semper Admin Portal client
 * (src/lib/genai/client.ts).
 */
/* global module, require */
(function () {
  'use strict';

  const LocalHost = (typeof module !== 'undefined' && module.exports)
    ? require('./localHost.js')
    : window.FitrepLocalHost;

  // The model the Semper Admin Portal defaults to for GenAI.mil (standard lane).
  const DEFAULT_MODEL = 'gemini-3.8-flash-withtools';

  // Free assist-lane models discard every system message, which would drop the
  // guardrails in prompts.js. Refused here and hidden from the model list.
  const ASSIST_LANE_MODEL_IDS = [
    'gemini-3.8-flash',
    'gemini-4-argon',
    'gemini-4-carbon',
    'gemini-4-hydrogen',
    'gemini-4-neon'
  ];

  const STARK_USER_UI = 'https://genai.mil/stark/user-ui';
  const UNLOCK_PREFIX = 'https://genai.mil/stark/';
  const DEFAULT_MAX_TOKENS = 1500;
  const HOST_ERROR_MAX = 800;
  const MESSAGE_MAX = 300;
  const NETWORK_MAX = 200;

  const NOT_LOCAL =
    'Blocked. This page is not running from the local helper, and the app never sends your key or text to a remote address. Open the app from the helper\'s http://127.0.0.1 address.';

  /**
   * The helper's API base when the page is on loopback.
   * @param {{protocol: string, hostname: string, origin: string}} [loc]
   *   A location-like object. Defaults to window.location.
   * @returns {string|null} Origin plus /api, or null off loopback.
   */
  function loopbackApiBase(loc) {
    const l = loc || (typeof window !== 'undefined' ? window.location : null);
    if (!l) return null;
    if (l.protocol !== 'http:' && l.protocol !== 'https:') return null;
    return LocalHost.isLoopback(l.hostname) ? l.origin + '/api' : null;
  }

  function redact(text, key) {
    return key.length === 0 ? text : text.split(key).join('[redacted-key]');
  }

  // Cut on characters, never inside a surrogate pair.
  function truncate(text, max) {
    const chars = Array.from(text);
    return chars.length > max ? chars.slice(0, max).join('') + '...' : text;
  }

  /**
   * An unlock link is shown only when it stays on genai.mil/stark with no
   * fragment, so a tampered body cannot put another link in front of the user.
   * @param {unknown} raw The unlock_url value from the response.
   * @returns {string} The link, or an empty string.
   */
  function trustedUnlockUrl(raw) {
    if (typeof raw !== 'string') return '';
    const value = raw.trim();
    if (value.indexOf(UNLOCK_PREFIX) !== 0 || value.indexOf('#') !== -1) return '';
    let u;
    try { u = new URL(value); } catch (e) { return ''; }
    if (u.protocol !== 'https:' || u.hostname !== 'genai.mil' || u.port !== '' ||
        u.username !== '' || u.password !== '' || u.pathname.indexOf('/stark/') !== 0) {
      return '';
    }
    return value;
  }

  function describe401(error) {
    const err = error && typeof error === 'object' ? error : {};
    const msg = typeof err.message === 'string' ? truncate(err.message, NETWORK_MAX) : '';
    const unlock = trustedUnlockUrl(err.unlock_url);
    if (unlock) {
      return 'GenAI.mil locked this key' + (msg ? ' (' + msg + ')' : '') +
        '. Open this link, sign in with your CAC to unlock the key, then try again: ' + unlock;
    }
    return 'GenAI.mil refused the key with 401' + (msg ? ': ' + msg : '') +
      '. STARK keys expire and can be locked. Check, unlock or reissue the key at ' +
      STARK_USER_UI + ', then enter it again.';
  }

  /**
   * Turn a non-2xx response into text for the user. The helper's own error
   * text shows verbatim.
   * @param {number} status The HTTP status.
   * @param {string} body The response body.
   * @param {string|null} requestId The x-request-id header, if any.
   * @param {string} key The key in use, scrubbed from the text.
   * @returns {string} A message for the user.
   */
  function describeHttpError(status, body, requestId, key) {
    let parsed = null;
    try { parsed = JSON.parse(redact(body, key)); } catch (e) { parsed = null; }
    const error = parsed && typeof parsed === 'object' ? parsed.error : undefined;
    let text;
    if (typeof error === 'string' && error.length > 0) {
      // The helper's own {"error": "<cause and fix>"}. Shown as written.
      text = truncate(error, HOST_ERROR_MAX);
    } else if (status === 401) {
      text = describe401(error);
    } else if (error && typeof error === 'object') {
      const m = error.message;
      text = 'GenAI.mil returned HTTP ' + status +
        (typeof m === 'string' && m ? ': ' + truncate(m, MESSAGE_MAX) : '.');
    } else {
      text = 'Request failed (HTTP ' + status + ').';
    }
    if (requestId && text.indexOf(requestId) === -1) {
      text += ' Quote request ID ' + requestId + ' on a STARK support ticket.';
    }
    return text;
  }

  function networkMessage(err, key) {
    const raw = err && typeof err.message === 'string' ? err.message : String(err);
    return 'Could not reach the local helper. Check that its window is still open. (' +
      truncate(redact(raw, key), NETWORK_MAX) + ')';
  }

  async function readBody(res) {
    try { return await res.text(); } catch (e) { return ''; }
  }

  /**
   * One chat completion through the local helper. One attempt only.
   * @param {{apiKey: string, model: string, messages: Array<{role: string, content: string}>, maxTokens?: number, signal?: AbortSignal}} params
   *   The request.
   * @returns {Promise<{ok: true, text: string, requestId: string|null}|{ok: false, error: string}>}
   *   The answer text, or the message to show.
   */
  async function chat(params) {
    const base = loopbackApiBase();
    if (base === null) return { ok: false, error: NOT_LOCAL };
    const model = String(params.model || '').trim();
    if (ASSIST_LANE_MODEL_IDS.indexOf(model) !== -1) {
      return {
        ok: false,
        error: 'Blocked. ' + model + ' is a free assist-lane model and it discards the instructions that keep answers inside the app. Pick a -withtools model, for example ' + DEFAULT_MODEL + '.'
      };
    }
    let res;
    try {
      // One attempt only. A completion bills credits, so there is no retry.
      res = await fetch(base + '/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + params.apiKey },
        body: JSON.stringify({
          model: model,
          messages: params.messages,
          stream: false,
          max_tokens: params.maxTokens || DEFAULT_MAX_TOKENS
        }),
        signal: params.signal
      });
    } catch (err) {
      return { ok: false, error: networkMessage(err, params.apiKey) };
    }
    const requestId = res.headers.get('x-request-id');
    const raw = await readBody(res);
    if (!res.ok) {
      return { ok: false, error: describeHttpError(res.status, raw, requestId, params.apiKey) };
    }
    let json;
    try { json = JSON.parse(raw); } catch (e) {
      return { ok: false, error: 'GenAI.mil returned a response that is not JSON.' };
    }
    const choice = json && Array.isArray(json.choices) ? json.choices[0] : null;
    const content = choice && choice.message ? choice.message.content : null;
    if (typeof content !== 'string' || content.trim().length === 0) {
      return {
        ok: false,
        error: 'GenAI.mil returned no answer text.' + (requestId ? ' Request ID ' + requestId + '.' : '')
      };
    }
    return { ok: true, text: toPlainText(content), requestId: requestId };
  }

  // Model answers are shown as plain text. Strip Markdown the model adds
  // anyway: headings, rules, bullets, bold and italic markers, backticks and
  // link syntax. [n] citations are kept.
  function toPlainText(text) {
    let s = String(text == null ? '' : text).replace(/\r\n/g, '\n');
    s = s.replace(/^[ \t]*```[^\n]*$/gm, '');
    s = s.replace(/^[ \t]{0,3}([-*_])([ \t]*\1){2,}[ \t]*$/gm, '');
    s = s.replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '');
    s = s.replace(/^[ \t]{0,3}>[ \t]?/gm, '');
    s = s.replace(/^([ \t]*)[*+][ \t]+/gm, '$1- ');
    s = s.replace(/\*\*\*(\S(?:[\s\S]*?\S)?)\*\*\*/g, '$1');
    s = s.replace(/\*\*(\S(?:[\s\S]*?\S)?)\*\*/g, '$1');
    s = s.replace(/__(\S(?:[\s\S]*?\S)?)__/g, '$1');
    s = s.replace(/(^|[^\w*])\*(\S(?:[^*\n]*?\S)?)\*(?![\w*])/gm, '$1$2');
    s = s.replace(/`([^`\n]+)`/g, '$1');
    s = s.replace(/\[([^\]\n]+)\]\((https?:[^)\s]+)\)/g, '$1 ($2)');
    s = s.replace(/[ \t]+$/gm, '');
    s = s.replace(/\n{3,}/g, '\n\n');
    return s.trim();
  }

  /**
   * GET /v1/models through the local helper. Assist-lane models are left out.
   * @param {string} apiKey The user's key.
   * @param {AbortSignal} [signal] Optional abort signal.
   * @returns {Promise<{ok: true, models: string[]}|{ok: false, error: string}>}
   *   The model ids, or the message to show.
   */
  async function listModels(apiKey, signal) {
    const base = loopbackApiBase();
    if (base === null) return { ok: false, error: NOT_LOCAL };
    let res;
    try {
      res = await fetch(base + '/v1/models', {
        method: 'GET',
        headers: { authorization: 'Bearer ' + apiKey },
        signal: signal
      });
    } catch (err) {
      return { ok: false, error: networkMessage(err, apiKey) };
    }
    const requestId = res.headers.get('x-request-id');
    const raw = await readBody(res);
    if (!res.ok) {
      return { ok: false, error: describeHttpError(res.status, raw, requestId, apiKey) };
    }
    try {
      const data = JSON.parse(raw).data;
      const ids = (Array.isArray(data) ? data : [])
        .map(function (m) { return m && m.id; })
        .filter(function (id) { return typeof id === 'string' && id.length > 0; })
        .filter(function (id) { return ASSIST_LANE_MODEL_IDS.indexOf(id) === -1; });
      return { ok: true, models: ids };
    } catch (e) {
      return { ok: false, error: 'GenAI.mil returned a model list that is not JSON.' };
    }
  }

  const api = {
    DEFAULT_MODEL: DEFAULT_MODEL,
    toPlainText: toPlainText,
    ASSIST_LANE_MODEL_IDS: ASSIST_LANE_MODEL_IDS,
    STARK_USER_UI: STARK_USER_UI,
    loopbackApiBase: loopbackApiBase,
    trustedUnlockUrl: trustedUnlockUrl,
    describeHttpError: describeHttpError,
    chat: chat,
    listModels: listModels
  };
  if (typeof window !== 'undefined') window.FitrepAssistant = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
