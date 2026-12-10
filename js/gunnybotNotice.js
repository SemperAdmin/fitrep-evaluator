/**
 * GunnyBot notice (POA&M 05). The only GunnyBot content in the deployed build.
 *
 * GunnyBot, the GenAI.mil assistant, is a planned capability. It is disabled
 * and absent from every deployed build until the app is approved for
 * official use: scripts/build.mjs leaves the GunnyBot scripts out unless the
 * build-time flag GENAI_ENABLED is 'true'. Wherever GunnyBot appears (the
 * header GunnyBot menu, Settings > GunnyBot) this notice is shown instead.
 *
 * Notice only: no inputs, buttons, links or actions. No storage, no
 * network, no innerHTML.
 *
 * Public surface: window.FitrepGunnyNotice. Under Node it is module.exports.
 */
/* global module */
(function () {
  'use strict';

  const TITLE = 'GunnyBot helper not yet available';
  const TEXT = 'GunnyBot explains your work using GenAI.mil through a small helper that runs on your own computer. ' +
    'The helper is not available for download until this app is approved for official use.';
  const MUTED = 'How it would work: the helper runs only on your computer, talks only to GenAI.mil, ' +
    'and keeps your key in memory only.';

  /**
   * Build the notice: a heading, a paragraph and a muted line. Text only.
   * @param {Document} [doc] The document to build in. Defaults to the page's.
   * @returns {HTMLElement} A div with role="note".
   */
  function build(doc) {
    const d = doc || document;
    const box = d.createElement('div');
    box.className = 'gunny-notice';
    box.setAttribute('role', 'note');
    box.setAttribute('aria-label', TITLE);
    const h = d.createElement('h3');
    h.className = 'gunny-notice__title';
    h.textContent = TITLE;
    const p = d.createElement('p');
    p.className = 'gunny-notice__text';
    p.textContent = TEXT;
    const m = d.createElement('p');
    m.className = 'gunny-notice__muted';
    m.textContent = MUTED;
    box.appendChild(h);
    box.appendChild(p);
    box.appendChild(m);
    return box;
  }

  const api = Object.freeze({ TITLE: TITLE, TEXT: TEXT, MUTED: MUTED, build: build });
  if (typeof window !== 'undefined') window.FitrepGunnyNotice = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
