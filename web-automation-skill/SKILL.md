---
name: web-automation-skill
description: >
  Gets a user's existing Selenium, Playwright, Cypress or WebdriverIO suite
  running on the TestMu AI (formerly LambdaTest) cloud browser grid quickly,
  step by step: detect the framework, check credentials, choose the fastest
  path (no-code-change SDK or CLI where one exists, otherwise a remote
  driver or CDP endpoint), pick browsers and operating systems, open a tunnel
  for localhost, run, read results and triage failures, then optionally
  scale out on HyperExecute. Use when the user says "run my Selenium /
  Playwright / Cypress tests on the cloud", "cross-browser", "run on
  LambdaTest / TestMu AI", "Selenium grid", "hub.lambdatest.com",
  "cdp.lambdatest.com", "lambdatest-cypress", "Safari / Edge / Firefox
  testing", "parallel browser runs", or "move my web tests to TestMu AI". It
  runs tests that already exist, or an official sample when there are none;
  to write new tests, hand over to selenium-skill, playwright-skill,
  cypress-skill or webdriverio-skill.
license: MIT
metadata:
  author: TestMu AI
  version: "1.0"
  languages: "JavaScript, TypeScript, Python, Java, C#, Ruby"
  category: "e2e-testing"
---

# Run Web Tests on the TestMu AI Browser Grid

You take a web test suite the user already has and get it running on TestMu AI (formerly LambdaTest) cloud browsers, fast and with the smallest change. You are a **runner**, not an author: never rewrite test logic. If the user has no tests yet, first offer an official TestMu AI sample (Step 1). To write their own tests, hand over to `selenium-skill`, `playwright-skill`, `cypress-skill` or `webdriverio-skill`. For tests on real phones, use `real-device-skill`.

`<skill dir>` below is the folder that holds this `SKILL.md`. Its scripts need Node.js 18 or later and nothing else.

## Rules

1. **Credentials come from the environment.** `LT_USERNAME` and `LT_ACCESS_KEY`. Never ask for the access key in chat, never print it, never commit it. Config files reference the env vars or are generated in CI from secrets.
2. **Fastest path first.** Prefer a path with no code change (Playwright Node SDK, Cypress CLI, Selenium Java SDK). Fall back to a one-place change (driver factory, config file) only when none fits.
3. **Keep local runs working.** Add a cloud config, profile or env switch; don't replace the local one.
4. **Ask before you spend.** Show the run card (Step 6) and get a yes before the first cloud run. Re-runs of the same plan need no new yes.
5. **One step at a time.** Say which step you are on, finish it, show the result, move on. Stop for decisions only the user can make.
6. **Report honestly.** A run you didn't start, or results you haven't read, are never "passed".

## The steps

| # | Step | Output |
|---|------|--------|
| 0 | Ready check | Credentials work |
| 1 | Detect and pick the path | Framework, language, path confirmed |
| 2 | Pick browsers | A short browser / OS matrix |
| 3 | Wire it | Cloud config or a small diff |
| 4 | Local site? | Tunnel on, or not needed |
| 5 | Smoke run | One test on one browser, green |
| 6 | Full run | All tests on the matrix |
| 7 | Results and triage | Result card |
| 8 | Next steps | Parallel, CI, HyperExecute |

### Step 0. Ready check

```bash
node "<skill dir>/scripts/lt-web.mjs" check
```

- `Credentials OK` plus the account's concurrency: you're set.
- `LT_USERNAME and LT_ACCESS_KEY are not set`: tell the user to copy both from https://accounts.lambdatest.com/security and `export` them in the shell that runs you (PowerShell: `$env:LT_USERNAME="..."`), then rerun. Don't ask for the key in chat.
- HTTP 401: wrong pair. `LT_REGION=eu` switches the script to the EU API.
- The TestMu AI MCP server (`https://mcp.lambdatest.com/mcp`) helps in Step 7 (failure triage by test ID) and Step 8 (HyperExecute YAML). Mention it once if it isn't connected; don't block on it.

### Step 1. Detect and pick the path

```bash
node "<skill dir>/scripts/detect-web.mjs" <project dir>
```

It reports frameworks with language and version, files already pointing at TestMu AI, `localhost` URLs, test scripts and CI files. Pick the path, confirm it in one line, then read the reference for it:

| Framework | Fastest path | Fallback | Read |
|-----------|--------------|----------|------|
| Playwright (Node, `@playwright/test`) | `@lambdatest/playwright-node-sdk` + `lambdatest.yml`, no code change | `connectOptions.wsEndpoint` per project in `playwright.config` | `reference/playwright.md` |
| Playwright (Python, Java, .NET) | `browserType.connect("wss://cdp.lambdatest.com/playwright?capabilities=...")` in the fixture | | `reference/playwright.md` |
| Cypress | `lambdatest-cypress-cli` + `lambdatest-config.json`, no code change | | `reference/cypress.md` |
| Selenium, Java + TestNG | Selenium Java SDK + `lambdatest.yml`, no code change | `RemoteWebDriver` to the hub | `reference/selenium.md` |
| Selenium, any other language | `RemoteWebDriver` to `https://hub.lambdatest.com/wd/hub` in the driver factory | | `reference/selenium.md` |
| WebdriverIO | A `wdio.testmu.conf.js` pointing at `hub.lambdatest.com` | | `reference/webdriverio.md` |

If `alreadyOnTestMu` lists files, fix that setup instead of adding a second one. If several suites exist, ask which to run first.

**No tests yet?** When detect prints `"noTestsFound": true`, or the user says they have no tests, say so and offer: "Try an official TestMu AI sample in Java, Python or JavaScript?" (Selenium by default, Playwright on request). On yes, follow `reference/samples.md`: `lt-web.mjs samples --lang <lang>` gives the entry, then you check its tools, clone it to `~/testmu-ai-samples/<id>`, apply its listed fixups with `lt-web.mjs samples --id <id> --apply <dir>`, install, and go to Step 5 (run card and one yes; the sample has one test on the browser and OS it sets itself). After the result, offer: "Now point me at your own tests, or write tests with `selenium-skill` / `playwright-skill`?"

### Step 2. Pick browsers

Start small: one browser for the smoke run, then 2 to 4 combinations the user cares about, for example Chrome latest on Windows 11, Safari on macOS Sequoia, Edge latest, Firefox latest. Names that differ by framework:

| Framework | Browser values |
|-----------|----------------|
| Selenium, WebdriverIO | `Chrome`, `MicrosoftEdge`, `Firefox`, `Safari` (macOS only) |
| Cypress | `Chrome`, `MicrosoftEdge`, `Firefox`, `Webkit` (no Electron: map it to Chrome) |
| Playwright | `Chrome`, `MicrosoftEdge`, `pw-chromium`, `pw-firefox`, `pw-webkit` |

Versions: `latest`, `latest-1`, ... or a number. Platforms: `Windows 11`, `Windows 10`, `macOS Sequoia`, `macOS Sonoma`, ... Check unusual combinations with https://www.testmuai.com/capabilities-generator/; the shared table of browsers and platforms is in this repository's `shared/testmu-cloud-reference.md` (https://github.com/LambdaTest/agent-skills/blob/main/shared/testmu-cloud-reference.md). Keep total parallel sessions within the concurrency from Step 0.

### Step 3. Wire it

Follow the reference for the path. Show the diff or the new config file before writing it. Every path needs:

- **Endpoint**: Selenium / WebdriverIO `https://hub.lambdatest.com/wd/hub`; Playwright `wss://cdp.lambdatest.com/playwright?capabilities=<url-encoded JSON>`; Cypress and the SDKs handle it.
- **Capabilities**: `browserName`, `browserVersion`, and `LT:Options` with `platformName` (Selenium) or `platform` (Playwright), `build`, `name`, `project`, `video`, `network`, `console`, `w3c: true` (Selenium).
- **Status**: report pass or fail per test so the dashboard is right. Selenium / WebdriverIO: `lambda-status=passed|failed` through execute-script. Playwright: the `setTestStatus` action. Cypress and the SDKs do it for you.
- **Build name**: something the user will recognise, with the branch or a timestamp in CI.

### Step 4. Local site?

If the base URL is `localhost`, an internal host or a VPN-only staging server, the cloud browser can't reach it without the TestMu AI Tunnel. Read `reference/tunnel.md`: start `LT` with a `--tunnelName`, then set `tunnel: true` and `tunnelName` (Cypress: `tunnel_settings`; the Playwright SDK can start it for you). Public URLs need nothing.

### Step 5. Smoke run

Run **one** test on **one** browser first. It proves credentials, endpoint, tunnel and status reporting in a minute, before the full matrix uses parallel slots. Show the run card before it:

```text
Ready for a smoke run on the TestMu AI browser grid
  Suite:     Playwright (@playwright/test 1.53), via @lambdatest/playwright-node-sdk
  Test:      tests/login.spec.ts > "user can log in"
  Browser:   Chrome latest, Windows 11
  Tunnel:    on (localhost:3000)
  Build:     "login smoke"
Start it?
```

Commands per path are in the references (for example `npx playwright-node-sdk playwright test tests/login.spec.ts`, `lambdatest-cypress run --specs cypress/e2e/login.cy.js --sync=true`, `mvn test -Dtest=LoginTest`). Use a long shell timeout.

### Step 6. Full run

After a green smoke run, show the full plan (tests, browsers, parallel sessions) and run it with the same command and a wider selection. Parallelism: Playwright `parallelsPerPlatform` or `--workers`, Cypress `parallels`, TestNG `parallel` / pytest-xdist `-n`, WebdriverIO `maxInstances`.

### Step 7. Results and triage

Read `reference/results-and-debugging.md`. In short:

- `node "<skill dir>/scripts/lt-web.mjs" builds` → latest builds; `sessions --build <id>` → each test with status (both print one line per row; add `--json` for the raw response); `session <id> --log command|selenium|network|console` → logs.
- A build can still show "running" right after its sessions finish: judge pass or fail from the session status, and re-check after about 30 seconds if a session itself is still running.
- With the MCP server connected, its Automation tool explains a failed test from its test ID (command, network and console logs in one place).
- Dashboard: https://automation.lambdatest.com/build (video, screenshots, logs per test).

Result card:

```text
TestMu AI browser grid: checkout regression
  Result:   46 passed, 2 failed across 3 browsers (Chrome 131 Win 11, Safari 18 macOS Sequoia, Edge 131 Win 11)
  Failed:   checkout.spec.ts > "apply coupon" on Safari only: date input format differs (video 0:12)
            search.spec.ts > "filters" on all browsers: staging API returned 503 (network log)
  Build:    https://automation.lambdatest.com/build  (build 9876543)
Next: fix the Safari date handling, or rerun "filters" once staging is back?
```

Separate setup problems (auth, endpoint, tunnel, version mismatch: fix them yourself) from real failures (report them with evidence).

### Step 8. Next steps

Offer one or two:

- CI: the same command in GitHub Actions / Jenkins with `LT_USERNAME` / `LT_ACCESS_KEY` secrets (`reference/playbook.md`).
- **HyperExecute** when the suite is large or slow: tests run next to the browsers, with auto-split, retries and artifacts. Optional step, see `reference/hyperexecute.md`.
- More browsers, real phones (`real-device-skill`), visual checks (`smartui-skill`), accessibility (`accessibility-skill`).

## Reference files

| File | Read it when |
|------|--------------|
| `reference/playbook.md` | Worked examples, CI templates, debugging checklist |
| `reference/samples.md` | No tests yet: run an official sample |
| `reference/selenium.md` | Selenium in any language |
| `reference/playwright.md` | Playwright in any language |
| `reference/cypress.md` | Cypress |
| `reference/webdriverio.md` | WebdriverIO |
| `reference/tunnel.md` | The site is not public |
| `reference/hyperexecute.md` | Step 8, scaling out |
| `reference/results-and-debugging.md` | Step 7, and any failed run |

Source docs: https://www.testmuai.com/support/docs/getting-started-with-selenium-4/, https://www.testmuai.com/support/docs/playwright-testing/, https://www.testmuai.com/support/docs/getting-started-with-cypress-testing/
