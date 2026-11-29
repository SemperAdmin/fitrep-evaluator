/**
 * User settings (CHARTER-AMENDMENT-003.md).
 *
 * ONE localStorage key, 'fitrep.settings.v1', holds a versioned envelope
 * {v: 1, data: {rsName, rsRank, theme}}: the default Reporting Senior name and
 * rank, and light or dark. Nothing else is stored here. The user can clear it
 * at any time. The GenAI.mil key is never part of it. Whatever is read back is
 * untrusted: it is parsed, checked field by field, and rebuilt as a fresh
 * object, or discarded.
 *
 * Public surface: window.FitrepSettings (and module.exports under Node).
 */
(function () {
  'use strict';

  const KEY = 'fitrep.settings.v1';
  const VERSION = 1;
  const MAX_LEN = 100;
  const MAX_BYTES = 2048;
  const THEMES = ['light', 'dark'];
  const FIELDS = ['rsName', 'rsRank', 'theme'];
  const DEFAULTS = Object.freeze({ rsName: '', rsRank: '', theme: 'light' });
  // eslint-disable-next-line no-control-regex
  const CONTROL = /[\u0000-\u001f\u007f]/;

  const isNode = typeof module !== 'undefined' && module.exports;
  const root = typeof window !== 'undefined' ? window : globalThis;

  function isPlain(v) {
    if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
    const p = Object.getPrototypeOf(v);
    return p === Object.prototype || p === null;
  }

  function text(v) {
    return typeof v === 'string' && v.length <= MAX_LEN && !CONTROL.test(v);
  }

  /**
   * Check a settings object (the "data" part) and rebuild it as a fresh one.
   * Missing fields take their defaults; unknown or malformed ones reject it.
   * @param {*} data The candidate.
   * @returns {{ok: boolean, data?: object, error?: string}} Result.
   */
  function validateData(data) {
    if (!isPlain(data)) return { ok: false, error: 'not an object' };
    const keys = Object.keys(data);
    for (let i = 0; i < keys.length; i++) {
      if (FIELDS.indexOf(keys[i]) === -1) return { ok: false, error: 'unknown field' };
    }
    const out = { rsName: DEFAULTS.rsName, rsRank: DEFAULTS.rsRank, theme: DEFAULTS.theme };
    if (data.rsName !== undefined) {
      if (!text(data.rsName)) return { ok: false, error: 'bad rsName' };
      out.rsName = data.rsName;
    }
    if (data.rsRank !== undefined) {
      if (!text(data.rsRank)) return { ok: false, error: 'bad rsRank' };
      out.rsRank = data.rsRank;
    }
    if (data.theme !== undefined) {
      if (typeof data.theme !== 'string' || THEMES.indexOf(data.theme) === -1) return { ok: false, error: 'bad theme' };
      out.theme = data.theme;
    }
    return { ok: true, data: out };
  }

  /**
   * Parse and check the stored envelope text.
   * @param {*} raw The stored string.
   * @returns {{ok: boolean, data?: object, error?: string}} Result.
   */
  function parse(raw) {
    if (typeof raw !== 'string' || raw.length > MAX_BYTES) return { ok: false, error: 'bad text' };
    let obj;
    try { obj = JSON.parse(raw); } catch (_) { return { ok: false, error: 'not JSON' }; }
    if (!isPlain(obj)) return { ok: false, error: 'not an envelope' };
    const keys = Object.keys(obj);
    if (keys.length !== 2 || keys.indexOf('v') === -1 || keys.indexOf('data') === -1) return { ok: false, error: 'bad envelope' };
    if (obj.v !== VERSION) return { ok: false, error: 'unsupported version' };
    return validateData(obj.data);
  }

  function store() {
    try { return root.localStorage || null; } catch (_) { return null; }
  }

  function copyDefaults() {
    return { rsName: DEFAULTS.rsName, rsRank: DEFAULTS.rsRank, theme: DEFAULTS.theme };
  }

  /**
   * Read the saved settings. Unreadable or invalid storage is removed and the
   * defaults are returned.
   * @returns {{rsName: string, rsRank: string, theme: string}} Settings.
   */
  function get() {
    const s = store();
    if (!s) return copyDefaults();
    let raw = null;
    try { raw = s.getItem(KEY); } catch (_) { return copyDefaults(); }
    if (raw === null) return copyDefaults();
    const r = parse(raw);
    if (r.ok) return r.data;
    try { s.removeItem(KEY); } catch (_) { /* nothing more to do */ }
    return copyDefaults();
  }

  /**
   * Merge changes into the settings and save them.
   * @param {object} changes Any of rsName, rsRank, theme.
   * @returns {{ok: boolean, data?: object, error?: string}} Result.
   */
  function save(changes) {
    const merged = Object.assign(get(), changes || {});
    const r = validateData(merged);
    if (!r.ok) return r;
    const s = store();
    if (!s) return { ok: false, error: 'storage unavailable' };
    try {
      s.setItem(KEY, JSON.stringify({ v: VERSION, data: r.data }));
    } catch (_) {
      return { ok: false, error: 'storage blocked' };
    }
    return r;
  }

  /**
   * Remove the saved settings from this device.
   * @returns {void}
   */
  function clear() {
    const s = store();
    if (!s) return;
    try { s.removeItem(KEY); } catch (_) { /* nothing more to do */ }
  }

  /**
   * The default Reporting Senior as the setup card shows it: "rank name".
   * @param {{rsName: string, rsRank: string}} [settings] Defaults to the saved ones.
   * @returns {string} The text, or '' when no default is set.
   */
  function defaultRsText(settings) {
    const st = settings || get();
    return ((st.rsRank ? st.rsRank + ' ' : '') + (st.rsName || '')).trim();
  }

  /**
   * Put the saved theme on the page.
   * @param {string} [theme] 'light' or 'dark'; the saved one by default.
   * @returns {void}
   */
  function applyTheme(theme) {
    if (typeof document === 'undefined') return;
    const t = THEMES.indexOf(theme) === -1 ? get().theme : theme;
    const run = function () { document.body.classList.toggle('dark', t === 'dark'); };
    if (document.body) run();
    else document.addEventListener('DOMContentLoaded', run);
  }

  const api = {
    KEY: KEY,
    VERSION: VERSION,
    MAX_LEN: MAX_LEN,
    THEMES: THEMES,
    DEFAULTS: DEFAULTS,
    validateData: validateData,
    parse: parse,
    get: get,
    save: save,
    clear: clear,
    defaultRsText: defaultRsText,
    applyTheme: applyTheme
  };

  if (typeof window !== 'undefined') {
    window.FitrepSettings = api;
    applyTheme();
  }
  if (isNode) module.exports = api;
})();
