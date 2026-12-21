# Route: Mobile web on real phones

The test opens a website in the phone's own browser: Chrome on Android, Safari on iOS. Two ways in, pick the one the project already uses.

| Project uses | Endpoint | Change |
|--------------|----------|--------|
| Appium, Selenium-style tests | `https://mobile-hub.lambdatest.com/wd/hub` | Capabilities with `isRealMobile: true` and no `app` |
| Playwright | `wss://cdp.lambdatest.com/playwright?capabilities=<url-encoded JSON>` | Connect instead of launch, or run through the Playwright SDK |

Desktop browser grids, Cypress and Selenium on desktop belong to `web-automation-skill`.

## Appium (Python shown; same keys in every language)

```python
import os
from appium import webdriver
from appium.options.common import AppiumOptions

options = AppiumOptions()
options.set_capability("platformName", "android")        # "ios" for Safari
options.set_capability("browserName", "Chrome")          # "Safari" on iOS
options.set_capability("LT:Options", {
    "w3c": True,
    "isRealMobile": True,
    "deviceName": os.getenv("LT_DEVICE", "Pixel 8"),
    "platformVersion": os.getenv("LT_OS", "14"),
    "build": os.getenv("LT_BUILD", "mobile-web"),
    "name": "checkout on Pixel",
    "network": True,
    "console": True,
    "video": True,
})
driver = webdriver.Remote(
    f"https://{os.environ['LT_USERNAME']}:{os.environ['LT_ACCESS_KEY']}@mobile-hub.lambdatest.com/wd/hub",
    options=options,
)
driver.get("https://example.com")
# ...existing steps...
driver.execute_script("lambda-status=passed")
driver.quit()
```

Real-device browser automation supports Chrome on Android and Safari on iOS. The current Appium Python client only speaks W3C, so keep `w3c: True`.

## Playwright, no code change (Node.js test runner)

For an `@playwright/test` suite, the Playwright Node SDK runs the existing tests on the grid from a `lambdatest.yml`:

```bash
npm install -D @lambdatest/playwright-node-sdk
npx playwright-node-sdk --init        # writes lambdatest.yml
```

```yaml
# No user / accessKey: the SDK reads LT_USERNAME and LT_ACCESS_KEY from the environment.
build: "mobile web on real phones"
framework: "playwright"
parallelsPerPlatform: 1
video: true
network: true
console: true
tunnel: false
playwrightConfigOptions:
  testDir: "tests"
platforms:
  - platform: "android"
    deviceName: "Pixel 8"
    platformVersion: "14"
    isRealMobile: true
    browserName: "chrome"
```

```bash
npx playwright-node-sdk playwright test
```

Check the generated file for the exact field names of the SDK version installed: the `--init` template is the source of truth, and its comments show the mobile fields (`deviceName`, `platformVersion`, `isRealMobile`). The template ships an Android example; if the installed version shows no iOS entry, run iOS Safari through the connect-from-code path below. Delete the `user` / `accessKey` placeholders `--init` writes: `LT_USERNAME` and `LT_ACCESS_KEY` from the environment take precedence.

## Playwright, connecting from code

Android (Chrome):

```js
const { chromium } = require("playwright");
const capabilities = {
  "LT:Options": {
    platformName: "android",
    deviceName: "Pixel 8",          // ".*" for any free device
    platformVersion: "14",
    isRealMobile: true,
    build: "mobile web",
    name: "home page",
    user: process.env.LT_USERNAME,
    accessKey: process.env.LT_ACCESS_KEY,
    network: true,
    video: true,
    console: true,
  },
};
const browser = await chromium.connect(
  `wss://cdp.lambdatest.com/playwright?capabilities=${encodeURIComponent(JSON.stringify(capabilities))}`
);
```

iOS (Safari): the same, with `const { webkit } = require("playwright")`, `platformName: "ios"`, an iPhone and `webkit.connect(...)`.

Report the result from the page, so the dashboard shows pass or fail:

```js
await page.evaluate(() => {}, `lambdatest_action: ${JSON.stringify({ action: "setTestStatus", arguments: { status: "passed", remark: "ok" } })}`);
```

Pin `playwrightClientVersion` in `LT:Options` to the project's Playwright version when the grid reports a version mismatch.

Docs: https://www.testmuai.com/support/docs/mobile-web-automation-on-real-devices/, https://www.testmuai.com/support/docs/playwright-android-guide/, https://www.testmuai.com/support/docs/playwright-ios-guide/

## Local sites

A site on `localhost` needs the tunnel (`tunnel.md`). With the tunnel up, `http://localhost:<port>` usually works; if it doesn't, use `http://localhost.lambdatest.com:<port>` or the machine's private IP. Never `10.0.2.2` (that only exists inside a local emulator).
