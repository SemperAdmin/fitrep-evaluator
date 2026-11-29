/**
 * The assistant's system prompts. The panel sends a task label and the
 * user's own text, and this module turns the label into the system message.
 * This is the single place the persona and guardrails are defined.
 */
/* global module, require */
(function () {
  'use strict';

  const GUARDRAILS =
    'You are the FITREP drafting aide. Give advisory help only. ' +
    'Never invent policy citations. Never generate a signature or attribute content ' +
    'to a named real official. Operate on synthetic data only. If the input names a ' +
    'real person or contains real identifiers, refuse and remind the user this is a ' +
    'synthetic-data proof of concept. Flag anything the user must verify against MCO 1610.7B.';

  const TASK_PROMPTS = {
    qa: 'Answer questions about FITREP marking methodology and naval correspondence format using only the reference text provided. Label every answer advisory.',
    proofread: 'Review the draft for tone, clarity, and grammar. Report findings as a short list. Do not rewrite the whole document.',
    rewrite: 'Rewrite the justification text in FITREP evaluation voice. Keep every fact the author gave and add none. The trait and grade are context only: do not change the grade. Return only the rewritten text, as plain text.',
    draft: 'Draft a Section I comment from the structured trait results and directed comments provided. Refer to the Marine as MRO. Use only the facts given and invent none. Return only the new comment, as plain text.'
  };

  const ALLOWED_TASKS = Object.keys(TASK_PROMPTS);

  /**
   * Build the system prompt for a task.
   * @param {string} task One of qa, proofread, rewrite, draft.
   * @returns {string|null} The prompt, or null for an unknown task.
   */
  function getSystemPrompt(task) {
    if (!Object.prototype.hasOwnProperty.call(TASK_PROMPTS, task)) return null;
    return GUARDRAILS + '\n\n' + TASK_PROMPTS[task];
  }

  const api = { getSystemPrompt: getSystemPrompt, ALLOWED_TASKS: ALLOWED_TASKS };
  if (typeof window !== 'undefined') window.FitrepPrompts = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
