/**
 * FITREP Evaluator - PoC Configuration
 *
 * PROOF OF CONCEPT. NOT A SYSTEM OF RECORD.
 *
 * All cloud, GitHub, Supabase, Render, authentication, and persistence
 * configuration has been removed under Phase 1 of the PoC compliance
 * realignment. See PoC-CHARTER.md, paragraph 4 constraints.
 *
 * AMENDED under CHARTER-AMENDMENT-001.md: when, and only when, the page is
 * served from loopback, the fetch guard lets through exactly two same-origin
 * calls to the local helper. Every other fetch is blocked as before. The
 * storage guard is unchanged.
 */
(function () {
  'use strict';

  // Application identity
  const APP_CONFIG = {
    appName: 'FITREP Evaluator (PoC)',
    appVersion: '3.1.0-poc',
    posture: 'proof-of-concept'
  };

  // Network policy - hard prohibition on external calls. The one exception
  // is CHARTER-AMENDMENT-001.md: from a loopback page only, these two
  // same-origin calls to the local helper (host-python/fitrep_host.py).
  const NETWORK_POLICY = {
    fetchAllowed: false,
    xhrAllowed: false,
    webSocketAllowed: false,
    externalEndpoints: [],
    loopbackHelperCalls: Object.freeze([
      Object.freeze({ method: 'POST', path: '/api/v1/chat/completions' }),
      Object.freeze({ method: 'GET', path: '/api/v1/models' })
    ])
  };

  // Persistence policy - in-memory only
  const PERSISTENCE_POLICY = {
    localStorage: false,
    sessionStorage: false,
    indexedDB: false,
    cookies: false,
    inMemoryOnly: true
  };

  // True when the page itself is served from this computer.
  function isLoopbackHost(hostname) {
    return hostname === 'localhost' || hostname === '127.0.0.1' ||
      hostname === '[::1]' || hostname === '::1';
  }

  // Returns the normalized call {target, method} when a loopback page calls an
  // allowed path with its method, on its own origin; otherwise null. Anything
  // unparseable is refused. The URL is read from the input exactly once and
  // the caller must fetch that same string, so a hostile object whose url
  // getter or toString() changes between calls cannot pass the check and then
  // reach a different URL. A real Request is immutable, so it is passed as is.
  function normalizeHelperCall(input, init) {
    try {
      const loc = window.location;
      if (!loc || !isLoopbackHost(loc.hostname)) return null;
      let urlStr;
      let method = 'GET';
      let isRequest = false;
      if (typeof input === 'string') urlStr = input;
      else if (input instanceof URL) urlStr = input.href;
      else if (typeof Request !== 'undefined' && input instanceof Request) {
        isRequest = true;
        urlStr = input.url;
        method = input.method;
      } else if (input && typeof input === 'object') {
        urlStr = input.url; // one read only
        const m = input.method;
        if (typeof m === 'string') method = m;
      } else return null;
      if (typeof urlStr !== 'string') return null;
      if (init && typeof init.method === 'string') method = init.method;
      method = method.toUpperCase();
      const target = new URL(urlStr, loc.href);
      if (target.origin !== loc.origin || target.search !== '' || target.hash !== '') return null;
      const ok = NETWORK_POLICY.loopbackHelperCalls.some(function (c) {
        return c.method === method && c.path === target.pathname;
      });
      if (!ok) return null;
      return { fetchInput: isRequest ? input : target.href, method: method, pathname: target.pathname };
    } catch (e) {
      return null;
    }
  }

  // Method and pathname of a blocked call, for the console. Never throws.
  function safeDescribe(input, init) {
    try {
      let u = typeof input === 'string' ? input : (input instanceof URL ? input.href : input && input.url);
      let m = (init && init.method) || (input && input.method) || 'GET';
      return String(m).toUpperCase() + ' ' + new URL(String(u), window.location.href).pathname;
    } catch (e) {
      return '(unparseable request)';
    }
  }

  // Expose to the rest of the application
  if (typeof window !== 'undefined') {
    window.APP_CONFIG = Object.freeze(APP_CONFIG);
    window.NETWORK_POLICY = Object.freeze(NETWORK_POLICY);
    window.PERSISTENCE_POLICY = Object.freeze(PERSISTENCE_POLICY);

    // Defensive guard - if any module attempts to call fetch, log and block.
    // Only the two loopback helper calls above pass through.
    if (window.fetch && !window.__POC_FETCH_BLOCKED__) {
      const originalFetch = window.fetch.bind(window);
      window.fetch = function blockedFetch(input, init) {
        const call = normalizeHelperCall(input, init);
        if (call) return originalFetch(call.fetchInput, init);
        // Log only the method and path: never arguments, headers or bodies.
        console.error('[poc-guard] fetch() call blocked. PoC mode prohibits external network I/O.', safeDescribe(input, init));
        throw new Error('Network I/O is prohibited in PoC mode. See PoC-CHARTER.md paragraph 4.');
      };
      window.__POC_FETCH_BLOCKED__ = true;
    }

    // Defensive guard - block localStorage writes. This is a tripwire, not a
    // security boundary: it catches accidental use by this app's own code, but
    // code that captured Storage.prototype first, or any other script on the
    // page, can bypass it. A later change will intentionally allow a single
    // localStorage key for save/resume.
    try {
      const origSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function pocBlockedSetItem(key, value) {
        console.error('[poc-guard] Storage.setItem blocked. Key:', key);
        throw new Error('Persistent storage is prohibited in PoC mode. See PoC-CHARTER.md paragraph 4.');
      };
    } catch (e) {
      console.warn('[poc-guard] Could not patch Storage.setItem:', e);
    }
  }

  console.log('[config] FITREP Evaluator PoC configuration loaded.');
  console.log('[config] Posture:', APP_CONFIG.posture);
  console.log('[config] Network policy:', NETWORK_POLICY);
  console.log('[config] Persistence policy:', PERSISTENCE_POLICY);
})();
