# CHARTER AMENDMENT 003

**To:** PROOF OF CONCEPT CHARTER FOR THE FITNESS REPORT EVALUATOR (FITREP-E), `PoC-CHARTER.md`
**Amends:** paragraph 4.c, narrowly, and CHARTER-AMENDMENT-002.md item 3.1. No other paragraph changes.
**Approved by:** the originator, under paragraph 5.a of the charter, on 2026-11-29.
**Version:** 3.1.0-poc

## 1. Why

The screen was too noisy. Actions that used to sit on the page (save and load, print and export, GunnyBot setup, the Dark button) now live in header menus and a Settings dialog, the same pattern SemperScribe uses. Settings lets a user keep two small conveniences between visits: a default Reporting Senior to pre-fill the setup card, and light or dark mode. The charter did not allow either to be remembered (the Dark button said so in its own code). This amendment permits that, and nothing else.

## 2. What is permitted

**One more `localStorage` key.** The page may read, write and remove exactly one additional `localStorage` key, `fitrep.settings.v1`, on this device and in this browser only. Together with `fitrep.draft.v1` (CHARTER-AMENDMENT-002.md) these are the only two keys the page may touch.

It holds one versioned envelope, `{"v": 1, "data": {"rsName", "rsRank", "theme"}}`:

| Field | Meaning | Limit |
| --- | --- | --- |
| `rsName` | Default Reporting Senior name, used to pre-fill the setup card when it is empty | text, 100 characters at most, no control characters |
| `rsRank` | Default Reporting Senior rank, same use | text, 100 characters at most |
| `theme` | `light` or `dark` | exactly one of those two words |

Nothing else is stored under this key: no evaluation content, no Marine data, no key or token, no usage record.

## 3. What does not change

1. **No other storage.** Every other `localStorage` key, `sessionStorage`, IndexedDB and cookies stay prohibited. The storage guard in `js/config.js` allows `setItem` and `removeItem` for exactly `fitrep.draft.v1` and `fitrep.settings.v1`, on `localStorage` only, and blocks everything else. A third key needs a new amendment.
2. **No network.** Reading and writing settings makes no network call. The fetch guard and CHARTER-AMENDMENT-001.md are unchanged.
3. **The data stays on the device.** Nothing is sent to a server, the hosting platform or a third party.
4. **The user can clear it.** Settings > Profile > "Clear my saved settings" removes the key and returns the page to light mode. The user can also clear site data in the browser. "Start over" clears the evaluation and the saved draft; it does not touch the settings.
5. **The GenAI.mil key is never saved.** It stays in memory only (CHARTER-AMENDMENT-001.md, item 3), including while the Settings > GunnyBot tab is open. It is not in `fitrep.settings.v1`, in the draft or in a downloaded file.
6. **Synthetic data only (4.a).** Unchanged. The Settings dialog says so beside the Reporting Senior fields. A default name is the user's own entry and the user is responsible for using a synthetic one.
7. **Whatever is read back is untrusted.** The stored text is size-checked, parsed, checked field by field (types, lengths, the two theme values, no unknown fields, no prototype-pollution keys), and rebuilt as a fresh object. Anything that fails is removed and the defaults are used. Values appear only as text or as a form-control value, never as HTML.
8. **Banner enforcement (4.g), no use against authorized FITREP processes (4.f), clipboard and export rules (4.e).** Unchanged.

## 4. Enforcement in the code

- `js/config.js` holds the storage guard. `tests/storageGuard.test.js` runs the real file and checks that exactly the two keys pass and every other key and `sessionStorage` throw.
- `js/settings.js` holds the only code that reads or writes the settings key. `tests/settings.test.js` checks the envelope, the round trip, rejection of bad shapes and prototype keys, and the pre-fill rule.
- Allowing another key or another kind of stored value requires a new amendment.

## 5. Effective

On merge to `main`. The version in `js/config.js` is `3.1.0-poc`.
