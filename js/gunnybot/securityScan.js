/**
 * Outbound screen for text bound for GenAI.mil. GenAI.mil itself is
 * authorized for CUI and PII, not PHI, but this proof of concept is
 * synthetic-data only (PoC-CHARTER 4.a), so real identifiers still block.
 * This is a heuristic, not a
 * guarantee, and it is not the only control: the synthetic-ID gate in the
 * panel and the synthetic-data rule in the charter stand beside it.
 *
 * Two outcomes:
 * - blocked: a number shaped like an SSN or a 10-digit EDIPI. Never sent.
 * - warn: a health term. The user confirms once, by sending again, that the
 *   text names no person.
 *
 * Same behaviour as the Semper Admin Portal screen (pii-scan.ts). The SSN
 * pattern also accepts spaces as separators, which the earlier FITREP draft
 * screen caught and the Portal screen did not.
 */
/* global module, require */
(function () {
  'use strict';

  const SSN = /\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b/;
  const EDIPI = /\b\d{10}\b/;
  const PHI_KEYWORDS = [
    'medical', 'health', 'diagnosis', 'prognosis', 'treatment', 'clinic',
    'hospital', 'patient', 'medication', 'prescription', 'surgery'
  ];

  /**
   * Screen outbound text.
   * @param {string} text The text that would be sent.
   * @returns {{blocked: boolean, warn: boolean, findings: string[], message: string}}
   *   The verdict, with a plain-English message when it is not clean.
   */
  function scanForSensitiveData(text) {
    const raw = typeof text === 'string' ? text : '';
    const ids = [];
    if (SSN.test(raw)) ids.push('a possible SSN');
    if (EDIPI.test(raw)) ids.push('a possible 10-digit ID (EDIPI)');
    if (ids.length > 0) {
      return {
        blocked: true,
        warn: false,
        findings: ids,
        message: 'Not sent. Your text contains ' + ids.join(', ') +
          '. This tool takes synthetic data only (PoC charter 4.a). ' +
          'Remove the personal detail and try again.'
      };
    }
    const lower = raw.toLowerCase();
    const terms = PHI_KEYWORDS.filter(function (kw) { return lower.indexOf(kw) !== -1; })
      .map(function (kw) { return 'the health term "' + kw + '"'; });
    if (terms.length > 0) {
      return {
        blocked: false,
        warn: true,
        findings: terms,
        message: 'Your text contains ' + terms.join(', ') + '. Make sure it names no real person. ' +
          'This tool takes synthetic data only, and GenAI.mil is not authorized for PHI. Press the button again to send it.'
      };
    }
    return { blocked: false, warn: false, findings: [], message: '' };
  }

  const api = { scanForSensitiveData: scanForSensitiveData, PHI_KEYWORDS: PHI_KEYWORDS };
  if (typeof window !== 'undefined') window.FitrepScan = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
