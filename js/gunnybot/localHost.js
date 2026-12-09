/**
 * The FitRep Evaluator local host, as the assistant panel offers it.
 *
 * GenAI.mil refuses calls made straight from a browser, so the assistant
 * needs a helper on the user's own computer (host-python/fitrep_host.py).
 *
 * DOWNLOAD SUSPENDED. Until the app has an approval to operate, the site
 * does not serve the helper and the setup UI offers no download or run
 * steps (HELPER_DOWNLOAD_ENABLED = false). Re-enabling needs the flag, the
 * downloads/ copy and a change to the tests. See CHARTER-AMENDMENT-005.md.
 * tests/genaiLocalHost.test.js holds the port below to the script's
 * DEFAULT_PORT.
 */
/* global module, require */
(function () {
  'use strict';

  // Owner decision: no helper download until the app is approved to operate.
  const HELPER_DOWNLOAD_ENABLED = false;
  const HELPER_UNAVAILABLE_NOTICE =
    'GunnyBot reviews your draft using GenAI.mil through a small helper that runs on your own computer. ' +
    'The helper is not available for download until this app is approved for official use.';
  const HELPER_HOW_IT_WORKS =
    'How it works: the helper runs only on your computer (127.0.0.1), talks only to GenAI.mil, ' +
    'and your key is kept in memory and never stored. The original Section I generators need no key and stay available.';

  const HOST_SCRIPT_NAME = 'fitrep_host.py';
  // Fixed, not random, and unique among the Semper Admin helpers.
  const HOST_DEFAULT_PORT = 8768;
  const HOST_DEFAULT_ORIGIN = 'http://127.0.0.1:' + HOST_DEFAULT_PORT;
  // The double-click starter. Checked out as CRLF (.gitattributes).
  const HOST_LAUNCHER_NAME = 'start_fitrep_host.bat';
  const CLOUDGOV_URL = 'https://fitrep-evaluator.app.cloud.gov';
  // Opening this in a new tab and saving it works where the in-page download
  // does not.
  const HOST_SCRIPT_PUBLIC_URL = CLOUDGOV_URL + '/downloads/' + HOST_SCRIPT_NAME;

  /**
   * Where the site serves a download, relative to the page.
   * @param {string} name The file name.
   * @returns {string} A relative address.
   */
  function hostDownloadHref(name) { return 'downloads/' + name; }

  /**
   * True for hosts that resolve to this machine: localhost, 127.0.0.1 and the
   * IPv6 loopback. Matches the list the fetch guard in config.js uses.
   * @param {string} hostname A location.hostname value.
   * @returns {boolean} True for loopback.
   */
  function isLoopback(hostname) {
    const h = String(hostname || '').toLowerCase();
    return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
  }

  // One PowerShell line that finds Python and starts the helper from the
  // Downloads folder. `python` on PATH is often the Microsoft Store
  // placeholder under WindowsApps, so it is skipped. Anaconda is found
  // through the registry key Python installs write (PEP 514).
  const HOST_LAUNCH_COMMAND =
    "$py = @(Get-Command python.exe, py.exe -All -ErrorAction SilentlyContinue | " +
    "Where-Object Source -notlike '*WindowsApps*' | ForEach-Object Source) + " +
    "@(Get-ChildItem HKCU:\\Software\\Python, HKLM:\\Software\\Python -Recurse -ErrorAction SilentlyContinue | " +
    "Where-Object PSChildName -eq InstallPath | " +
    "ForEach-Object { $_.GetValue('ExecutablePath'); $d = $_.GetValue(''); if ($d) { Join-Path $d 'python.exe' } }) | " +
    "Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1; " +
    'if ($py) { & $py -I "$HOME\\Downloads\\' + HOST_SCRIPT_NAME + '" } ' +
    "else { 'Python was not found. Install Python 3.9 or later, or Anaconda, from Software Center.' }";

  /**
   * What the setup UI may show. With the flag off there are no links and no
   * command, so no download address is ever rendered.
   * @param {boolean} [enabled] Defaults to HELPER_DOWNLOAD_ENABLED.
   * @returns {{enabled: boolean, notice: string, how: string, links: Array<{label: string, href: string, name: string}>, command: string}} The setup content.
   */
  function setupSpec(enabled) {
    const on = enabled === undefined ? HELPER_DOWNLOAD_ENABLED : enabled === true;
    if (!on) return { enabled: false, notice: HELPER_UNAVAILABLE_NOTICE, how: HELPER_HOW_IT_WORKS, links: [], command: '' };
    return {
      enabled: true,
      notice: '',
      how: HELPER_HOW_IT_WORKS,
      links: [
        { label: 'Download ' + HOST_SCRIPT_NAME, href: hostDownloadHref(HOST_SCRIPT_NAME), name: HOST_SCRIPT_NAME },
        { label: 'Download ' + HOST_LAUNCHER_NAME, href: hostDownloadHref(HOST_LAUNCHER_NAME), name: HOST_LAUNCHER_NAME }
      ],
      command: HOST_LAUNCH_COMMAND
    };
  }

  const api = {
    HELPER_DOWNLOAD_ENABLED: HELPER_DOWNLOAD_ENABLED,
    HELPER_UNAVAILABLE_NOTICE: HELPER_UNAVAILABLE_NOTICE,
    HELPER_HOW_IT_WORKS: HELPER_HOW_IT_WORKS,
    setupSpec: setupSpec,
    HOST_SCRIPT_NAME: HOST_SCRIPT_NAME,
    HOST_DEFAULT_PORT: HOST_DEFAULT_PORT,
    HOST_DEFAULT_ORIGIN: HOST_DEFAULT_ORIGIN,
    HOST_LAUNCHER_NAME: HOST_LAUNCHER_NAME,
    CLOUDGOV_URL: CLOUDGOV_URL,
    HOST_SCRIPT_PUBLIC_URL: HOST_SCRIPT_PUBLIC_URL,
    HOST_LAUNCH_COMMAND: HOST_LAUNCH_COMMAND,
    hostDownloadHref: hostDownloadHref,
    isLoopback: isLoopback
  };
  if (typeof window !== 'undefined') window.FitrepLocalHost = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
