/**
 * Pre-send screen for text bound for GenAI.mil, matching SemperScribe's
 * GunnyBot (redaction.ts and security-utils.ts) and the Semper Admin Portal
 * and Semper Nexus screens. Narrow on purpose: an SSN (separated, or nine
 * bare digits) and a 10-digit EDIPI. A finding does not block. The user
 * acknowledges it and chooses: edit, or press the button again to send.
 *
 * No health-keyword check. SemperScribe dropped it because bare substrings
 * (Branch Health Clinic, medical readiness) tripped constantly.
 *
 * This is not the only control here. The synthetic-data rule in the charter
 * (4.a) stands beside it. Nothing in the app enforces that rule in code.
 */
/* global module */
(function () {
  'use strict';

  const SSN = /\b\d{3}[-\s]\d{2}[-\s]\d{4}\b/;
  const SSN_UNSEPARATED = /(?<!\d)\d{9}(?!\d)/;
  const EDIPI = /\b\d{10}\b/;

  /**
   * Screen outbound text.
   * @param {string} text The text that would be sent.
   * @returns {{blocked: boolean, warn: boolean, findings: string[], message: string}}
   *   The verdict. blocked is always false: findings ask, never block.
   */
  function scanForSensitiveData(text) {
    const raw = typeof text === 'string' ? text : '';
    const findings = [];
    if (SSN.test(raw)) findings.push('Possible SSN detected');
    if (SSN_UNSEPARATED.test(raw)) findings.push('Possible SSN (nine digits, unseparated)');
    if (EDIPI.test(raw)) findings.push('Possible EDIPI detected');
    if (findings.length === 0) return { blocked: false, warn: false, findings: findings, message: '' };
    return {
      blocked: false,
      warn: true,
      findings: findings,
      message: 'Sensitive identifier detected: ' + findings.join(', ') +
        '. Sending it transmits it out of your browser to GenAI.mil under your key. ' +
        'You are responsible for what you submit. This tool takes synthetic data only. ' +
        'This check looks only for SSN and EDIPI patterns and does not certify the text is free of ' +
        'CUI, PII, PHI or classified material. Edit the text, or press the button again to send anyway.'
    };
  }

  const api = { scanForSensitiveData: scanForSensitiveData };
  if (typeof window !== 'undefined') window.FitrepScan = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
