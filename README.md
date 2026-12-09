# FitRep Evaluator

A step-by-step aid for Reporting Seniors drafting a USMC Fitness Report, using a left-to-right marking method. It works with synthetic data only.

**Live:** https://fitrep-evaluator.app.cloud.gov
**Also on GitHub Pages:** https://semperadmin.github.io/fitrep-evaluator/

## What it does

- Walks through each trait left to right, one grade at a time: advance only when your evidence supports the next standard, and stop when it does not. Each decision is Does Not Meet, Meets or Surpasses, with a justification you write.
- Collects directed comments and drafts the Section I comment in three styles: comprehensive, concise and promotion-focused.
- Shows a summary of the evaluation that you can print, copy to the clipboard or download as a text file.
- Offers GunnyBot, an optional GenAI.mil assistant (proofread, rewrite a justification, draft or review Section I, check the evaluation for consistency, and an optional Section K draft for the Reviewing Officer) when you run the app from a small helper on your own computer. See [GunnyBot](#gunnybot-optional-assistant).
- Includes an in-app help guide, a light and dark theme, and the Privacy Policy, Terms of Service and disclaimer inside the app.

The method is described in [docs/METHODOLOGY.md](docs/METHODOLOGY.md).

## Using it

Open the live site in a current browser. No account or CAC is needed. Acknowledge the notice and terms when the page opens, then enter the setup details and begin.

Use synthetic data only. Do not enter real names, EDIPIs, email addresses, ranks tied to identifiable people, real dates of rank, real evaluation periods or real performance text. This tool does not produce official Fitness Reports, and its output is not to be submitted up the chain of command.

The header holds the actions: **File** (resume, load from file, download your work as a `.json`, start over), **GunnyBot**, **Export** (print, copy, download text, keying checklist), **Help**, and a **Settings** button (profile defaults, dark mode, GunnyBot setup). Your work in progress is saved on this device, in this browser's local storage, as you go, so a reload or a closed tab does not lose it. When you return, the first page offers to resume it or discard it. Nothing is sent anywhere. The GenAI.mil key is never saved. The terms are in [CHARTER-AMENDMENT-002.md](CHARTER-AMENDMENT-002.md). Settings can also remember a default Reporting Senior (to pre-fill the setup card) and light or dark mode, in one more key, as described in [CHARTER-AMENDMENT-003.md](CHARTER-AMENDMENT-003.md); "Clear my saved settings" removes it. The static-only hosting and the print, copy and text exports are recorded in [CHARTER-AMENDMENT-004.md](CHARTER-AMENDMENT-004.md).

## GunnyBot (optional assistant)

GenAI.mil refuses calls made straight from a browser, so GunnyBot works only from a local helper, `host-python/fitrep_host.py`. It serves this app on `http://127.0.0.1:8768` and forwards two calls to `https://api.genai.mil`. **The helper download is disabled until the app has an approval to operate.** The hosted copies serve no helper file and Settings > GunnyBot shows only a short notice that explains the concept (a local helper, `127.0.0.1` only, GenAI.mil only, key kept in memory). The flag `HELPER_DOWNLOAD_ENABLED` in `js/gunnybot/localHost.js` is `false`; the original Section I generators need no key and are unaffected. See [CHARTER-AMENDMENT-005.md](CHARTER-AMENDMENT-005.md) and [host-python/README.md](host-python/README.md).

Rules: synthetic data only, as the disclaimers say. The Marine name and evaluator name are never sent. Every text is screened for SSN and EDIPI shapes first, as in SemperScribe, and you confirm before such text is sent. Your key stays in memory, is never stored, and is forgotten on reload. The answer is shown as plain text, and goes into a field only when you click Insert. The terms are in [CHARTER-AMENDMENT-001.md](CHARTER-AMENDMENT-001.md).

## Privacy and security

- Nothing you enter leaves the browser. The app makes no network requests; its configuration (`js/config.js`) blocks `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` and `navigator.sendBeacon` (a safeguard against accidental use, not a browser-enforced boundary). The one exception is GunnyBot, the optional assistant below, which works only when the page is served from your own computer (see [CHARTER-AMENDMENT-001.md](CHARTER-AMENDMENT-001.md)). On the cloud.gov and GitHub Pages copies nothing talks to any network.
- The browser stores two things, each under its own local-storage key: the draft of your evaluation, `fitrep.draft.v1` (see [CHARTER-AMENDMENT-002.md](CHARTER-AMENDMENT-002.md)), and your settings, `fitrep.settings.v1`, which hold only a default Reporting Senior name and rank and light or dark mode (see [CHARTER-AMENDMENT-003.md](CHARTER-AMENDMENT-003.md)). Both stay on your device and you can clear them in the app. No other local or session storage, IndexedDB, cookies or service worker are used.
- The Content Security Policy in `index.html` is `default-src 'self'; object-src 'none'; base-uri 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'`, so the page loads nothing from other sites and cannot connect elsewhere.
- Only two kinds of link leave the app, and only if you select them: the instruction videos under **Help > Video instructions** open on MCELE, and **Help > Feedback** opens an external form. Each opens in a new tab and needs a .mil network. No data is sent from the app to either.
- The hosting platforms (cloud.gov and GitHub Pages) keep standard web server access logs, such as IP address, time, requested page and browser type, for operations and security. Semper Admin does not add tracking of its own.

See the [Privacy Policy](PRIVACY_POLICY.md), [Terms of Service](TERMS_OF_SERVICE.md), [As-Is Disclaimer](AS_IS_DISCLAIMER.md) and [Security](SECURITY.md).

## Development

Requires Node.js 18 or later (CI uses 20). There is no build step: the app is static HTML, CSS and JavaScript loaded by plain script tags.

```bash
npm ci               # installs ESLint only
# open index.html in a browser, or serve the folder with any static server
npm test             # node tests/run-tests.js
npm run lint         # eslint .
python -I -m unittest discover -s host-python -p "test_*.py"   # the local helper
```

## Deployment

| Environment | URL | How |
|---|---|---|
| cloud.gov | https://fitrep-evaluator.app.cloud.gov | `manifest.yml` and `Staticfile` (staticfile buildpack); manual **Deploy to cloud.gov** workflow. The sandbox is managed by the private cloudgov-redeploy repository. |
| GitHub Pages | https://semperadmin.github.io/fitrep-evaluator/ | `.github/workflows/pages.yml` on push to `main`. It runs the tests, then publishes a curated set of files only (the app, its styles and scripts, and the three legal documents), not the whole repository. |

## Documentation

- [docs/METHODOLOGY.md](docs/METHODOLOGY.md): the left-to-right marking method and the synthetic fixture.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the page loads, where state lives, and what the app deliberately lacks.
- [docs/POC-GOVERNANCE.md](docs/POC-GOVERNANCE.md): the original proof-of-concept terms, kept as a record.
- [Privacy Policy](PRIVACY_POLICY.md), [Terms of Service](TERMS_OF_SERVICE.md), [As-Is Disclaimer](AS_IS_DISCLAIMER.md).

## Feedback and support

[Open an issue](https://github.com/SemperAdmin/fitrep-evaluator/issues), or use **Help > Feedback** in the app from a .mil network. Do not post real personnel data in an issue. Report security problems as described in [SECURITY.md](SECURITY.md).

## License and disclaimer

MIT (see [LICENSE](LICENSE)).

> This is an independent tool built to help Marines with administrative
> work. It is not an official Department of the Navy or U.S. Marine Corps
> system and is not endorsed by, affiliated with, or approved by either.
> Always confirm requirements against the current governing orders.

## Part of Semper Admin

One of the tools in the Semper Admin suite. Start at the
[Semper Admin Portal](https://semper-admin-portal.app.cloud.gov) for the
full set.
