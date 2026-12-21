# Playwright on the TestMu AI grid

Endpoint: `wss://cdp.lambdatest.com/playwright?capabilities=<url-encoded JSON>`. The capabilities JSON has `browserName` (`Chrome`, `MicrosoftEdge`, `pw-chromium`, `pw-firefox`, `pw-webkit`), `browserVersion`, and `LT:Options` with `platform`, `build`, `name`, `user`, `accessKey`, plus `video`, `network`, `console`, `tunnel`, `tunnelName`, `playwrightClientVersion`.

## Node.js + @playwright/test: no code change (Playwright Node SDK)

The SDK wraps `playwright test`, writes a temporary config that connects to the grid, runs the existing tests and reports status, video and logs.

```bash
npm install -D @lambdatest/playwright-node-sdk
npx playwright-node-sdk --init          # creates lambdatest.yml
```

Edit `lambdatest.yml` (the generated template is the source of truth for the fields of the installed version):

```yaml
# No user / accessKey here: the SDK reads LT_USERNAME and LT_ACCESS_KEY from the environment.
build: "playwright first cloud run ${GITHUB_RUN_ID}"   # ${NAME} reads an env var; unset ones stay as written
name: "Playwright suite"
framework: "playwright"
projectName: "web regression"
parallelsPerPlatform: 2
video: true
network: false
console: true
tunnel: false
tunnel_settings:
  # tunnel: true
  # autostart: true            # the SDK starts and stops the tunnel
  # tunnelName: "local-3000"
playwrightConfigOptions:
  testDir: "tests"
  # use:
  #   baseURL: "http://localhost:3000"
platforms:
  - platform: "Windows 11"
    browserName: "chrome"
    browserVersion: "latest"
  - platform: "macOS Sequoia"
    browserName: "pw-webkit"
    browserVersion: "latest"
```

Run (any `playwright test` argument passes through):

```bash
npx playwright-node-sdk playwright test                          # everything
npx playwright-node-sdk playwright test tests/login.spec.ts      # smoke run
```

`playwrightConfigOptions` overrides `testDir`, `testMatch`, `testIgnore`, `use` (for example `baseURL`) and setup / teardown projects for the cloud run only, without touching `playwright.config`.

**Credentials.** Leave `user` and `accessKey` out of `lambdatest.yml` (delete the placeholders `--init` writes): `LT_USERNAME` and `LT_ACCESS_KEY` from the environment take precedence over the file (SDK README, version 1.0.6). Any text value can read an env var with `${NAME}`; a `.env` file also works on Node.js 20.12+.

Docs: https://www.testmuai.com/support/docs/playwright-sdk/ and https://www.testmuai.com/support/docs/playwright-testing/#run-tests-with-the-sdk

## Node.js: connect from playwright.config (fallback)

When the SDK doesn't fit (custom fixtures that launch browsers, a monorepo runner), add cloud projects that connect over CDP:

```ts
// playwright.config.ts
import { defineConfig } from "@playwright/test";
import { execSync } from "node:child_process";

// Same pattern as the TestMu AI samples: the grid matches the client version.
const version = execSync("npx playwright --version").toString().trim().split(" ")[1];

const lt = (name: string, browserName: string, platform: string) => ({
  name: `${name}@testmu`,
  use: {
    connectOptions: {
      wsEndpoint: `wss://cdp.lambdatest.com/playwright?capabilities=${encodeURIComponent(JSON.stringify({
        browserName,
        browserVersion: "latest",
        "LT:Options": {
          platform,
          build: process.env.LT_BUILD || "playwright cloud",
          name,
          user: process.env.LT_USERNAME,
          accessKey: process.env.LT_ACCESS_KEY,
          video: true,
          console: true,
          network: false,
          playwrightClientVersion: version,
        },
      }))}`,
    },
  },
});

export default defineConfig({
  // ...existing settings
  projects: [
    // ...existing local projects
    ...(process.env.TESTMU ? [lt("chrome-win11", "Chrome", "Windows 11"), lt("webkit-mac", "pw-webkit", "macOS Sequoia")] : []),
  ],
});
```

Run: `TESTMU=1 npx playwright test --project="*@testmu"`. Report status per test in a fixture or `afterEach`:

```ts
test.afterEach(async ({ page }, testInfo) => {
  if (!process.env.TESTMU) return;
  const status = testInfo.status === testInfo.expectedStatus ? "passed" : "failed";
  await page.evaluate(() => {}, `lambdatest_action: ${JSON.stringify({ action: "setTestStatus", arguments: { status, remark: testInfo.error?.message?.slice(0, 200) ?? "" } })}`);
});
```

## Python (pytest-playwright or plain)

```python
import json, os, urllib.parse
from playwright.sync_api import sync_playwright

caps = {
    "browserName": "Chrome",
    "browserVersion": "latest",
    "LT:Options": {
        "platform": "Windows 11",
        "build": os.getenv("LT_BUILD", "playwright python"),
        "name": "login",
        "user": os.environ["LT_USERNAME"],
        "accessKey": os.environ["LT_ACCESS_KEY"],
        "video": True, "console": True,
    },
}
url = "wss://cdp.lambdatest.com/playwright?capabilities=" + urllib.parse.quote(json.dumps(caps))
with sync_playwright() as p:
    browser = p.chromium.connect(url)          # p.webkit / p.firefox for pw-webkit / pw-firefox
    page = browser.new_page()
    # ...existing steps...
    page.evaluate("_ => {}", "lambdatest_action: " + json.dumps({"action": "setTestStatus", "arguments": {"status": "passed", "remark": "ok"}}))
    browser.close()
```

With `pytest-playwright`, override the `browser` fixture in `conftest.py` to return the connected browser when `TESTMU=1`.

## Java and .NET

Same capabilities; connect with `playwright.chromium().connect(wsUrl)` (Java) or `await playwright.Chromium.ConnectAsync(wsUrl)` (.NET). Put it in the base class or fixture that creates the browser, and set `playwrightClientVersion` in `LT:Options` (Java docs use it explicitly).

## Gotchas

- Version mismatch errors: set `playwrightClientVersion` to the project's Playwright version.
- `launch()` options (`headless`, `slowMo`, `args`) don't apply to `connect()`; use `LT:Options` (`headless`, `resolution`).
- Use the right browser type for the browser name: `chromium.connect` for `Chrome` / `MicrosoftEdge` / `pw-chromium`, `firefox.connect` for `pw-firefox`, `webkit.connect` for `pw-webkit`.
- Trace and video files from Playwright itself stay local; the dashboard has its own video.
- Real phones (Android Chrome, iOS Safari): `real-device-skill`.
