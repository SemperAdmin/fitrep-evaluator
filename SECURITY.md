# Security

Please report suspected vulnerabilities privately through GitHub's
**Report a vulnerability** button on this repository's **Security** tab,
not in a public issue. Include what you found, where, and how to reproduce
it. You will get an acknowledgement, and a fix or an explanation, as soon as
practical.

This is a static site: it has no accounts and stores no user data on a
server. See the README for what, if anything, leaves the browser.

GunnyBot, the GenAI.mil assistant, is a planned capability. It is disabled
and absent from every deployed build (build-time flag `GENAI_ENABLED`, off
by default; see the README). The deployed site sends no data to GenAI.mil
or anywhere else, offers no helper download, and its fetch guard has no
loopback exception. CI fails a build that contains `api.genai.mil`, a
loopback address or a helper port (`scripts/check-genai-strings.mjs`).
