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
 * calls to the local helper. Every other fetch is blocked as before.
 * POA&M 05: that exception exists only in a GENAI_ENABLED build. The regions
 * between @genai-start and @genai-end lines are cut by scripts/build.mjs from
 * every deployed build, so there the fetch guard blocks every call.
 *
 * AMENDED under CHARTER-AMENDMENT-002.md: the storage guard lets through
 * exactly one localStorage key, 'fitrep.draft.v1', for save and resume on
 * this device. Every other key and sessionStorage stay blocked.
 *
 * AMENDED under CHARTER-AMENDMENT-003.md: one more localStorage key,
 * 'fitrep.settings.v1', holds the user's defaults and theme (Reporting Senior
 * name and rank, light or dark). Exactly these two keys pass; nothing else.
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
      // @genai-start
      Object.freeze({ method: 'POST', path: '/api/v1/chat/completions' }),
      Object.freeze({ method: 'GET', path: '/api/v1/models' })
      // @genai-end
    ])
  };

  // Persistence policy - CHARTER-AMENDMENT-002.md permits the in-progress
  // draft key and CHARTER-AMENDMENT-003.md the settings key. Exactly these two
  // localStorage keys, nothing else is stored.
  const DRAFT_STORAGE_KEY = 'fitrep.draft.v1';
  const SETTINGS_STORAGE_KEY = 'fitrep.settings.v1';
  const PERSISTENCE_POLICY = {
    localStorage: false,
    localStorageAllowedKeys: Object.freeze([DRAFT_STORAGE_KEY, SETTINGS_STORAGE_KEY]),
    sessionStorage: false,
    indexedDB: false,
    cookies: false,
    inMemoryOnly: false
  };

  // Returns the permitted key (a constant above) when the call targets one of
  // the two permitted keys on localStorage itself (not sessionStorage, not
  // another Storage object); otherwise null. The key is read once.
  function permittedKey(storage, key) {
    try {
      const k = String(key);
      if (storage !== window.localStorage) return null;
      return PERSISTENCE_POLICY.localStorageAllowedKeys.indexOf(k) === -1 ? null : k;
    } catch (e) {
      return null;
    }
  }

  // @genai-start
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
  // @genai-end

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
    // In a GENAI_ENABLED build only, the two loopback helper calls above pass
    // through; in the deployed build nothing does.
    if (window.fetch && !window.__POC_FETCH_BLOCKED__) {
      // @genai-start
      const originalFetch = window.fetch.bind(window);
      // @genai-end
      window.fetch = function blockedFetch(input, init) {
        // @genai-start
        const call = normalizeHelperCall(input, init);
        if (call) return originalFetch(call.fetchInput, init);
        // @genai-end
        // Log only the method and path: never arguments, headers or bodies.
        console.error('[poc-guard] fetch() call blocked. PoC mode prohibits external network I/O.', safeDescribe(input, init));
        throw new Error('Network I/O is prohibited in PoC mode. See PoC-CHARTER.md paragraph 4.');
      };
      window.__POC_FETCH_BLOCKED__ = true;
    }

    // Defensive guard - XMLHttpRequest, WebSocket, EventSource and
    // navigator.sendBeacon have no allowed path at all (the GenAI.mil client
    // uses fetch only). Constructing one throws; sendBeacon returns false.
    // Same caveat as the others: a tripwire against accidental use by this
    // app's own code, not a security boundary.
    if (!window.__POC_TRANSPORTS_BLOCKED__) {
      ['XMLHttpRequest', 'WebSocket', 'EventSource'].forEach(function (name) {
        if (typeof window[name] === 'undefined') return;
        const blocked = function () {
          console.error('[poc-guard] ' + name + ' blocked. PoC mode prohibits external network I/O.');
          throw new Error('Network I/O is prohibited in PoC mode. See PoC-CHARTER.md paragraph 4.');
        };
        try {
          Object.defineProperty(window, name, { value: blocked, writable: false, configurable: false, enumerable: false });
        } catch (e) {
          try { window[name] = blocked; } catch (e2) { console.warn('[poc-guard] Could not block ' + name + ':', e2); }
        }
      });
      try {
        const nav = window.navigator;
        if (nav && typeof nav.sendBeacon === 'function') {
          Object.defineProperty(nav, 'sendBeacon', {
            value: function blockedSendBeacon() {
              console.error('[poc-guard] navigator.sendBeacon() blocked. PoC mode prohibits external network I/O.');
              return false;
            },
            writable: false,
            configurable: false
          });
        }
      } catch (e) {
        console.warn('[poc-guard] Could not block sendBeacon:', e);
      }
      window.__POC_TRANSPORTS_BLOCKED__ = true;
    }

    // Defensive guard - block storage writes and removals except the two
    // permitted keys on localStorage (CHARTER-AMENDMENT-002.md and -003.md).
    // Allowing a third key needs a new amendment. This is a
    // tripwire, not a security boundary: it catches accidental use by this
    // app's own code, but code that captured Storage.prototype first, or any
    // other script on the page, can bypass it.
    try {
      const origSetItem = Storage.prototype.setItem;
      const origRemoveItem = Storage.prototype.removeItem;
      Storage.prototype.setItem = function pocGuardedSetItem(key, value) {
        const ok = permittedKey(this, key);
        if (ok) return origSetItem.call(this, ok, value);
        console.error('[poc-guard] Storage.setItem blocked. Key:', String(key));
        throw new Error('Persistent storage is prohibited in PoC mode. See PoC-CHARTER.md paragraph 4.');
      };
      Storage.prototype.removeItem = function pocGuardedRemoveItem(key) {
        const ok = permittedKey(this, key);
        if (ok) return origRemoveItem.call(this, ok);
        console.error('[poc-guard] Storage.removeItem blocked. Key:', String(key));
        throw new Error('Persistent storage is prohibited in PoC mode. See PoC-CHARTER.md paragraph 4.');
      };
    } catch (e) {
      console.warn('[poc-guard] Could not patch Storage:', e);
    }
  }

  console.log('[config] FITREP Evaluator PoC configuration loaded.');
  console.log('[config] Posture:', APP_CONFIG.posture);
  console.log('[config] Network policy:', NETWORK_POLICY);
  console.log('[config] Persistence policy:', PERSISTENCE_POLICY);
})();
