# CHARTER AMENDMENT 004

**To:** PROOF OF CONCEPT CHARTER FOR THE FITNESS REPORT EVALUATOR (FITREP-E), `PoC-CHARTER.md`
**Amends:** paragraphs 4.b and 4.e and the prohibition in paragraph 8.b on public-internet hosting, narrowly, to record how the artifact is actually hosted and which exports exist. No other paragraph changes.
**Approved by:** the originator, under paragraph 5.a of the charter, on 2026-12-08.
**Version:** 3.1.0-poc

## 1. Why

The charter says "no public-internet deployment" (4.b) and prohibits "hosting on any public-internet endpoint" (8.b). The artifact is in fact served as a static site from two public hosts, and the charter did not say so. CHARTER-AMENDMENT-002.md amended 4.e ("no data export") only for the JSON draft file, while the page also offers print, a copy of the summary to the clipboard, and a plain-text download. This amendment states those facts so the charter matches the artifact. It records them; it does not widen what the artifact does.

## 2. What is recorded

### 2.1 Hosting (amends 4.b and 8.b)

1. **Two static hosts.** The same files are served from cloud.gov (`https://fitrep-evaluator.app.cloud.gov`, staticfile buildpack, configured by `manifest.yml` and `Staticfile`) and from GitHub Pages (`https://semperadmin.github.io/fitrep-evaluator/`, published by `.github/workflows/pages.yml`). Either may be taken down at any time.
2. **Static files only.** The hosts send HTML, CSS, JavaScript, images and the legal documents. There is no application server, no database, no API, no server-side processing and no server-side storage of anything the user enters.
3. **No data leaves the browser.** What the user enters stays in the page, in the two `localStorage` keys already permitted (CHARTER-AMENDMENT-002.md and -003.md) and in files the user chooses to download. The one exception is the opt-in GunnyBot path of CHARTER-AMENDMENT-001.md, which works only when the page is served from the user's own computer (loopback) and never on the hosted copies.
4. **Access logs.** The hosting platforms keep their standard web server access logs (IP address, time, requested page, browser type). The artifact adds no tracking of its own. The Privacy Policy says the same.
5. **Still prohibited.** The artifact has no accounts, login, cloud database, CAC reader, identity provider or link to any FITREP submission system, and it is not authorized for real personnel data or official use.

### 2.2 Exports (amends 4.e)

In addition to the JSON draft file (CHARTER-AMENDMENT-002.md), the Export menu offers, each only when the user clicks:

1. **Print.** `window.print()` of the page, through the browser's own print dialog.
2. **Copy.** One write of the evaluation summary text to the clipboard (`navigator.clipboard.writeText`).
3. **Download text.** The same summary text as a `.txt` file, made in the browser (`js/utils.js`) from a Blob and saved by the browser. Nothing is uploaded.
4. **Keying checklist.** Shown on the page for the user to read and print.

None of these makes a network call. What the summary holds is what the user entered in the evaluation; where the copy, printout or file goes afterwards is the user's responsibility.

## 3. What does not change

1. **Synthetic data only (4.a).** Unchanged. This is the owner's policy and hosting on a public static site does not relax it. Real personnel data does not belong in the artifact, in the hosted copies or in any export.
2. **No other storage or network.** The storage guard and the network guard in `js/config.js` are unchanged in what they permit: exactly two `localStorage` keys, and two loopback `fetch` calls. `XMLHttpRequest`, `WebSocket`, `EventSource` and `navigator.sendBeacon` have no allowed use and are blocked by the same file. These are tripwires against accidental use by the app's own code, not a security boundary.
3. **No use against authorized FITREP processes (4.f), banner enforcement (4.g), and the distribution statement.** Unchanged.
4. **Other forms of export stay removed.** No PDF generation, CSV export or voice transcription is added.

## 4. Enforcement in the code

- `js/config.js` holds the network and storage guards. `tests/networkTransportGuard.test.js` and `tests/genaiFetchGuard.test.js` run the real file and check what is blocked and what passes.
- `js/utils.js` holds the summary text export. It makes no network call.
- Adding a server-side component, another export format that leaves the device automatically, or any other upload requires a new amendment.

## 5. Effective

On merge to `main`, from 2026-12-08. The version in `js/config.js` is `3.1.0-poc`.
