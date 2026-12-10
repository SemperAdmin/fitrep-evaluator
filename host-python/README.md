# FitRep Evaluator local host, Python edition

One file, `fitrep_host.py`. It uses only Python's standard library, so it needs nothing installed beyond Python 3.9 or later.

It serves the FitRep Evaluator on `http://127.0.0.1:8768` and forwards the assistant's calls to `https://api.genai.mil`. The page and the API share one address. That means the browser does no cross-site (CORS) check, and the page finds the helper by itself. GenAI.mil refuses calls made straight from a browser, which is why the helper exists.

## Run it on a Marine Corps network (MCEN) workstation

> **Download suspended; GunnyBot absent from deployed builds (POA&M 05).** Until the app has an approval to operate, the hosted copies do not offer this helper for download, and the deployed build contains no GunnyBot code (build-time flag `GENAI_ENABLED` off; see the repository README). The page the helper fetches from cloud.gov is therefore the notice-only build. The steps below are for developers running it from a source checkout with `--webroot` pointing at a `GENAI_ENABLED=true` build.

1. From a source checkout, in the `host-python` folder, run:
   ```powershell
   py -I fitrep_host.py
   ```
   If `py` is not found, use `python` instead.
3. A browser tab opens on `http://127.0.0.1:8768`. Use the app in that tab.
4. Open the AI assistant panel, paste your STARK key, and pick a task.
5. Leave the window open. Closing it, or pressing Ctrl+C, stops the helper.

The page itself is fetched from `fitrep-evaluator.app.cloud.gov` through the same proxy, and kept in memory while the helper runs. To serve a local checkout instead, pass `--webroot <folder>`: the repository root (the source, which loads the GunnyBot scripts) or the output of `GENAI_ENABLED=true npm run build -- dist-genai`.

The app stores nothing in the browser, so nothing carries over between the cloud.gov tab and the helper's tab. Start your evaluation in the helper's tab.

Use synthetic data only, under this tool's charter. Before sending text that looks like an SSN or a 10-digit ID, GunnyBot asks you to confirm, as SemperScribe does. It never sends the Marine name or evaluator name. The terms are in `CHARTER-AMENDMENT-001.md`.

## Outbound routes

| `--proxy` (or `FITREP_PROXY`) | Routes tried, in order |
|---|---|
| `auto` (default) | `quanproxy:8080`, `quanproxy:8443`, `pndlproxy:8080`, `fstrproxy:8080`, direct |
| `quan`, `pndl`, `fstr` | that site on `:8080`, then `:8443`, then direct |
| `http://host:port` | that proxy, then direct |
| `none` | direct only |

These were measured on an MCEN workstation on 2026-11-29, with `curl.exe` against `api.genai.mil` and one run each:
- `quanproxy:8080`: 0.66 s, and no sign-in needed.
- Direct: 5.5 s.
- `quanproxy:8443`: 9.4 s.

How routing behaves:
- A route that can't be opened is skipped for five minutes.
- A chat request that reached GenAI.mil is never sent a second time.
- The console prints the route that worked.

This edition does not sign in to a proxy. A proxy that asks for a sign-in (HTTP 407) is reported and skipped.

## Security

- **Network:** listens on `127.0.0.1` only. On Windows it claims the port exclusively.
- **What it forwards:** two API paths, with one method each: `POST /api/v1/chat/completions` and `GET /api/v1/models`.
- **Who can use it:** it refuses requests from other origins and requests marked cross-site. It never sends CORS headers, so no other website can use it through your browser.
- **Your key:** stays in memory only. It is never stored, logged or printed.
- **Logging:** request and response bodies are never logged.
- **Certificates:** checked against the Windows certificate store. Verification is never turned off.
- **Limits:** request bodies over 8 MB are refused, and the in-memory page cache stops at 128 MB.
- **Page security policy:** the page gets a Content-Security-Policy that lets it talk to this host only.

## Tests

```bash
python -I -m unittest discover -s host-python -p "test_*.py"
```

The tests that use encrypted connections need the `openssl` command, to make a throwaway certificate. Where `openssl` is missing, those tests are skipped. CI runs the suite on Linux and Windows (`.github/workflows/python-host.yml`).
