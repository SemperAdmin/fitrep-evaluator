/**
 * Header menus, dialogs and the Settings dialog.
 *
 * Mirrors SemperScribe's header dropdown pattern in plain JavaScript: each
 * menu is a button (aria-haspopup="menu", aria-expanded) that opens a
 * role="menu" list of role="menuitem" entries. Arrow keys move, Home and End
 * jump, a letter jumps to a matching item, Enter or Space activates, Esc
 * closes and returns focus to the button, a click outside closes, and only
 * one menu is open at a time. The list is moved to <body> while open and is
 * placed with position: fixed, so no scrolling or overflow-hidden ancestor
 * (the header's scrollable row, a dialog) clips it.
 *
 * No storage here except through js/settings.js (CHARTER-AMENDMENT-003.md).
 * No innerHTML: text goes in with textContent, icons are parsed SVG.
 *
 * Public surface: window.FitrepMenus. Load after settings.js and
 * gunnybotNotice.js, and before the gunnybot scripts. Under Node only
 * menuDefs() is exported, for tests.
 *
 * GunnyBot (POA&M 05): the deployed build has no GunnyBot code, so the
 * GunnyBot menu and Settings > GunnyBot show the notice from
 * js/gunnybotNotice.js and nothing else. The live GunnyBot entries sit
 * between @genai-start and @genai-end lines, which scripts/build.mjs cuts
 * unless the build-time flag GENAI_ENABLED is 'true'.
 */
/* global module */
(function () {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const hasDom = typeof document !== 'undefined';

  const FEEDBACK_URL = 'https://forms.osi.apps.mil/r/k5QWzJDL9P';
  // The instruction videos, listed in the Help menu's "Video instructions"
  // flyout, one group per series. Each opens on MCELE in a new tab.
  // Source: the Semper Admin video database (MarineNet URL column).
  // To add one, add a line: the id is the MCELE media id.
  const MCELE = 'https://portal.mcele.usmc.mil/content/mcele-portal/en/media/detail.html?Id=';
  const VIDEO_GROUPS = [
    {
      caption: 'Using the FitRep Evaluator',
      videos: [
        { id: '102235F2434D', label: 'What It Is and What It Is Not' },
        { id: '10220409CDD0', label: 'Setting Up an Evaluation' },
        { id: '1022130108D2', label: 'The Left-to-Right Marking Method' },
        { id: '102186285985', label: 'Marking the Attributes, Sections D to H' },
        { id: '1021608AB892', label: 'Building Section I' },
        { id: '10217A2124D9', label: 'Directed Comments' },
        { id: '10219F5D8976', label: 'Saving, Resuming, and Settings' },
        { id: '102220BCE112', label: 'The Summary, Export, and Keying Checklist' }
      ]
    },
    {
      caption: 'FITREP fundamentals',
      videos: [
        { id: '626133DA3454', label: 'Introduction to Fitness Reports' },
        { id: '626220C84D7D', label: 'Key Players in the FITREP Process' },
        { id: '62656D204DCD', label: 'Understanding the FITREP Audience' },
        { id: '62633B22C893', label: 'Marking Philosophy' },
        { id: '62643B38F14C', label: 'Scoring and Performance Anchored Rating Scales (PARS)' },
        { id: '649321C1E700', label: 'Relative Value (RV)' }
      ]
    }
  ];

  /** The flyout's items: a caption per series, then its videos as new-tab links. */
  function videoItems() {
    const out = [];
    VIDEO_GROUPS.forEach(function (g) {
      out.push({ caption: g.caption });
      g.videos.forEach(function (v) {
        out.push({ id: 'video-' + v.id, label: v.label, icon: 'play', href: MCELE + v.id, external: true });
      });
    });
    return out;
  }
  const NO_RESULTS = 'Available once your evaluation has results.';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // ---- icons ---------------------------------------------------------------

  const ICONS = {
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
    chevron: '<polyline points="6 9 12 15 18 9"/>',
    chevronRight: '<polyline points="9 6 15 12 9 18"/>',
    bot: '<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><line x1="8" y1="16" x2="8.01" y2="16"/><line x1="16" y1="16" x2="16.01" y2="16"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    resume: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    checklist: '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    terms: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.78-7.78zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>'
  };

  const parser = hasDom && typeof DOMParser !== 'undefined' ? new DOMParser() : null;

  /**
   * A small inline SVG icon, parsed from a constant (never from user text).
   * @param {string} name Key of ICONS.
   * @returns {Element} A span holding the svg.
   */
  function icon(name) {
    const span = document.createElement('span');
    span.className = 'hm-ic';
    span.setAttribute('aria-hidden', 'true');
    const body = ICONS[name];
    if (!body || !parser) return span;
    const doc = parser.parseFromString(
      '<svg xmlns="' + SVG_NS + '" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + body + '</svg>',
      'image/svg+xml'
    );
    span.appendChild(document.importNode(doc.documentElement, true));
    return span;
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function report(err) {
    if (typeof window !== 'undefined' && typeof window.logError === 'function') {
      try { window.logError(err); } catch (_) { /* never throw from the error path */ }
    }
  }

  // ---- state helpers ---------------------------------------------------------

  function results() {
    return (typeof window !== 'undefined' && window.evaluationResults) || {};
  }

  function hasResults() {
    return Object.keys(results()).length > 0;
  }

  function draftApi() {
    return (typeof window !== 'undefined' && window.FitrepDraft) || null;
  }

  function call(name, args) {
    const fn = typeof window !== 'undefined' ? window[name] : null;
    return typeof fn === 'function' ? fn.apply(null, args || []) : undefined;
  }

  function summaryVisible() {
    const c = document.getElementById('summaryCard');
    return !!(c && window.getComputedStyle(c).display !== 'none');
  }

  /**
   * The GunnyBot notice element, from js/gunnybotNotice.js.
   * @returns {Element} The notice, or a one-line fallback if the stub is missing.
   */
  function gunnyNotice() {
    const N = typeof window !== 'undefined' ? window.FitrepGunnyNotice : null;
    if (N && typeof N.build === 'function') return N.build(document);
    return el('p', 'hm-help', 'GunnyBot helper not yet available');
  }

  function toast(message, type) {
    if (typeof window.showToast === 'function') window.showToast(message, type || 'info');
  }

  // ---- the menu component -----------------------------------------------------

  let openMenu = null; // the one open menu
  const LIST_GAP = 4;
  const EDGE = 8;

  /**
   * Build an accessible dropdown menu.
   * @param {{id: string, label: string, caption?: string, icon?: string,
   *   getItems: function(): Array<object>, disabledReason?: function(): string,
   *   className?: string, ariaLabel?: string, hideLabelOnSmall?: boolean}} opts Options.
   *   An item is {label, icon, ellipsis, destructive, href, external, disabled,
   *   title, run}; {sep: true} is a separator; {caption: 'text'} a small heading.
   *   An item with `items` (an array of items) opens them in a flyout beside it:
   *   Right, Enter or a click opens it, Left or Esc goes back. One level only.
   *   With `notice` (a function returning an element) in place of getItems,
   *   the popup is a non-modal dialog that shows that element only: no
   *   menu items, nothing to activate. Esc, Tab or a click outside closes it.
   * @returns {{root: Element, trigger: Element, open: function, close: function,
   *   isOpen: function(): boolean, refresh: function, reposition: function}} The menu.
   */
  function createMenu(opts) {
    const root = el('div', 'hm' + (opts.className ? ' ' + opts.className : ''));
    const trigger = el('button', 'hm-trigger');
    trigger.type = 'button';
    trigger.id = 'menuBtn-' + opts.id;
    const isNotice = typeof opts.notice === 'function';
    // A notice opens a non-modal dialog, not a menu.
    trigger.setAttribute('aria-haspopup', 'menu');
    if (isNotice) trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'menu-' + opts.id);
    trigger.setAttribute('aria-label', opts.ariaLabel || opts.label);
    if (opts.icon) trigger.appendChild(icon(opts.icon));
    trigger.appendChild(el('span', 'hm-label' + (opts.hideLabelOnSmall ? ' hm-label--hide-sm' : ''), opts.label));
    const chev = icon('chevron');
    chev.classList.add('hm-chevron');
    trigger.appendChild(chev);
    root.appendChild(trigger);

    const list = el('div', 'hm-list' + (isNotice ? ' hm-list--notice' : ''));
    list.id = 'menu-' + opts.id;
    list.setAttribute('role', isNotice ? 'dialog' : 'menu');
    list.setAttribute('aria-labelledby', trigger.id);
    if (isNotice) list.tabIndex = -1;
    list.hidden = true;

    let typed = '';
    let typedTimer = null;
    const self = { root: root, trigger: trigger, open: open, close: close, isOpen: isOpen, refresh: refresh, reposition: reposition,
      contains: contains, inLists: inLists };

    function isOpen() { return !list.hidden; }

    function reason() {
      return typeof opts.disabledReason === 'function' ? opts.disabledReason() : '';
    }

    function refresh() {
      const why = reason();
      trigger.setAttribute('aria-disabled', why ? 'true' : 'false');
      trigger.classList.toggle('is-disabled', !!why);
      if (why) trigger.title = why; else trigger.removeAttribute('title');
    }

    let sub = null; // the open flyout: {parent, list}

    function entries(box) {
      return Array.prototype.slice.call((box || list).querySelectorAll('[role="menuitem"]'));
    }

    function focusItem(i, box) {
      const all = entries(box);
      if (!all.length) return;
      const n = (i + all.length) % all.length;
      all[n].focus();
    }

    // True for the trigger, the list and an open flyout.
    function contains(t) {
      return root.contains(t) || inLists(t);
    }

    function inLists(t) {
      return list.contains(t) || !!(sub && sub.list.contains(t));
    }

    /**
     * Add one entry to a list. An item with `items` opens a flyout of those
     * items beside it instead of running anything itself.
     */
    function buildItem(it, box) {
      if (!it || it.hidden) return;
      if (it.sep) { const s = el('div', 'hm-sep'); s.setAttribute('role', 'separator'); box.appendChild(s); return; }
      if (it.caption) { const c = el('div', 'hm-caption', it.caption); c.setAttribute('role', 'presentation'); box.appendChild(c); return; }
      const hasSub = box === list && Array.isArray(it.items);
      const isLink = !hasSub && !!it.href;
      const node = el(isLink ? 'a' : 'button', 'hm-item' + (it.destructive ? ' hm-item--destructive' : ''));
      node.setAttribute('role', 'menuitem');
      node.tabIndex = -1;
      if (isLink) {
        node.href = it.href;
        if (it.external) { node.target = '_blank'; node.rel = 'noopener noreferrer'; }
      } else {
        node.type = 'button';
      }
      if (it.icon) node.appendChild(icon(it.icon));
      node.appendChild(el('span', 'hm-item-label', it.label + (it.ellipsis ? '…' : '')));
      if (isLink && it.external) node.appendChild(el('span', 'hm-sr', ' (opens in a new tab)'));
      if (hasSub) {
        node.setAttribute('aria-haspopup', 'menu');
        node.setAttribute('aria-expanded', 'false');
        const chev = icon('chevronRight');
        chev.classList.add('hm-sub-chevron');
        node.appendChild(chev);
        node.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowRight' && !it.disabled) { e.preventDefault(); e.stopPropagation(); openSub(node, it, 'first'); }
        });
      }
      if (it.title) node.title = it.title;
      if (it.disabled) {
        node.setAttribute('aria-disabled', 'true');
        node.classList.add('is-disabled');
      }
      if (box === list) {
        // With a mouse the flyout follows the pointer.
        node.addEventListener('pointerenter', function (e) {
          if (e.pointerType !== 'mouse') return;
          if (hasSub && !it.disabled) { if (!sub || sub.parent !== node) openSub(node, it, false); }
          else closeSub(false);
        });
      }
      node.addEventListener('click', function (e) {
        if (it.disabled) { e.preventDefault(); return; }
        if (hasSub) { openSub(node, it, 'first'); return; }
        if (isLink) {
          // Let the browser follow the link before the list leaves the page.
          setTimeout(function () { close(false); }, 0);
          return;
        }
        close(true);
        if (typeof it.run === 'function') {
          try { it.run(); } catch (err) { report(err); }
        }
      });
      box.appendChild(node);
    }

    function fill() {
      list.textContent = '';
      if (isNotice) {
        try { list.appendChild(opts.notice()); } catch (e) { report(e); }
        return;
      }
      let items = [];
      try { items = opts.getItems() || []; } catch (e) { report(e); }
      items.forEach(function (it) { buildItem(it, list); });
    }

    // Beside its item; on the other side when there is no room; below it on a narrow screen.
    function placeSub() {
      if (!sub) return;
      const box = sub.list;
      const r = sub.parent.getBoundingClientRect();
      box.style.maxHeight = '';
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      let left = r.right + 2;
      let top = r.top - 4;
      if (left + w > vw - EDGE) left = r.left - w - 2;
      if (left < EDGE) {
        left = Math.max(EDGE, Math.min(r.left, vw - w - EDGE));
        top = r.bottom + 2;
        if (top + h > vh - EDGE) box.style.maxHeight = Math.max(120, vh - top - EDGE) + 'px';
      } else if (h > vh - 2 * EDGE) {
        // Taller than the screen: fill it and scroll inside.
        top = EDGE;
        box.style.maxHeight = (vh - 2 * EDGE) + 'px';
      } else {
        top = Math.max(EDGE, Math.min(top, vh - h - EDGE));
      }
      box.style.left = left + 'px';
      box.style.top = top + 'px';
    }

    function openSub(parent, it, focus) {
      if (!sub || sub.parent !== parent) {
        closeSub(false);
        const box = el('div', 'hm-list hm-sub');
        box.id = list.id + '-' + (it.id || 'sub');
        box.setAttribute('role', 'menu');
        box.setAttribute('aria-label', it.label);
        it.items.forEach(function (child) { buildItem(child, box); });
        box.addEventListener('keydown', function (e) { onListKey(e, box); });
        document.body.appendChild(box);
        parent.setAttribute('aria-controls', box.id);
        parent.setAttribute('aria-expanded', 'true');
        sub = { parent: parent, list: box };
        placeSub();
      }
      if (focus === 'first') focusItem(0, sub.list);
    }

    function closeSub(returnFocus) {
      if (!sub) return;
      const s = sub;
      sub = null;
      if (s.list.parentNode) s.list.parentNode.removeChild(s.list);
      s.parent.setAttribute('aria-expanded', 'false');
      if (returnFocus) { try { s.parent.focus(); } catch (_) { /* best effort */ } }
    }

    function place() {
      const r = trigger.getBoundingClientRect();
      list.style.maxHeight = '';
      const w = list.offsetWidth;
      const h = list.offsetHeight;
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      let left = r.left;
      if (left + w > vw - EDGE) left = r.right - w;
      left = Math.max(EDGE, Math.min(left, vw - w - EDGE));
      let top = r.bottom + LIST_GAP;
      if (top + h > vh - EDGE && r.top - LIST_GAP - h >= EDGE) top = r.top - LIST_GAP - h;
      else if (top + h > vh - EDGE) list.style.maxHeight = Math.max(120, vh - top - EDGE) + 'px';
      list.style.left = left + 'px';
      list.style.top = top + 'px';
    }

    // On scroll the list follows its button; it closes when the button leaves the screen.
    function reposition() {
      if (list.hidden) return;
      const r = trigger.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) { close(false); return; }
      place();
      placeSub();
    }

    function open(focus) {
      if (reason()) return;
      if (openMenu && openMenu !== self) openMenu.close(false);
      fill();
      list.hidden = false;
      document.body.appendChild(list);
      place();
      trigger.setAttribute('aria-expanded', 'true');
      openMenu = self;
      if (isNotice) { if (focus !== false) list.focus(); return; }
      if (focus === 'last') focusItem(-1); else if (focus !== false) focusItem(0);
    }

    function close(returnFocus) {
      if (list.hidden) return;
      closeSub(false);
      list.hidden = true;
      if (list.parentNode) list.parentNode.removeChild(list);
      trigger.setAttribute('aria-expanded', 'false');
      if (openMenu === self) openMenu = null;
      if (returnFocus) { try { trigger.focus(); } catch (_) { /* best effort */ } }
    }

    trigger.addEventListener('click', function () {
      if (isOpen()) close(true); else open('first');
    });
    trigger.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); open('first'); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); open('last'); }
    });

    // Keys for the list and for a flyout. In a flyout, Esc and Left go back to its item.
    function onListKey(e, box) {
      const inSub = box !== list;
      const all = entries(box);
      const i = all.indexOf(document.activeElement);
      if (!inSub && sub && e.key !== 'Tab' && e.key !== 'Escape') closeSub(false);
      switch (e.key) {
        case 'ArrowDown': e.preventDefault(); focusItem(i + 1, box); break;
        case 'ArrowUp': e.preventDefault(); focusItem(i - 1, box); break;
        case 'Home': e.preventDefault(); focusItem(0, box); break;
        case 'End': e.preventDefault(); focusItem(-1, box); break;
        case 'ArrowLeft':
          if (inSub) { e.preventDefault(); closeSub(true); }
          break;
        case 'Escape':
          e.preventDefault();
          e.stopPropagation();
          if (inSub) closeSub(true); else close(true);
          break;
        case 'Tab': close(true); break;
        case ' ':
          if (i >= 0) { e.preventDefault(); all[i].click(); }
          break;
        default:
          if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            typed += e.key.toLowerCase();
            clearTimeout(typedTimer);
            typedTimer = setTimeout(function () { typed = ''; }, 600);
            const start = typed.length === 1 ? i + 1 : i;
            for (let k = 0; k < all.length; k++) {
              const cand = all[(start + k) % all.length];
              if (cand.textContent.trim().toLowerCase().indexOf(typed) === 0) { cand.focus(); break; }
            }
          }
      }
    }
    list.addEventListener('keydown', function (e) { onListKey(e, list); });

    refresh();
    return self;
  }

  if (hasDom) {
    document.addEventListener('pointerdown', function (e) {
      if (!openMenu) return;
      if (e.target instanceof Node && openMenu.contains(e.target)) return;
      openMenu.close(false);
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && openMenu) { e.preventDefault(); openMenu.close(true); }
    });
    window.addEventListener('resize', function () { if (openMenu) openMenu.close(false); });
    window.addEventListener('scroll', function (e) {
      if (!openMenu) return;
      if (e.target instanceof Node && openMenu.inLists(e.target)) return;
      openMenu.reposition();
    }, true);
  }

  // ---- dialogs -----------------------------------------------------------------

  let current = null; // {overlay, close}
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  /**
   * Open an accessible modal dialog: role="dialog", focus trapped, Esc and
   * the backdrop close it, focus returns to what opened it.
   * @param {{title: string, className?: string, build: function(Element, object): void,
   *   onClose?: function, initialFocus?: string}} opts Options. build(body, api)
   *   fills the body; api has close() and titleEl.
   * @returns {{close: function, dialog: Element, body: Element}} The dialog.
   */
  function openDialog(opts) {
    const prevFocus = current ? current.prevFocus : document.activeElement;
    if (current) current.close(false);
    const overlay = el('div', 'hm-overlay');
    const dialog = el('div', 'hm-dialog' + (opts.className ? ' ' + opts.className : ''));
    const titleId = 'hmDialogTitle' + Date.now();
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', titleId);
    const head = el('div', 'hm-dialog-head');
    const title = el('h2', 'hm-dialog-title', opts.title);
    title.id = titleId;
    const x = el('button', 'hm-dialog-close');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.textContent = '×';
    head.appendChild(title);
    head.appendChild(x);
    const body = el('div', 'hm-dialog-body');
    dialog.appendChild(head);
    dialog.appendChild(body);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    document.body.classList.add('hm-dialog-open');

    let closed = false;
    function close(restore) {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey, true);
      if (typeof opts.onClose === 'function') { try { opts.onClose(); } catch (e) { report(e); } }
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      document.body.classList.remove('hm-dialog-open');
      if (current && current.overlay === overlay) current = null;
      if (restore !== false && prevFocus && document.contains(prevFocus) && typeof prevFocus.focus === 'function') {
        try { prevFocus.focus(); } catch (_) { /* best effort */ }
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        if (openMenu) return;
        e.preventDefault();
        e.stopPropagation();
        close(true);
        return;
      }
      if (e.key !== 'Tab') return;
      const f = Array.prototype.filter.call(dialog.querySelectorAll(FOCUSABLE), function (n) { return n.offsetParent !== null; });
      if (!f.length) { e.preventDefault(); return; }
      const first = f[0];
      const last = f[f.length - 1];
      if (!dialog.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', onKey, true);
    x.addEventListener('click', function () { close(true); });
    overlay.addEventListener('pointerdown', function (e) { if (e.target === overlay) close(true); });

    const api = { close: close, dialog: dialog, body: body, titleEl: title };
    opts.build(body, api);
    current = { overlay: overlay, close: close, prevFocus: prevFocus };
    const target = (opts.initialFocus && dialog.querySelector(opts.initialFocus)) || dialog.querySelector(FOCUSABLE);
    if (target) target.focus();
    return api;
  }

  // ---- Settings dialog ---------------------------------------------------------

  const TABS = [
    { id: 'profile', label: 'Profile' },
    { id: 'appearance', label: 'Appearance' },
    { id: 'gunnybot', label: 'GunnyBot' }
  ];

  function rankOptions() {
    const src = document.getElementById('evaluatorRankSelect') || document.getElementById('marineRankSelect');
    const out = [];
    if (src) {
      Array.prototype.forEach.call(src.options, function (o) { if (o.value) out.push(o.value); });
    }
    return out;
  }

  function notifySettingsChanged() {
    try { document.dispatchEvent(new CustomEvent('fitrep:settings-changed')); } catch (e) { report(e); }
  }

  function field(labelText, control, id) {
    const wrap = el('div', 'hm-field');
    const label = el('label', 'hm-field-label', labelText);
    label.htmlFor = id;
    control.id = id;
    wrap.appendChild(label);
    wrap.appendChild(control);
    return wrap;
  }

  function buildProfilePane() {
    const S = window.FitrepSettings;
    const pane = el('div', 'hm-pane');
    pane.appendChild(el('p', 'hm-help', 'Your default Reporting Senior fills the setup card when it is empty. ' +
      'Saved on this device only. Synthetic data only.'));
    const cur = S.get();
    const name = el('input', 'hm-input');
    name.type = 'text';
    name.maxLength = S.MAX_LEN;
    name.autocomplete = 'off';
    name.spellcheck = false;
    name.value = cur.rsName;
    const rank = el('select', 'hm-input');
    rank.appendChild(new Option('No default rank', ''));
    rankOptions().forEach(function (r) { rank.appendChild(new Option(r, r)); });
    rank.value = cur.rsRank;
    const status = el('p', 'hm-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    function persist() {
      const r = S.save({ rsName: name.value.trim(), rsRank: rank.value });
      status.textContent = r.ok ? 'Saved on this device.' : 'Could not save: ' + r.error + '.';
      if (r.ok) notifySettingsChanged();
    }
    name.addEventListener('input', persist);
    rank.addEventListener('change', persist);
    pane.appendChild(field('Default Reporting Senior name', name, 'hmRsName'));
    pane.appendChild(field('Default Reporting Senior rank', rank, 'hmRsRank'));
    pane.appendChild(status);
    const clear = el('button', 'hm-btn hm-btn--danger', 'Clear my saved settings');
    clear.type = 'button';
    clear.addEventListener('click', function () {
      if (!window.confirm('Clear your saved settings (default Reporting Senior and dark mode) from this device?')) return;
      S.clear();
      S.applyTheme('light');
      name.value = '';
      rank.value = '';
      const dark = document.getElementById('hmDark');
      if (dark) dark.checked = false;
      status.textContent = 'Saved settings cleared from this device.';
      notifySettingsChanged();
    });
    pane.appendChild(clear);
    return pane;
  }

  function buildAppearancePane() {
    const S = window.FitrepSettings;
    const pane = el('div', 'hm-pane');
    const row = el('label', 'hm-switch');
    const cb = el('input');
    cb.type = 'checkbox';
    cb.id = 'hmDark';
    cb.setAttribute('role', 'switch');
    cb.checked = document.body.classList.contains('dark');
    row.appendChild(cb);
    row.appendChild(el('span', 'hm-switch-text', 'Dark mode'));
    const status = el('p', 'hm-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    cb.addEventListener('change', function () {
      const t = cb.checked ? 'dark' : 'light';
      S.applyTheme(t);
      const r = S.save({ theme: t });
      status.textContent = r.ok ? 'Remembered on this device.' : 'Applied for this visit. Could not save it.';
    });
    pane.appendChild(row);
    pane.appendChild(status);
    return pane;
  }

  function buildGunnyPane(reason) {
    const pane = el('div', 'hm-pane');
    // @genai-start
    const P = window.FitrepAssistantPanel;
    if (P && typeof P.buildSettingsPane === 'function') {
      if (reason) {
        const r = el('p', 'hm-reason', reason);
        r.setAttribute('role', 'status');
        pane.appendChild(r);
      }
      pane.appendChild(P.buildSettingsPane());
      return pane;
    }
    // @genai-end
    pane.appendChild(gunnyNotice());
    return pane;
  }

  /**
   * Open Settings on a tab.
   * @param {string} [tab] 'profile', 'appearance' or 'gunnybot'.
   * @param {string} [reason] A one-line reason, shown at the top of the GunnyBot tab.
   * @returns {void}
   */
  function openSettings(tab, reason) {
    const want = TABS.some(function (t) { return t.id === tab; }) ? tab : 'profile';
    openDialog({
      title: 'Settings',
      className: 'hm-dialog--settings',
      build: function (body) {
        const list = el('div', 'hm-tabs');
        list.setAttribute('role', 'tablist');
        list.setAttribute('aria-label', 'Settings sections');
        const panes = {};
        const tabs = {};
        function select(id, focus) {
          TABS.forEach(function (t) {
            const on = t.id === id;
            tabs[t.id].setAttribute('aria-selected', on ? 'true' : 'false');
            tabs[t.id].tabIndex = on ? 0 : -1;
            panes[t.id].hidden = !on;
          });
          if (focus) tabs[id].focus();
        }
        TABS.forEach(function (t, i) {
          const b = el('button', 'hm-tab', t.label);
          b.type = 'button';
          b.id = 'hmTab-' + t.id;
          b.setAttribute('role', 'tab');
          b.setAttribute('aria-controls', 'hmPane-' + t.id);
          b.addEventListener('click', function () { select(t.id, false); });
          b.addEventListener('keydown', function (e) {
            let n = -1;
            if (e.key === 'ArrowRight') n = (i + 1) % TABS.length;
            else if (e.key === 'ArrowLeft') n = (i - 1 + TABS.length) % TABS.length;
            else if (e.key === 'Home') n = 0;
            else if (e.key === 'End') n = TABS.length - 1;
            if (n >= 0) { e.preventDefault(); select(TABS[n].id, true); }
          });
          tabs[t.id] = b;
          list.appendChild(b);
        });
        body.appendChild(list);
        const builders = { profile: buildProfilePane, appearance: buildAppearancePane, gunnybot: function () { return buildGunnyPane(reason); } };
        TABS.forEach(function (t) {
          const p = el('div', 'hm-tabpanel');
          p.id = 'hmPane-' + t.id;
          p.setAttribute('role', 'tabpanel');
          p.setAttribute('aria-labelledby', 'hmTab-' + t.id);
          p.appendChild(builders[t.id]());
          panes[t.id] = p;
          body.appendChild(p);
        });
        select(want, false);
      },
      initialFocus: '.hm-tab[aria-selected="true"]'
    });
  }

  // ---- header menus ---------------------------------------------------------------

  function openKeyingChecklist() {
    if (typeof window.renderKeyingChecklist === 'function') {
      try { window.renderKeyingChecklist(); } catch (e) { report(e); }
    }
    const host = document.getElementById('keyingChecklist');
    if (summaryVisible() && host) {
      host.setAttribute('tabindex', '-1');
      host.scrollIntoView({ behavior: 'smooth', block: 'start' });
      host.focus({ preventScroll: true });
      return;
    }
    if (!host || !host.firstChild) { toast('The keying checklist could not be built yet.', 'warning'); return; }
    openDialog({
      title: 'Keying checklist',
      className: 'hm-dialog--wide',
      build: function (body) {
        const copy = host.cloneNode(true);
        copy.removeAttribute('id');
        copy.removeAttribute('tabindex');
        body.appendChild(copy);
      }
    });
  }

  /**
   * The header GunnyBot menu. Notice only, unless this is a GENAI_ENABLED
   * build and the GunnyBot panel is loaded.
   * @returns {object} The menu definition.
   */
  function gunnyMenuDef() {
    const def = { id: 'gunnybot', label: 'GunnyBot', icon: 'bot', ariaLabel: 'GunnyBot (not yet available)', notice: gunnyNotice };
    // @genai-start
    const P = typeof window !== 'undefined' ? window.FitrepAssistantPanel : null;
    if (P) {
      delete def.notice;
      def.ariaLabel = 'GunnyBot';
      def.getItems = function () {
        const ok = hasResults();
        return [
          { caption: 'Optional, GenAI.mil' },
          { id: 'setup', label: 'Set up GunnyBot', ellipsis: true, icon: 'key', run: function () { openSettings('gunnybot'); } },
          { id: 'consistency', label: 'Check consistency', icon: 'search', disabled: !ok, title: ok ? '' : NO_RESULTS,
            run: function () { P.openConsistencyDialog(); } },
          { id: 'sectionK', label: 'RO: draft Section K', ellipsis: true, icon: 'user',
            run: function () { P.openSectionKDialog(); } }
        ];
      };
    }
    // @genai-end
    return def;
  }

  /**
   * Describe the four header menus. Pure data plus closures, so tests can
   * read the structure without a browser.
   * @returns {Array<object>} The menu definitions, in header order.
   */
  function menuDefs() {
    return [
      {
        id: 'file', label: 'File', icon: 'file',
        getItems: function () {
          const d = draftApi();
          const pending = !!(d && d.hasPending());
          return [
            { caption: 'Working evaluation' },
            { id: 'resume', label: 'Resume saved evaluation', icon: 'resume', hidden: !pending, run: function () { d.resume(); } },
            { id: 'load', label: 'Load from file', ellipsis: true, icon: 'upload', run: function () { if (d) d.pickFile(); } },
            { id: 'download', label: 'Download my work (.json)', icon: 'download', run: function () { if (d) d.download(); } },
            { sep: true },
            { id: 'startover', label: 'Start over', icon: 'trash', destructive: true,
              title: 'Clears the evaluation and the saved draft on this device',
              run: function () { call('resetEvaluation'); } }
          ];
        }
      },
      gunnyMenuDef(),
      {
        id: 'export', label: 'Export', icon: 'download',
        disabledReason: function () { return hasResults() ? '' : NO_RESULTS; },
        getItems: function () {
          return [
            { id: 'print', label: 'Print', icon: 'printer', run: function () { window.print(); } },
            { id: 'copy', label: 'Copy', icon: 'copy', run: function () { call('exportToClipboard'); } },
            { id: 'txt', label: 'Download text (.txt)', icon: 'download', run: function () { call('downloadExportFile'); } },
            { id: 'checklist', label: 'Keying checklist', icon: 'checklist', run: openKeyingChecklist }
          ];
        }
      },
      {
        id: 'help', label: 'Help', icon: 'help',
        getItems: function () {
          const legal = function (doc) { return function () { call('openLegalDocumentModal', [doc]); }; };
          return [
            { id: 'how', label: 'How it works', icon: 'help', run: function () { call('openHelpModal'); } },
            { id: 'videos', label: 'Video instructions', icon: 'play', items: videoItems() },
            { id: 'feedback', label: 'Feedback', ellipsis: true, icon: 'message', href: FEEDBACK_URL, external: true },
            { sep: true },
            { id: 'privacy', label: 'Privacy', icon: 'shield', run: legal('privacy') },
            { id: 'terms', label: 'Terms', icon: 'terms', run: legal('terms') },
            { id: 'disclaimer', label: 'Disclaimer', icon: 'alert', run: legal('disclaimer') }
          ];
        }
      }
    ];
  }

  const menus = [];

  /**
   * Build the header menus and the Settings button inside #headerMenus.
   * @returns {void}
   */
  function mountHeader() {
    const host = document.getElementById('headerMenus');
    if (!host || host.childElementCount > 0) return;
    menuDefs().forEach(function (def) {
      const m = createMenu(Object.assign({ hideLabelOnSmall: true, className: 'hm--header' }, def));
      menus.push(m);
      host.appendChild(m.root);
    });
    const gear = el('button', 'hm-trigger hm-gear');
    gear.type = 'button';
    gear.id = 'settingsButton';
    gear.setAttribute('aria-haspopup', 'dialog');
    gear.setAttribute('aria-label', 'Settings');
    gear.title = 'Settings';
    gear.appendChild(icon('gear'));
    gear.addEventListener('click', function () { openSettings('profile'); });
    host.appendChild(gear);
    // Export enables itself as soon as marks exist.
    function refreshAll() { menus.forEach(function (m) { m.refresh(); }); }
    // After the page's own handler has run, so a mark just saved counts.
    function refreshSoon() { setTimeout(refreshAll, 0); }
    document.addEventListener('click', refreshSoon, true);
    document.addEventListener('keyup', refreshSoon, true);
    document.addEventListener('fitrep:state', refreshAll);
    refreshAll();
  }

  const api = {
    createMenu: createMenu,
    openDialog: openDialog,
    openSettings: openSettings,
    menuDefs: menuDefs,
    icon: icon,
    hasResults: hasResults,
    mountHeader: mountHeader
  };

  if (hasDom && typeof window !== 'undefined') {
    window.FitrepMenus = api;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountHeader);
    else mountHeader();
  }
  if (isNode) module.exports = api;
})();
