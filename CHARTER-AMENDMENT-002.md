# CHARTER AMENDMENT 002

**To:** PROOF OF CONCEPT CHARTER FOR THE FITNESS REPORT EVALUATOR (FITREP-E), `PoC-CHARTER.md`
**Amends:** paragraphs 4.c and 4.e, narrowly. No other paragraph changes.
**Approved by:** the originator, under paragraph 5.a of the charter, on 2026-11-29.
**Version:** 3.1.0-poc

## 1. Why

All work was memory-only, so a reload, a closed tab or a crash lost an evaluation in progress. The originator approved save and resume: the work is kept in local storage on the user's own device and can be downloaded to, and uploaded from, a file the user controls. This amendment permits that and nothing else.

## 2. What is permitted

1. **One `localStorage` key.** The page may read, write and remove exactly one `localStorage` key, `fitrep.draft.v1`. It holds the evaluation in progress, as one JSON document, on this device and in this browser only.
2. **User-initiated download and upload of the same data.** The user may click "Download my work (.json)" to save that document as a file, and "Load from file" to read one back. Nothing is downloaded or uploaded unless the user clicks. The file is read in the browser; it is never sent anywhere.

Paragraph 4.c ("no external persistence") is amended by item 1. Paragraph 4.e ("no data export") is amended by item 2, for this one file only.

## 3. What does not change

1. **No other storage.** Every other `localStorage` key, `sessionStorage`, IndexedDB and cookies stay prohibited. The storage guard in `js/config.js` blocks `setItem` and `removeItem` for every key but `fitrep.draft.v1`, and blocks `sessionStorage` entirely.
2. **No network.** The save, resume, download and upload paths make no network call. The fetch guard and CHARTER-AMENDMENT-001.md are unchanged.
3. **The data stays on the device.** Nothing is sent to a server, to the hosting platform or to any third party. The downloaded file goes where the user puts it, and handling it is the user's responsibility.
4. **The user can clear it.** "Clear saved draft" removes the key at any time, and the user can also clear site data in the browser. "Discard" on the resume banner does the same.
5. **The GenAI.mil key is never saved.** The key stays in memory only (CHARTER-AMENDMENT-001.md, item 3). It is not in the draft, in the key `fitrep.draft.v1` or in the downloaded file.
6. **Synthetic data only (4.a).** Unchanged. A saved draft is no safer for real data than a live session. The acknowledgment gate, the banner, the setup note, the footer and the terms apply to saved and downloaded work as they do to live work.
7. **Clipboard rules unchanged (4.e).** No clipboard writes beyond what the charter already allows. The existing print, copy and text-file export of the summary are as before.
8. **A file is data, not code.** A loaded file is checked for its schema and version, its types and its size (2 MB at most). A file that fails any check is rejected with a message and changes nothing. File contents are shown only as text, never as HTML.
9. **No use against authorized FITREP processes (4.f), banner enforcement (4.g).** Unchanged.

## 4. What is saved

The working state: the setup details (`evaluationMeta`, whole), the trait marks and justifications (`evaluationResults`), the directed-comment selections and their field entries, the Section I text, the current step and trait, and a schema name, version and save time.

## 5. Enforcement in the code

- `js/config.js` holds the storage guard. `tests/storageGuard.test.js` runs the real file and checks that the one key passes and every other key and `sessionStorage` throw.
- `js/persistence.js` holds the save, resume, download and upload code. `tests/persistence.test.js` checks the round trip and that bad files are rejected.
- Allowing another key, another storage area or any upload to a server requires a new amendment.

## 6. Effective

On merge to `main`. The version in `js/config.js` is `3.1.0-poc`.
