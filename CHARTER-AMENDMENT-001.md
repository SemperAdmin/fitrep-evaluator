# CHARTER AMENDMENT 001

**To:** PROOF OF CONCEPT CHARTER FOR THE FITNESS REPORT EVALUATOR (FITREP-E), `PoC-CHARTER.md`
**Amends:** paragraphs 4.b and 4.c, narrowly. No other paragraph changes.
**Approved by:** the originator, under paragraph 5.a of the charter.
**Version:** 3.1.0-poc

## 1. Why

The PoC's optional assistant, GunnyBot (proofread, rewrite a justification, draft Section I) needs GenAI.mil. A browser cannot call `api.genai.mil` itself: the gateway refuses every browser client. The only workable route is a small helper on the user's own computer that serves the page and forwards one same-origin call. That call is a network call, which paragraph 4.c forbids. This amendment permits that call and nothing else.

## 2. What is permitted

Paragraph 4.c is amended by adding one exception. The page may make exactly these two same-origin requests, and only when the page is served from loopback (`localhost`, `127.0.0.1` or `::1`):

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/v1/chat/completions` | one assistant answer |
| `GET` | `/api/v1/models` | list the models the key may use |

The loopback helper (`host-python/fitrep_host.py`) forwards those two paths to `https://api.genai.mil`. It listens on `127.0.0.1` only, sends no CORS headers, and refuses any other path, method or origin.

Paragraph 4.b was amended to the extent that the helper's download was served from the cloud.gov copy. **That download is suspended** (CHARTER-AMENDMENT-005.md, 2026-12-08). The helper runs on the user's computer, not on a public endpoint.

## 3. What does not change

1. **Synthetic data only (4.a).** Unchanged. The app enforces no identifier format, so it behaves as it would in production. The synthetic-data rule rests on the disclaimers: the acknowledgment gate, the banner, the setup note, the footer and the GunnyBot notice. The assistant never sends the Marine name or the evaluator name.
2. **PII screen is mandatory.** Every outbound text passes the screen first, the same screen SemperScribe's GunnyBot uses. A number shaped like an SSN or a 10-digit EDIPI stops the send until the user confirms it. GenAI.mil is authorized for CUI and PII, not PHI. The synthetic-data rule (4.a) still applies; it is a rule for users, not something the app enforces in code.
3. **The key lives in memory only.** The user's GenAI.mil key is held in a script variable, sent only to the helper in an `Authorization` header, and forgotten on reload, on tab close or on Forget key. Nothing is written to `localStorage`, `sessionStorage`, IndexedDB or cookies. The storage guard in `js/config.js` is unchanged.
4. **Nothing on the cloud.gov copy talks to any network.** From any non-loopback page, including `https://fitrep-evaluator.app.cloud.gov` and GitHub Pages, the fetch guard in `js/config.js` blocks every call exactly as before. Those pages show setup steps only.
5. **Everything else stays blocked.** Any other path, any other method, any other origin, a query string or a fragment on an allowed path: blocked. `XMLHttpRequest`, WebSocket and every other egress remain prohibited.
6. **No clipboard writes, no export (4.e).** Unchanged. The assistant's answer appears as plain text and goes into a field only when the user clicks Insert. The setup page selects the PowerShell command for the user to copy; it does not write to the clipboard.
7. **No use against authorized FITREP processes (4.f), banner enforcement (4.g).** Unchanged. Assistant output is advisory and is checked against MCO 1610.7B by the user.

## 4. Enforcement in the code

- `js/config.js` holds the allowlist and the loopback test. `tests/genaiFetchGuard.test.js` runs the real file and checks that an allowed call from loopback passes and that every other call throws.
- `tests/genaiLocalHost.test.js` holds the served helper copy byte for byte to the tested source, and the port the page names to the helper's default port.
- Changing the allowlist, adding a path, or letting a non-loopback page call out requires a new amendment.

## 5. Effective

On merge to `main`. The version in `js/config.js` is `3.1.0-poc`.
