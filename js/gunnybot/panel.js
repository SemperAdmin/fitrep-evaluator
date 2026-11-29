/**
 * GunnyBot. Optional GenAI.mil help, in the header and at the fields.
 *
 * In the header (js/headerMenus.js): Settings > GunnyBot holds the setup steps
 * or the key and model; the GunnyBot menu opens the consistency check and the
 * Reviewing Officer Section K helper in a dialog. At the fields (justification,
 * Section I) a compact "GunnyBot" menu lists that field's
 * tasks, and a small answer area below the field shows the answer with Insert
 * and Stop. Governed by CHARTER-AMENDMENT-001.md.
 *
 * Off loopback only the setup steps exist, and a task opens Settings with a
 * one-line reason. On loopback the key is held in memory only, every outbound
 * text is screened, the answer is shown as plain text (textContent), and it
 * goes in a field only when the user clicks Insert. One request at a time.
 *
 * No storage, no clipboard writes (charter 4.c and 4.e), no innerHTML.
 * Load order: config.js, keyring.js, localHost.js, securityScan.js,
 * prompts.js, client.js, then this file (after js/headerMenus.js).
 */
/* global module, require, selectedDirectedComments, directedCommentsData, directedComments */
(function () {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Keyring = isNode ? require('./keyring.js') : window.FitrepKeyring;
  const LocalHost = isNode ? require('./localHost.js') : window.FitrepLocalHost;
  const Scan = isNode ? require('./securityScan.js') : window.FitrepScan;
  const Prompts = isNode ? require('./prompts.js') : window.FitrepPrompts;
  const Client = isNode ? require('./client.js') : window.FitrepAssistant;

  // The one short notice, in Settings > GunnyBot and at the top of every answer.
  const NOTICE = 'Advisory. GenAI.mil: CUI and PII authorized, not PHI. Synthetic data only.';

  const NEED_KEY = 'No GenAI.mil key in this tab. Add your key here to use GunnyBot.';
  const NOT_HELPER =
    'GunnyBot works only in the helper tab. Set it up here, then start your evaluation in the helper tab.';
  const SETUP_LEAD =
    'Your evaluation lives only in the tab where you started it and cannot move to the helper tab later, ' +
    'so set up GunnyBot first and start the evaluation in the helper tab.';
  const BUSY = 'Another GunnyBot request is running. Wait for it or press Stop.';

  const TASK_LABELS = {
    proofread: 'Proofread with GunnyBot',
    reviewSectionI: 'Proofread with GunnyBot',
    rewrite: 'Rewrite with GunnyBot',
    draft: 'Draft Section I with GunnyBot',
    checkConsistency: 'Check consistency with GunnyBot',
    draftSectionK: 'RO: draft Section K comments with GunnyBot'
  };

  // Tasks whose answer can be put in a field. The rest are advisory text.
  const INSERT_TASKS = ['rewrite', 'draft'];
  // Tasks that send the whole evaluation.
  const EVALUATION_TASKS = ['draft', 'reviewSectionI', 'checkConsistency', 'draftSectionK'];

  const K_NOTE =
    'Optional, for the Reviewing Officer. This tool is built for the Reporting Senior\'s grading, so Section K is outside its ' +
    'main scope. Type your own notes below; they are sent for this one request, not stored. The comparative assessment ' +
    '(item 3) is yours alone and is never computed or suggested here. There is no field to insert into: select the ' +
    'answer and copy it yourself.';

  // The two fields that carry a GunnyBot menu: where Insert writes and the
  // tasks the menu lists.
  const PRESETS = {
    justification: { targetId: 'justificationText', tasks: ['proofread', 'rewrite'] },
    sectionI: { targetId: 'sectionITextarea', tasks: ['reviewSectionI', 'draft', 'checkConsistency'] }
  };

  // Short names for the field menus (the field already says which section).
  const MENU_LABELS = {
    proofread: 'Proofread',
    rewrite: 'Rewrite',
    reviewSectionI: 'Review',
    draft: 'Draft',
    checkConsistency: 'Check consistency'
  };

  // Shared by every menu, dialog and answer on the page: one key, one model,
  // and one request at a time.
  const shared = { model: Client.DEFAULT_MODEL, models: [Client.DEFAULT_MODEL], busy: false };
  let listeners = [];
  function notifyAll() {
    listeners = listeners.filter(function (l) { return l.node.isConnected; });
    listeners.forEach(function (l) { l.refresh(); });
  }

  /**
   * Fill a directed-comment template with the user's entries.
   * @param {object} def One entry of the directedComments table.
   * @param {object} data What the user entered for it.
   * @returns {string} The comment text, with {placeholders} left for blanks.
   */
  function renderDirectedComment(def, data) {
    const values = data || {};
    let template = def.template;
    let fields = def.fields || [];
    if (def.type === 'dynamic') {
      const option = values.selectedOption && def.options ? def.options[values.selectedOption] : null;
      if (!option) return def.preview || def.title || '';
      template = option.template;
      fields = option.fields || [];
    }
    fields.forEach(function (f) {
      template = template.replace('{' + f.key + '}', values[f.key] || '{' + f.key + '}');
    });
    return template;
  }

  /**
   * Build the text sent as the user message. Never reads the evaluator name.
   * @param {string} task proofread, rewrite or draft.
   * @param {{text?: string, trait?: object, results?: object[], directed?: string[]}} ctx
   *   What the page knows.
   * @returns {string} The user message.
   */
  function buildUserContent(task, ctx) {
    if (task === 'rewrite') {
      const t = ctx.trait || {};
      return 'Trait: ' + (t.section || '') + ' - ' + (t.trait || '') + '\n' +
        'Grade: ' + (t.grade || '') + ' (grade ' + (t.gradeNumber || '') + ' of the A to G scale)\n\n' +
        'Justification to rewrite:\n' + (ctx.text || '');
    }
    if (EVALUATION_TASKS.indexOf(task) !== -1) {
      const m = ctx.meta || {};
      const head = [];
      if (m.occasionType) head.push('Occasion: ' + m.occasionType);
      if (m.marineRank) head.push('Grade (rank) of the MRO: ' + m.marineRank);
      if (m.fromDate || m.toDate) head.push('Reporting period: ' + (m.fromDate || '?') + ' to ' + (m.toDate || '?'));
      if (m.average) head.push('FITREP average: ' + m.average);
      const lines = (ctx.results || []).map(function (r) {
        return '- ' + r.section + ' - ' + r.trait + ': grade ' + r.grade +
          ' (' + r.gradeNumber + '). Justification: ' + r.justification;
      });
      const directed = ctx.directed || [];
      const parts = [
        'Report:\n' + (head.length > 0 ? head.join('\n') : '(not given)'),
        'Attribute marks and justifications:\n' + (lines.length > 0 ? lines.join('\n') : '(none yet)')
      ];
      if (directed.length > 0) parts.push('Directed comments:\n' + directed.map(function (d) { return '- ' + d; }).join('\n'));
      if (task === 'reviewSectionI') parts.push('Section I draft to review:\n' + (ctx.text || ''));
      else if (task === 'draft' && ctx.text) parts.push('Existing Section I text to improve:\n' + ctx.text);
      if (task === 'checkConsistency') {
        parts.push('Section I text:\n' + (ctx.sectionI || '(none)'));
      }
      if (task === 'draftSectionK') parts.push('Reviewing Officer notes:\n' + (ctx.text || ''));
      return parts.join('\n\n');
    }
    return ctx.text || '';
  }

  /**
   * Build the chat messages for a task.
   * @param {string} task proofread, rewrite or draft.
   * @param {string} userContent The text from buildUserContent.
   * @returns {Array<{role: string, content: string}>} System then user.
   */
  function buildMessages(task, userContent) {
    return [
      { role: 'system', content: Prompts.getSystemPrompt(task) },
      { role: 'user', content: userContent }
    ];
  }

  // ---- Page context (browser only) ------------------------------------

  function pageDirected() {
    if (typeof selectedDirectedComments === 'undefined' || typeof directedComments === 'undefined') return [];
    return selectedDirectedComments
      .filter(function (k) { return directedComments[k]; })
      .map(function (k) { return renderDirectedComment(directedComments[k], directedCommentsData[k]); });
  }

  function pageContext(task, targetEl) {
    const ctx = { text: targetEl ? targetEl.value.trim() : '' };
    if (task === 'rewrite') {
      const pending = window.Evaluation && window.Evaluation.state.pendingEvaluation;
      if (pending && pending.trait) {
        ctx.trait = {
          section: pending.trait.sectionTitle,
          trait: pending.trait.name,
          grade: pending.grade,
          gradeNumber: pending.gradeNumber
        };
      }
    } else if (EVALUATION_TASKS.indexOf(task) !== -1) {
      const results = window.evaluationResults || {};
      ctx.results = Object.keys(results).map(function (k) { return results[k]; });
      ctx.directed = pageDirected();
      // Report facts only. The Marine name and evaluator name are never sent.
      const meta = window.evaluationMeta || {};
      let average = '';
      try { if (typeof calculateFitrepAverage === 'function') average = String(calculateFitrepAverage()); } catch (_) { average = ''; }
      ctx.meta = {
        occasionType: meta.occasionType || '',
        marineRank: meta.marineRank || '',
        fromDate: meta.fromDate || '',
        toDate: meta.toDate || '',
        average: average
      };
      if (task === 'checkConsistency') {
        // The Section I box is the live text while that card is open; after
        // the card closes, the saved text is.
        const box = document.getElementById('sectionITextarea');
        const live = box && box.offsetParent !== null ? box.value.trim() : '';
        ctx.sectionI = live || String(meta.sectionIComments || '').trim();
      }
    }
    return ctx;
  }


  // ---- DOM ------------------------------------------------------------

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { node.appendChild(c); });
    return node;
  }

  function button(text, onClick, cls) {
    const b = el('button', { type: 'button', class: cls || 'assistant-btn', text: text });
    b.addEventListener('click', onClick);
    return b;
  }

  function link(text, href, extra) {
    return el('a', Object.assign({ class: 'assistant-link', href: href, text: text }, extra || {}));
  }

  function selectNodeText(node) {
    const range = document.createRange();
    range.selectNodeContents(node);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function isLocal() {
    return LocalHost.isLoopback(window.location.hostname);
  }

  /**
   * Why GunnyBot cannot run right now, or '' when it can.
   * @returns {string} A one-line reason.
   */
  function notReadyReason() {
    if (!isLocal()) return NOT_HELPER;
    if (!Keyring.hasKey()) return NEED_KEY;
    return '';
  }

  function openGunnySettings(reason) {
    const M = window.FitrepMenus;
    if (M && typeof M.openSettings === 'function') M.openSettings('gunnybot', reason);
  }

  // Setup steps, shown off loopback. Port of ask-portal-setup.tsx from the
  // Semper Admin Portal. The charter bans clipboard writes, so the PowerShell
  // command is selected for the user to copy with Ctrl+C, not copied for them.
  function buildSetup(lead) {
    const script = LocalHost.HOST_SCRIPT_NAME;
    const pre = el('pre', { class: 'assistant-pre', 'aria-label': 'PowerShell command', text: LocalHost.HOST_LAUNCH_COMMAND });
    const advanced = el('details', {}, [
      el('summary', { text: 'Advanced: start it from PowerShell instead' }),
      el('p', { text: 'Open PowerShell from the Start menu, paste this command, and press Enter.' }),
      pre,
      button('Select command', function () { selectNodeText(pre); }),
      el('p', { text: 'Select it, then press Ctrl+C to copy. Saved the file somewhere else? Change the path at the end of the command.' })
    ]);
    const steps = el('ol', { class: 'assistant-steps' }, [
      el('li', {}, [
        el('p', { text: 'Download the helper and save it in your Downloads folder.' }),
        link('Download ' + script, LocalHost.hostDownloadHref(script), { download: script }),
        document.createTextNode(' '),
        link('Open ' + script + ' in a new tab', LocalHost.HOST_SCRIPT_PUBLIC_URL, { target: '_blank', rel: 'noopener noreferrer' }),
        el('p', { text: 'If the browser says the file is not commonly downloaded, choose Keep. If the download does not start, use Open in a new tab, press Ctrl+S, and save it as ' + script + ' in Downloads.' })
      ]),
      el('li', {}, [
        el('p', { text: 'Download the starter, save it in the same folder, and double-click it. It finds Python, Anaconda included, and starts the helper.' }),
        link('Download ' + LocalHost.HOST_LAUNCHER_NAME, LocalHost.hostDownloadHref(LocalHost.HOST_LAUNCHER_NAME), { download: LocalHost.HOST_LAUNCHER_NAME }),
        el('p', { text: 'If Windows says it protected your PC, choose More info, then Run anyway.' }),
        advanced
      ]),
      el('li', { text: 'A new tab opens at ' + LocalHost.HOST_DEFAULT_ORIGIN + '. Use the app in that tab, and keep the helper window open. Closing the window stops the helper.' })
    ]);
    return el('div', { class: 'assistant-setup' }, [
      el('p', { class: 'assistant-lead', text: lead }),
      el('p', { text: 'GenAI.mil only answers through a small helper running on your own computer. You set it up once. It needs Python 3.9 or later, and Anaconda counts. Check with your command before you run it.' }),
      steps,
      el('p', { text: 'Your work in this tab is not carried over to the ' + LocalHost.HOST_DEFAULT_ORIGIN + ' tab. If GenAI.mil says your key is locked, open the unlock link it gives and sign in with your CAC.' })
    ]);
  }

  // The key field and model picker (helper tab only). The key lives in the
  // Keyring, in memory, and is never written anywhere.
  function buildKeyControls() {
    const keyInput = el('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'GenAI.mil key', class: 'assistant-input', id: 'gunnyKeyInput' });
    const keyStatus = el('span', { class: 'assistant-status' });
    const keyLabel = el('label', { text: 'Your GenAI.mil key (held in memory only, never stored)', for: 'gunnyKeyInput' });
    const modelSel = el('select', { 'aria-label': 'Model', class: 'assistant-input' }, [
      el('option', { value: Client.DEFAULT_MODEL, text: Client.DEFAULT_MODEL })
    ]);
    const status = el('div', { class: 'assistant-status', role: 'status', 'aria-live': 'polite' });

    const setKeyBtn = button('Use key', function () {
      if (keyInput.value.trim() === '') { keyStatus.textContent = 'Enter a key first.'; return; }
      Keyring.setKey(keyInput.value);
      keyInput.value = '';
      notifyAll();
    });
    const forgetBtn = button('Forget key', function () {
      Keyring.clearKey();
      keyInput.value = '';
      notifyAll();
    });
    const loadBtn = button('Load models', function () {
      if (!Keyring.hasKey()) { status.textContent = 'Enter a key first.'; return; }
      Client.listModels(Keyring.getKey()).then(function (r) {
        if (!r.ok) { status.textContent = r.error; return; }
        const ids = r.models.indexOf(Client.DEFAULT_MODEL) === -1 ? [Client.DEFAULT_MODEL].concat(r.models) : r.models;
        shared.models = ids;
        if (ids.indexOf(shared.model) === -1) shared.model = Client.DEFAULT_MODEL;
        status.textContent = 'Loaded ' + r.models.length + ' models.';
        notifyAll();
      });
    });
    modelSel.addEventListener('change', function () { shared.model = modelSel.value; notifyAll(); });
    keyInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); setKeyBtn.click(); }
    });

    const box = el('div', { class: 'assistant-controls' }, [
      keyLabel,
      keyInput,
      el('div', { class: 'assistant-row' }, [setKeyBtn, forgetBtn, keyStatus]),
      el('label', { text: 'Model' }),
      el('div', { class: 'assistant-row' }, [modelSel, loadBtn]),
      status
    ]);

    function refresh() {
      const has = Keyring.hasKey();
      keyStatus.textContent = has ? 'Key held in memory for this tab.' : 'No key set.';
      keyLabel.hidden = has;
      keyInput.hidden = has;
      setKeyBtn.hidden = has;
      forgetBtn.hidden = !has;
      const have = Array.prototype.map.call(modelSel.options, function (o) { return o.value; });
      if (have.join(',') !== shared.models.join(',')) {
        modelSel.textContent = '';
        shared.models.forEach(function (id) { modelSel.appendChild(el('option', { value: id, text: id })); });
      }
      modelSel.value = shared.model;
    }
    listeners.push({ node: box, refresh: refresh });
    refresh();
    return box;
  }

  /**
   * The GunnyBot tab of Settings: one short notice, then the setup steps (not
   * on the helper) or the key field and model picker (on the helper).
   * @returns {HTMLElement} The pane.
   */
  function buildSettingsPane() {
    return el('div', { class: 'assistant-settings' }, [
      el('p', { class: 'assistant-notice', text: NOTICE }),
      isLocal() ? buildKeyControls() : buildSetup(SETUP_LEAD)
    ]);
  }

  /**
   * An answer area: the notice, a status line, the plain-text answer, and
   * Insert (when the task writes to a field), Select answer (when it does
   * not) and Stop. Starts hidden; run() shows it.
   * @param {{target: function(): (HTMLElement|null)}} opts Where Insert writes.
   * @returns {{root: HTMLElement, run: function(string): void, clear: function, reset: function}} The area.
   */
  function createAnswerArea(opts) {
    let controller = null;
    let lastOutput = '';
    let confirmedContent = null;
    // Bumped by reset(), so an answer that arrives for an old trait is dropped.
    let generation = 0;
    const status = el('div', { class: 'assistant-status', role: 'status', 'aria-live': 'polite' });
    const output = el('div', { class: 'assistant-output', 'aria-label': 'GunnyBot answer' });
    const insertBtn = button('Insert (replaces the field’s text)', function () {
      const t = opts.target();
      if (!t || lastOutput === '') return;
      t.value = lastOutput;
      t.dispatchEvent(new Event('input', { bubbles: true }));
      status.textContent = 'Inserted. Review and edit it before you continue.';
      insertBtn.hidden = true;
    });
    const selectBtn = button('Select answer (then Ctrl+C to copy)', function () { selectNodeText(output); });
    const stopBtn = button('Stop', function () { if (controller) controller.abort(); });
    insertBtn.hidden = true;
    selectBtn.hidden = true;
    stopBtn.hidden = true;
    const root = el('div', { class: 'assistant-answer' }, [
      el('p', { class: 'assistant-notice', text: NOTICE }),
      status,
      output,
      el('div', { class: 'assistant-row' }, [insertBtn, selectBtn, stopBtn])
    ]);
    root.hidden = true;

    function clear() {
      lastOutput = '';
      output.textContent = '';
      status.textContent = '';
      insertBtn.hidden = true;
      selectBtn.hidden = true;
      stopBtn.hidden = true;
      root.hidden = true;
    }

    // Collapse the area for a new step: abort any request still running, drop
    // its late answer, forget a pending confirm-once, and clear the display.
    function reset() {
      generation += 1;
      confirmedContent = null;
      if (controller) {
        const c = controller;
        controller = null;
        shared.busy = false;
        try { c.abort(); } catch (_) { /* already finished */ }
      }
      clear();
    }

    function run(task) {
      root.hidden = false;
      if (shared.busy) { status.textContent = BUSY; return; }
      const why = notReadyReason();
      if (why) { status.textContent = why; return; }
      insertBtn.hidden = true;
      selectBtn.hidden = true;
      output.textContent = '';
      lastOutput = '';
      const ctx = pageContext(task, opts.target());
      const needsMarks = task === 'draft' || task === 'checkConsistency';
      const hasBody = needsMarks ? ctx.results.length > 0 : ctx.text !== '';
      if (!hasBody) { status.textContent = 'Nothing to send yet. Enter some text first.'; return; }
      const content = buildUserContent(task, ctx);
      const verdict = Scan.scanForSensitiveData(content);
      if (verdict.blocked) { status.textContent = verdict.message; return; }
      if (verdict.warn && confirmedContent !== content) {
        confirmedContent = content;
        status.textContent = verdict.message;
        return;
      }
      confirmedContent = null;
      shared.busy = true;
      const mine = generation;
      controller = new AbortController();
      stopBtn.hidden = false;
      status.textContent = 'Asking GenAI.mil...';
      // One attempt. No automatic retry: a completion bills STARK credits.
      Client.chat({
        apiKey: Keyring.getKey(),
        model: shared.model,
        messages: buildMessages(task, content),
        signal: controller.signal
      }).then(function (r) {
        if (mine !== generation) return;
        if (r.ok) {
          lastOutput = r.text;
          output.textContent = r.text;
          status.textContent = 'Done. Advisory only. Check it against MCO 1610.7B.';
          const canInsert = INSERT_TASKS.indexOf(task) !== -1;
          insertBtn.hidden = !canInsert;
          selectBtn.hidden = canInsert;
        } else {
          status.textContent = r.error;
        }
      }).catch(function (err) {
        if (mine !== generation) return;
        status.textContent = err && err.name === 'AbortError' ? 'Stopped.' : 'The request failed.';
      }).then(function () {
        if (mine !== generation) return;
        shared.busy = false;
        controller = null;
        stopBtn.hidden = true;
      });
    }
    return { root: root, run: run, clear: clear, reset: reset };
  }

  // The answer area of each field menu, by preset name, for resetField().
  const fieldAnswers = {};

  /**
   * Collapse one field menu's answer for a new step: abort its request, clear
   * the answer, status and Insert, and forget a pending confirm-once.
   * @param {string} presetName justification or sectionI.
   * @returns {void}
   */
  function resetField(presetName) {
    const a = fieldAnswers[presetName];
    if (a) a.reset();
  }

  /**
   * Collapse every field menu's answer.
   * @returns {void}
   */
  function resetAll() {
    Object.keys(fieldAnswers).forEach(resetField);
  }

  /**
   * Mount a compact "GunnyBot" menu and its answer area at one host.
   * @param {HTMLElement} host The [data-assistant-panel] element.
   * @param {string} name The preset name.
   * @returns {void}
   */
  function mountOne(host, name) {
    const preset = PRESETS[name];
    const M = window.FitrepMenus;
    if (!preset || !M) return;
    const answer = createAnswerArea({ target: function () { return document.getElementById(preset.targetId); } });
    fieldAnswers[name] = answer;
    const menu = M.createMenu({
      id: 'gunny-' + name,
      label: 'GunnyBot',
      icon: 'bot',
      className: 'hm--field',
      ariaLabel: 'GunnyBot, optional help for this field',
      getItems: function () {
        return preset.tasks.map(function (task) {
          return {
            id: task,
            label: MENU_LABELS[task],
            icon: INSERT_TASKS.indexOf(task) !== -1 ? 'pen' : 'search',
            title: TASK_LABELS[task],
            run: function () {
              const why = notReadyReason();
              if (why) { openGunnySettings(why); return; }
              answer.run(task);
            }
          };
        });
      }
    });
    host.classList.add('assistant-inline');
    host.appendChild(menu.root);
    host.appendChild(answer.root);
  }

  /**
   * A dialog with an answer area and its own Run button, for the header tasks.
   * @param {{title: string, lead: string, task: string, runLabel: string, notes?: boolean, autoRun?: boolean}} cfg The dialog.
   * @returns {void}
   */
  function openTaskDialog(cfg) {
    const why = notReadyReason();
    if (why) { openGunnySettings(why); return; }
    const M = window.FitrepMenus;
    if (!M) return;
    let notesBox = null;
    const answer = createAnswerArea({ target: function () { return notesBox; } });
    M.openDialog({
      title: cfg.title,
      className: 'hm-dialog--wide',
      onClose: function () { if (notesBox) notesBox.value = ''; answer.reset(); },
      build: function (body) {
        body.appendChild(el('p', { class: 'assistant-lead', text: cfg.lead }));
        if (cfg.notes) {
          body.appendChild(el('label', { text: 'Your notes for Section K (not stored)', for: 'gunnyNotes' }));
          notesBox = el('textarea', { class: 'assistant-input assistant-notes', rows: '6', id: 'gunnyNotes', 'aria-label': 'Reviewing Officer notes (not stored)' });
          body.appendChild(notesBox);
        }
        body.appendChild(el('div', { class: 'assistant-row' }, [button(cfg.runLabel, function () { answer.run(cfg.task); })]));
        body.appendChild(answer.root);
        if (cfg.autoRun) answer.run(cfg.task);
      },
      initialFocus: cfg.notes ? '#gunnyNotes' : '.assistant-btn'
    });
  }

  /**
   * Header GunnyBot > Check consistency: run the check and show the answer.
   * @returns {void}
   */
  function openConsistencyDialog() {
    openTaskDialog({
      title: 'Check consistency',
      lead: 'Compares your marks, directed comments and Sections B, C and I for contradictions. Advisory only.',
      task: 'checkConsistency',
      runLabel: 'Check consistency',
      autoRun: true
    });
  }

  /**
   * Header GunnyBot > RO: draft Section K, with the RO's own notes.
   * @returns {void}
   */
  function openSectionKDialog() {
    openTaskDialog({ title: 'RO: draft Section K', lead: K_NOTE, task: 'draftSectionK', runLabel: 'Draft Section K', notes: true });
  }

  /**
   * Put a GunnyBot menu at each element marked data-assistant-panel.
   * @returns {void}
   */
  function mountAll() {
    document.querySelectorAll('[data-assistant-panel]').forEach(function (host) {
      if (host.childElementCount === 0) mountOne(host, host.getAttribute('data-assistant-panel'));
    });
  }

  const api = {
    renderDirectedComment: renderDirectedComment,
    buildUserContent: buildUserContent,
    buildMessages: buildMessages,
    mountAll: mountAll,
    resetField: resetField,
    resetAll: resetAll,
    createAnswerArea: createAnswerArea,
    buildSettingsPane: buildSettingsPane,
    openConsistencyDialog: openConsistencyDialog,
    openSectionKDialog: openSectionKDialog,
    notReadyReason: notReadyReason,
    PRESETS: PRESETS,
    MENU_LABELS: MENU_LABELS,
    TASK_LABELS: TASK_LABELS,
    K_NOTE: K_NOTE,
    SETUP_LEAD: SETUP_LEAD,
    NOTICE: NOTICE
  };

  if (typeof window !== 'undefined') {
    window.FitrepAssistantPanel = api;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll);
    else mountAll();
  }
  if (isNode) module.exports = api;
})();
