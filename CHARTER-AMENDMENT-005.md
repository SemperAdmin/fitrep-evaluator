# CHARTER AMENDMENT 005

**To:** PROOF OF CONCEPT CHARTER FOR THE FITNESS REPORT EVALUATOR (FITREP-E), `PoC-CHARTER.md`
**Amends:** CHARTER-AMENDMENT-001.md (the helper download in its paragraph 2 and the hosting note on 4.b), narrowly. No other paragraph changes.
**Approved by:** the originator, under paragraph 5.a of the charter, on 2026-12-08.
**Version:** 3.1.0-poc

## 1. Why

GunnyBot depends on a small helper that runs on the user's own computer. Until the app has an approval to operate, users must not be able to download that helper from the hosted copies.

## 2. What changes

1. **Download suspended.** The hosted copies (cloud.gov and GitHub Pages) no longer serve the helper script or its Windows starter. The `downloads/` folder is removed, excluded from the cloud.gov push (`.cfignore`) and not published by the Pages workflow.
2. **No run steps in the app.** Settings > GunnyBot, and every GunnyBot entry point off loopback, show a short notice that the helper is not available for download until the app is approved for official use, with one description of how it would work: local, `127.0.0.1` only, GenAI.mil only, key kept in memory. They show no download link, no command and no run instructions.
3. **One switch.** The constant `HELPER_DOWNLOAD_ENABLED` in `js/gunnybot/localHost.js` is `false`. With it off, no download address is rendered. Turning it on again needs a new amendment, the files restored, and the tests updated.
4. **Source stays.** `host-python/` (source and unit tests) stays in the repository for development and review. A developer who runs it from a source checkout and opens the app on loopback gets the existing behavior unchanged.
5. **Section I generators.** The original Section I generators need no key and no helper. They are unaffected.

## 3. What does not change

Synthetic data only (4.a), the PII screen, memory-only key, the network and storage guards in `js/config.js`, and everything else in CHARTER-AMENDMENT-001.md.

## 4. Enforcement in the code

`tests/genaiLocalHost.test.js` checks that the `downloads/` files are absent, that the setup content with the flag off holds no `.py` or `.bat` link, command or address, and that `.cfignore` and `pages.yml` keep `downloads/` out. `.github/workflows/python-host.yml` fails if the files reappear.

## 5. Effective

On merge to `main`, from 2026-12-08.
