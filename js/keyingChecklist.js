// Keying checklist: what to key into the real form, in form order, limited to
// what this tool produces. Pure builders (testable in Node) plus a renderer.
// Order follows the form: B, C, D-H marks, I, then directed comments (which
// are entered in Section I).

const KEYING_NOT_IN_TOOL = [
    'Section A items (identifiers, occasion, reporting period, special case, commendatory/derogatory material, promotion recommendation, weapons qualification, PFT, CFT, and body composition codes). '
        + 'Per MARADMIN 066/26: Item 8d = 000, Item 8e = 000, Item 8f blank; body composition is conveyed by a directed comment.',
    'Section J (MRO acknowledgement and statement)',
    'Section K (Reviewing Officer evaluation and comments)',
    'Section L',
    'Reviewing Officer (RO) actions'
];

const KEYING_SECTION_ORDER = ['D', 'E', 'F', 'G', 'H'];

/**
 * Build the keying checklist from current state.
 * @param {object} meta evaluationMeta.
 * @param {object} results evaluationResults (keys like "D_traitKey").
 * @param {{text: string}[]} directedItems Directed comments in Section I order.
 * @returns {{rows: {key: string, label: string, lines: string[]}[], notInTool: string[]}} The checklist.
 */
function buildKeyingChecklist(meta, results, directedItems) {
    const m = meta || {};
    const rows = [];
    const text = v => String(v || '').trim();
    const textLines = v => (text(v) ? text(v).split(/\r?\n/).map(l => l.trim()).filter(Boolean) : ['(blank)']);

    rows.push({ key: 'B', label: 'Section B - Billet Description', lines: textLines(m.sectionB) });
    rows.push({ key: 'C', label: 'Section C - Billet Accomplishments', lines: textLines(m.sectionC) });

    const bySection = {};
    Object.keys(results || {}).forEach(k => {
        const letter = k.split('_')[0];
        const r = results[k] || {};
        (bySection[letter] = bySection[letter] || []).push((r.trait || k) + ': ' + (r.grade || '?'));
    });
    KEYING_SECTION_ORDER.forEach(letter => {
        if (letter === 'H' && m.sectionHApplies === false) {
            rows.push({ key: 'H', label: 'Section H - Fulfillment of Evaluation Responsibilities', lines: ['N/O'] });
        } else if (bySection[letter]) {
            const title = (results[Object.keys(results).find(k => k.split('_')[0] === letter)] || {}).section || '';
            rows.push({ key: letter, label: 'Section ' + letter + (title ? ' - ' + title : ''), lines: bySection[letter] });
        }
    });

    rows.push({ key: 'I', label: 'Section I - Comments', lines: textLines(m.sectionIComments) });
    const items = (directedItems || []).filter(d => d && text(d.text));
    rows.push({
        key: 'DC',
        label: 'Directed comments (entered in Section I, in this order)',
        lines: items.length ? items.map((d, i) => (i + 1) + '. ' + text(d.text)) : ['(none selected)']
    });
    return { rows, notInTool: KEYING_NOT_IN_TOOL.slice() };
}

/**
 * Render the checklist as plain text for the export.
 * @param {{rows: Array, notInTool: string[]}} checklist From buildKeyingChecklist.
 * @returns {string} Text block ending with a blank line.
 */
function buildKeyingChecklistText(checklist) {
    let out = 'KEYING CHECKLIST (form order)\n=============================\n';
    checklist.rows.forEach(row => {
        out += '[ ] ' + row.label + '\n';
        row.lines.forEach(l => { out += '      ' + l + '\n'; });
    });
    out += '\nNot in this tool (key from the record / other officials):\n';
    checklist.notInTool.forEach(n => { out += '  - ' + n + '\n'; });
    return out + '\n';
}

/**
 * Current checklist built from the page globals.
 * @returns {{rows: Array, notInTool: string[]}} The checklist.
 */
function currentKeyingChecklist() {
    const items = (typeof getOrderedDirectedComments === 'function')
        ? getOrderedDirectedComments()
        : [];
    return buildKeyingChecklist(evaluationMeta, evaluationResults, items);
}

/**
 * Draw the checklist into the summary page.
 */
function renderKeyingChecklist() {
    const host = document.getElementById('keyingChecklist');
    if (!host) return;
    host.textContent = '';
    const checklist = currentKeyingChecklist();
    const title = document.createElement('h3');
    title.className = 'keying-checklist-title';
    title.textContent = 'Keying checklist';
    host.appendChild(title);
    const ol = document.createElement('ol');
    ol.className = 'keying-checklist-list';
    checklist.rows.forEach(row => {
        const li = document.createElement('li');
        const head = document.createElement('strong');
        head.textContent = row.label;
        li.appendChild(head);
        row.lines.forEach(l => {
            const div = document.createElement('div');
            div.className = 'keying-checklist-line';
            div.textContent = l;
            li.appendChild(div);
        });
        ol.appendChild(li);
    });
    host.appendChild(ol);
    const note = document.createElement('p');
    note.className = 'keying-checklist-note';
    note.textContent = 'Not in this tool:';
    host.appendChild(note);
    const ul = document.createElement('ul');
    checklist.notInTool.forEach(n => {
        const li = document.createElement('li');
        li.textContent = n;
        ul.appendChild(li);
    });
    host.appendChild(ul);
}
