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
    posture: 'proof-of-concept',
    sessionTimeoutMs: 30 * 60 * 1000
  };

  // Input policy - synthetic fixture only
  const INPUT_POLICY = {
    syntheticOnly: true,
    fixtureSource: 'js/syntheticFixture.js',
    realDataPermitted: false,
    bannerAcknowledgmentRequired: true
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

  // Trait grade definitions used by the methodology engine. These are policy
  // text drawn from publicly published FITREP guidance, not personnel data.
  const VALIDATION = {
    syntheticIdPattern: /^MARINE_[A-Z]+_\d{2}$/,
    periodPattern: /^\d{4}-Q[1-4]$/
  };

  // True when the page itself is served from this computer.
  function isLoopbackHost(hostname) {
    return hostname === 'localhost' || hostname === '127.0.0.1' ||
      hostname === '[::1]' || hostname === '::1';
  }

  // True only for a loopback page calling an allowed path with its method, on
  // its own origin. Anything unparseable is refused.
  function isAllowedHelperCall(input, init) {
    try {
      const loc = window.location;
      if (!loc || !isLoopbackHost(loc.hostname)) return false;
      let urlStr;
      let method = 'GET';
      if (typeof input === 'string') urlStr = input;
      else if (input instanceof URL) urlStr = input.href;
      else if (input && typeof input.url === 'string') {
        urlStr = input.url;
        if (typeof input.method === 'string') method = input.method;
      } else return false;
      if (init && typeof init.method === 'string') method = init.method;
      method = method.toUpperCase();
      const target = new URL(urlStr, loc.href);
      if (target.origin !== loc.origin || target.search !== '' || target.hash !== '') return false;
      return NETWORK_POLICY.loopbackHelperCalls.some(function (c) {
        return c.method === method && c.path === target.pathname;
      });
    } catch (e) {
      return false;
    }
  }

  // Expose to the rest of the application
  if (typeof window !== 'undefined') {
    window.APP_CONFIG = Object.freeze(APP_CONFIG);
    window.INPUT_POLICY = Object.freeze(INPUT_POLICY);
    window.NETWORK_POLICY = Object.freeze(NETWORK_POLICY);
    window.PERSISTENCE_POLICY = Object.freeze(PERSISTENCE_POLICY);
    window.VALIDATION = Object.freeze(VALIDATION);

    // Defensive guard - if any module attempts to call fetch, log and block.
    // Only the two loopback helper calls above pass through.
    if (window.fetch && !window.__POC_FETCH_BLOCKED__) {
      const originalFetch = window.fetch.bind(window);
      window.fetch = function blockedFetch(input, init) {
        if (isAllowedHelperCall(input, init)) return originalFetch(input, init);
        console.error('[poc-guard] fetch() call blocked. PoC mode prohibits external network I/O. Arguments:', arguments);
        throw new Error('Network I/O is prohibited in PoC mode. See PoC-CHARTER.md paragraph 4.');
      };
      window.__POC_FETCH_BLOCKED__ = true;
    }

    // Defensive guard - block localStorage writes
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
