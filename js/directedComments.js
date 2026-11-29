// Directed Comments: picker, field entry, ordering and text generation.
// Data lives in js/directedCommentCatalog.js (verbatim from MCO 1610.7B as
// amended). The RS picks the comments that apply; this file never decides.
let selectedDirectedComments = [];
let directedCommentsData = {};

/**
 * Convert one catalog entry into the shape the pickers and GunnyBot read.
 * @param {object} entry A DIRECTED_COMMENT_CATALOG entry.
 * @returns {object} The directedComments table entry.
 */
function buildDirectedCommentDef(entry) {
    const fields = (entry.fields || []).map(f => Object.assign({
        placeholder: f.label,
        type: f.options ? 'select' : 'text'
    }, f));
    let preview = entry.template || '';
    fields.forEach(f => { preview = preview.split('{' + f.key + '}').join('[' + f.label + ']'); });
    return {
        title: entry.title,
        preview,
        template: entry.template,
        fields,
        adverse: entry.adverse,
        order: entry.order,
        source: entry.source,
        reference: entry.reference,
        requiredWording: entry.requiredWording,
        note: entry.note || '',
        trigger: entry.trigger,
        author: entry.author,
        selectable: entry.selectable,
        leading: Boolean(entry.leading)
    };
}

// This tool is the Reporting Senior's. Entries authored by the RO stay in the
// catalog as data but never reach the picker or the Section I text.
const directedComments = {};
DIRECTED_COMMENT_CATALOG.filter(entry => entry.author !== 'RO').forEach(entry => {
    directedComments[entry.id] = buildDirectedCommentDef(entry);
});

const DIRECTED_ADVERSE_TEXT = 'Adverse: this comment renders the report adverse (MCO 1610.7B ch. 5).';

/**
 * Stable sort of comment keys into Section I order (Simultaneous report
 * first, accelerated promotion last). Ties keep catalog order.
 * @param {string[]} keys Comment keys.
 * @returns {string[]} A new array in Section I order.
 */
function sortDirectedKeys(keys) {
    const index = Object.keys(directedComments);
    return keys.filter(k => directedComments[k]).slice().sort((a, b) =>
        (directedComments[a].order - directedComments[b].order) || (index.indexOf(a) - index.indexOf(b)));
}

/**
 * Fill a comment template from the user's entries.
 * @param {string} commentKey Comment key.
 * @param {boolean} forPreview True to leave {key} markers, false for [Label].
 * @returns {string} The comment text.
 */
function fillDirectedComment(commentKey, forPreview) {
    const comment = directedComments[commentKey];
    const data = directedCommentsData[commentKey] || {};
    let text = comment.template;
    comment.fields.forEach(field => {
        const fallback = forPreview ? '{' + field.key + '}' : '[' + field.label + ']';
        text = text.split('{' + field.key + '}').join(data[field.key] || fallback);
    });
    return text;
}

/**
 * Selected comments as ordered items for Section I and exports.
 * @returns {{key: string, text: string, leading: boolean, adverse: boolean}[]} In Section I order.
 */
function getOrderedDirectedComments() {
    return sortDirectedKeys(selectedDirectedComments).map(key => ({
        key,
        text: fillDirectedComment(key, false),
        leading: directedComments[key].leading,
        adverse: directedComments[key].adverse
    })).filter(item => item.text);
}

// showDirectedCommentsScreen()
function showDirectedCommentsScreen() {
    document.querySelectorAll('.evaluation-card, .review-card, .section-i-generation-card, .summary-card').forEach(card => {
        card.classList.remove('active');
        card.style.display = 'none';
    });

    const dcCard = document.getElementById('directedCommentsCard');
    dcCard.classList.add('active');
    dcCard.style.display = 'block';

    try { document.getElementById('progressText').textContent = 'Directed Comments Selection'; } catch (_) { if (typeof logError === "function") logError(_); }

    renderDirectedCommentsGrid();
}

/**
 * Append a text element to a parent.
 * @param {Element} parent Parent node.
 * @param {string} tag Tag name.
 * @param {string} className Class name.
 * @param {string} text Text content.
 * @returns {Element} The new element.
 */
function appendDirectedText(parent, tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = text;
    parent.appendChild(el);
    return el;
}

/**
 * Short plain description of when a comment applies: the catalog trigger
 * without its order cites or quoted legacy wording.
 * @param {object} comment A directedComments entry.
 * @returns {string} The description, or '' when there is none.
 */
function describeDirectedComment(comment) {
    let t = String(comment.trigger || '');
    if (/^LEGACY/.test(t)) t = t.split(':')[0].replace(/\s*\(superseded by [^)]*\)/, ' (superseded)') + '.';
    t = t.replace(/\s*\(ch\.\d+ para [^)]*\)/g, '').replace(/\s+-\s+\d+\/\d+ para \d+/g, '');
    // Say what it is, not where it comes from: drop item references. The
    // correct "Sect A, Item Nx" prefix is applied when the comment is built.
    t = t.replace(/\s*\((?:Section A\s*)?Items?\s[^)]*\)/gi, '');
    t = t.replace(/^(?:Section A,?\s*)?Items?\s+\w+(?:\/\w+)*\s+(?:\(?(?:No|Yes)\)?\s+)?(?:marked|checked)(?:\s*\([^)]*\))?[;,.]?\s*/i, '');
    t = t.replace(/\s*\([^)]*\bItem\b[^)]*\)/gi, '');
    t = t.replace(/^Items?\s+\w+(?:\/\w+)*\s+(?:shows\s+)?/i, '');
    t = t.replace(/,?\s*or Item 7b reports/i, ', or not-recommended reports');
    t = t.replace(/\s+item\s+\d+\b/gi, '');
    t = t.replace(/\s{2,}/g, ' ').replace(/\.\.$/, '.').trim();
    if (t && !/[.)]$/.test(t)) t += '.';
    return t.charAt(0).toUpperCase() + t.slice(1);
}

/**
 * Draw the picker: one plain card per comment, in Section I order. Each card
 * says what the comment is (title and a short description). The reference,
 * source and prescribed wording stay in the catalog and are applied when the
 * comment text is built; they are not shown here.
 */
function renderDirectedCommentsGrid() {
    const grid = document.getElementById('directedCommentsGrid');
    grid.innerHTML = '';

    sortDirectedKeys(Object.keys(directedComments)).forEach(key => {
        const comment = directedComments[key];
        const isSelected = selectedDirectedComments.includes(key);
        const item = document.createElement('div');
        item.className = 'directed-comment-item' + (isSelected ? ' selected' : '')
            + (comment.selectable ? '' : ' directed-comment-item--note');
        if (comment.selectable) {
            item.onclick = () => toggleDirectedComment(key);
            item.setAttribute('role', 'button');
            item.setAttribute('tabindex', '0');
            item.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
            item.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleDirectedComment(key); }
            });
        }
        appendDirectedText(item, 'div', 'comment-title', comment.title);
        const description = describeDirectedComment(comment);
        if (description) appendDirectedText(item, 'div', 'comment-description', description);
        if (comment.adverse) appendDirectedText(item, 'div', 'directed-adverse-note', DIRECTED_ADVERSE_TEXT);
        if (!comment.selectable) {
            appendDirectedText(item, 'div', 'directed-note', comment.note || 'Not selectable.');
        }
        grid.appendChild(item);
    });

    updateSelectedCommentsSection();
}

function toggleDirectedComment(commentKey) {
    const index = selectedDirectedComments.indexOf(commentKey);
    if (index > -1) {
        selectedDirectedComments.splice(index, 1);
        delete directedCommentsData[commentKey];
    } else {
        selectedDirectedComments.push(commentKey);
        directedCommentsData[commentKey] = {};
        // Keep the selection itself in Section I order for every reader.
        const sorted = sortDirectedKeys(selectedDirectedComments);
        selectedDirectedComments.splice(0, selectedDirectedComments.length, ...sorted);
    }

    renderDirectedCommentsGrid();
}

function updateSelectedCommentsSection() {
    const section = document.getElementById('selectedCommentsSection');
    const form = document.getElementById('selectedCommentsForm');

    if (selectedDirectedComments.length === 0) {
        section.classList.remove('active');
        return;
    }

    section.classList.add('active');
    form.innerHTML = '';

    selectedDirectedComments.forEach(commentKey => {
        const comment = directedComments[commentKey];
        if (!comment) return;
        const data = directedCommentsData[commentKey] || {};
        const formDiv = document.createElement('div');
        formDiv.className = 'comment-form';
        appendDirectedText(formDiv, 'div', 'comment-form-title', comment.title);
        if (comment.adverse) appendDirectedText(formDiv, 'div', 'directed-adverse-note', DIRECTED_ADVERSE_TEXT);
        if (comment.note) appendDirectedText(formDiv, 'div', 'directed-note', comment.note);

        if (comment.fields.length > 0) {
            const row = document.createElement('div');
            row.className = 'form-row';
            comment.fields.forEach(field => {
                const cell = document.createElement('div');
                const label = appendDirectedText(cell, 'label', 'directed-field-label', field.label + ':');
                const id = `dc-${commentKey}-${field.key}`;
                label.setAttribute('for', id);
                let input;
                if (field.type === 'select') {
                    input = document.createElement('select');
                    const blank = document.createElement('option');
                    blank.value = '';
                    blank.textContent = 'Select';
                    input.appendChild(blank);
                    field.options.forEach(opt => {
                        const o = document.createElement('option');
                        o.value = opt;
                        o.textContent = opt;
                        input.appendChild(o);
                    });
                } else {
                    input = document.createElement('input');
                    input.type = 'text';
                    input.placeholder = field.placeholder;
                }
                input.id = id;
                input.className = 'placeholder-input';
                input.value = data[field.key] || '';
                input.dataset.action = 'update-directed-comment';
                input.dataset.commentKey = commentKey;
                input.dataset.fieldKey = field.key;
                cell.appendChild(input);
                row.appendChild(cell);
            });
            formDiv.appendChild(row);
        }

        const prev = appendDirectedText(formDiv, 'div', 'comment-preview-text', fillDirectedComment(commentKey, true));
        prev.id = `preview-${commentKey}`;
        form.appendChild(formDiv);
    });
}

function updateDirectedCommentData(commentKey, fieldKey, value) {
    if (!directedCommentsData[commentKey]) {
        directedCommentsData[commentKey] = {};
    }
    directedCommentsData[commentKey][fieldKey] = value;
    updateCommentPreview(commentKey);
}

function updateCommentPreview(commentKey) {
    const previewElement = document.getElementById(`preview-${commentKey}`);
    if (!previewElement || !directedComments[commentKey]) return;
    previewElement.textContent = fillDirectedComment(commentKey, true);
}

function generateDirectedCommentsText() {
    return getOrderedDirectedComments().map(item => item.text).join('\n\n').trim();
}

// finalizeDirectedComments()
function finalizeDirectedComments() {
    // Validate required fields
    const missingFields = [];
    selectedDirectedComments.forEach(commentKey => {
        const comment = directedComments[commentKey];
        const data = directedCommentsData[commentKey] || {};
        comment.fields.forEach(field => {
            if (!data[field.key]) {
                missingFields.push(`${comment.title}: ${field.label}`);
            }
        });
    });

    if (missingFields.length > 0) {
        alert('Please complete the following required fields:\n\n' + missingFields.join('\n'));
        return;
    }

    // Store directed comments in evaluation meta
    evaluationMeta.directedComments = generateDirectedCommentsText();

    const dcCard = document.getElementById('directedCommentsCard');
    dcCard.classList.remove('active');
    dcCard.style.display = 'none';

    showSectionIGeneration();
}

// skipDirectedComments()
function skipDirectedComments() {
    if (selectedDirectedComments.length > 0) {
        if (!confirm('You have selected directed comments but haven\'t completed them. Are you sure you want to skip?')) {
            return;
        }
    }

    evaluationMeta.directedComments = '';

    const dcCard = document.getElementById('directedCommentsCard');
    dcCard.classList.remove('active');
    dcCard.style.display = 'none';

    showSectionIGeneration();
}
