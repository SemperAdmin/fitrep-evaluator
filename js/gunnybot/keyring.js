/**
 * Memory-only keyring. The user's GenAI.mil key lives in this closure
 * variable and nowhere else.
 *
 * No sessionStorage. No localStorage. No cookie. The storage guard in
 * config.js blocks those, and the charter forbids persistence. The key
 * clears on reload, tab close, or an explicit Forget key. It is sent only
 * to the local helper on this computer, in an Authorization header, and is
 * never written to disk, a log, or the DOM.
 */
/* global module, require */
(function () {
  'use strict';

  let memoryKey = '';

  /**
   * Hold a key in memory.
   * @param {string} k The key text. Surrounding space is trimmed.
   * @returns {void}
   */
  function setKey(k) { memoryKey = typeof k === 'string' ? k.trim() : ''; }

  /**
   * Read the held key.
   * @returns {string} The key, or an empty string.
   */
  function getKey() { return memoryKey; }

  /**
   * Say whether a key is held.
   * @returns {boolean} True when a key is held.
   */
  function hasKey() { return memoryKey.length > 0; }

  /**
   * Forget the held key.
   * @returns {void}
   */
  function clearKey() { memoryKey = ''; }

  const api = { setKey: setKey, getKey: getKey, hasKey: hasKey, clearKey: clearKey };
  if (typeof window !== 'undefined') window.FitrepKeyring = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
