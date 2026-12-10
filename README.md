# FitRep Evaluator

A step-by-step aid for Reporting Seniors drafting a USMC Fitness Report, using a left-to-right marking method. It works with synthetic data only.

**Live:** https://fitrep-evaluator.app.cloud.gov
**Also on GitHub Pages:** https://semperadmin.github.io/fitrep-evaluator/

## What it does

- Walks through each trait left to right, one grade at a time: advance only when your evidence supports the next standard, and stop when it does not. Each decision is Does Not Meet, Meets or Surpasses, with a justification you write.
- Collects directed comments and drafts the Section I comment in three styles: comprehensive, concise and promotion-focused.
- Shows a summary of the evaluation that you can print, copy to the clipboard or download as a text file.
- GunnyBot, a GenAI.mil assistant, is a planned capability. It is disabled and absent from every deployed build until the app is approved for official use; the GunnyBot menu shows a notice only. See [GunnyBot](#gunnybot-planned-not-deployed).
- Includes an in-app help guide, a light and dark theme, and the Privacy Policy, Terms of Service and disclaimer inside the app.

The method is described in [docs/METHODOLOGY.md](docs/METHODOLOGY.md).

## Using it

Open the live site in a current browser. No account or CAC is needed. Acknowledge the notice and terms when the page opens, then enter the setup details and begin.

Use synthetic data only. Do not enter real names, EDIPIs, email addresses, ranks tied to identifiable people, real dates of rank, real evaluation periods or real performance text. This tool does not produce official Fitness Reports, and its output is not to be submitted up the chain of command.

The header holds the actions: **File** (resume, load from file, download your work as a `.json`, start over), **GunnyBot** (a notice only: not yet available), **Export** (print, copy, download text, keying checklist), **Help**, and a **Settings** button (profile defaults, dark mode). Your work in progress is saved on this device, in this browser's local storage, as you go, so a reload or a closed tab does not lose it. When you return, the first page offers to resume it or discard it. Nothing is sent anywhere. The terms are in [CHARTER-AMENDMENT-002.md](CHARTER-AMENDMENT-002.md). Settings can also remember a default Reporting Senior (to pre-fill the setup card) and light or dark mode, in one more key, as described in [CHARTER-AMENDMENT-003.md](CHARTER-AMENDMENT-003.md); "Clear my saved settings" removes it. The static-only hosting and the print, copy and text exports are recorded in [CHARTER-AMENDMENT-004.md](CHARTER-AMENDMENT-004.md).

## GunnyBot (planned, not deployed)

GunnyBot is a planned GenAI.mil assistant (proofread, rewrite a justification, draft or review Section I, check consistency, an optional Section K draft for the Reviewing Officer). Under POA&M 05 it is **non-functional and absent from every deployed build** until the app is approved for official use. In the deployed app the GunnyBot menu and Settings > GunnyBot show a notice only, with no inputs, buttons or links, and **no data leaves the browser for GenAI.mil or anything else.** The helper is not offered for download. The Section I generators need no key and are unaffected.

The source stays in the repository as a planned capability: `js/gunnybot/`, `css/assistant-panel.css`, and the local helper `host-python/` (see [host-python/README.md](host-python/README.md), [CHARTER-AMENDMENT-001.md](CHARTER-AMENDMENT-001.md) and [CHARTER-AMENDMENT-005.md](CHARTER-AMENDMENT-005.md)). Rules if it is ever enabled: synthetic data only, like the rest of the app.

### Build-time flag `GENAI_ENABLED`

`scripts/build.mjs` assembles the published site into `dist/`. The flag is read at build time only; there is no runtime, URL or storage switch.

- **Off (the default, and how every deployed build runs: GitHub Pages and cloud.gov).** Unset, or any value other than the exact string `true`. The build leaves out `js/gunnybot/` and `css/assistant-panel.css`, and cuts every region between `@genai-start` and `@genai-end` marker lines in the copied HTML, JS and CSS (the GunnyBot script tags in `index.html`, the loopback helper exception in the `js/config.js` fetch guard, the live GunnyBot menu entries in `js/headerMenus.js`). `js/gunnybotNotice.js` supplies the notice. `host-python/` and `downloads/` are never copied.
- **On (development only, never deployed):** `GENAI_ENABLED=true npm run build -- dist-genai` keeps those files and regions.

`npm run check:genai` (`node scripts/check-genai-strings.mjs dist`) then fails if the output holds `api.genai.mil`, a loopback address or a helper port. CI and both deploy workflows run the default build and this check.

## Privacy and security

- Nothing you enter leaves the browser. The app makes no network requests; its configuration (`js/config.js`) blocks `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` and `navigator.sendBeacon` (a safeguard against accidental use, not a browser-enforced boundary). The deployed build has no exception: the GunnyBot loopback exception of [CHARTER-AMENDMENT-001.md](CHARTER-AMENDMENT-001.md) exists only in a `GENAI_ENABLED=true` development build.
- The browser stores two things, each under its own local-storage key: the draft of your evaluation, `fitrep.draft.v1` (see [CHARTER-AMENDMENT-002.md](CHARTER-AMENDMENT-002.md)), and your settings, `fitrep.settings.v1`, which hold only a default Reporting Senior name and rank and light or dark mode (see [CHARTER-AMENDMENT-003.md](CHARTER-AMENDMENT-003.md)). Both stay on your device and you can clear them in the app. No other local or session storage, IndexedDB, cookies or service worker are used.
- The Content Security Policy in `index.html` is `default-src 'self'; object-src 'none'; base-uri 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; form-action 'self'` (no `connect-src`, so connections fall back to `'self'`), so the page loads nothing from other sites and cannot connect elsewhere.
- Only two kinds of link leave the app, and only if you select them: the instruction videos under **Help > Video instructions** open on MCELE, and **Help > Feedback** opens an external form. Each opens in a new tab and needs a .mil network. No data is sent from the app to either.
- The hosting platforms (cloud.gov and GitHub Pages) keep standard web server access logs, such as IP address, time, requested page and browser type, for operations and security. Semper Admin does not add tracking of its own.

See the [Privacy Policy](PRIVACY_POLICY.md), [Terms of Service](TERMS_OF_SERVICE.md), [As-Is Disclaimer](AS_IS_DISCLAIMER.md) and [Security](SECURITY.md).

## Development

Requires Node.js 18 or later (CI uses 20). The app is static HTML, CSS and JavaScript loaded by plain script tags; there is no bundler. The build only assembles the published folder.

```bash
npm ci               # installs ESLint only
npm run build        # scripts/build.mjs -> dist/ (GENAI_ENABLED off), what Pages and cloud.gov publish
npm run check:genai  # scripts/check-genai-strings.mjs dist
# serve dist/ with any static server. Serving the repository root instead runs the source,
# which still loads the GunnyBot scripts (the GENAI_ENABLED=true layout).
npm test             # node tests/run-tests.js
npm run lint         # eslint .
python -I -m unittest discover -s host-python -p "test_*.py"   # the local helper (source only)
```

## Deployment

| Environment | URL | How |
|---|---|---|
| cloud.gov | https://fitrep-evaluator.app.cloud.gov | `manifest.yml` (`path: dist`) and `Staticfile` (copied into `dist/`, staticfile buildpack); manual **Deploy to cloud.gov** workflow runs `npm run build` and the GenAI string check before `cf push`. The sandbox is managed by the private cloudgov-redeploy repository. |
| GitHub Pages | https://semperadmin.github.io/fitrep-evaluator/ | `.github/workflows/pages.yml` on push to `main`. It runs the tests and `npm run build`, checks the output for GenAI strings, then publishes `dist/` only (the app, its styles and scripts, and the three legal documents), not the whole repository. |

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
