---
name: smartui-skill
description: >
  Sets up SmartUI visual regression testing on TestMu AI cloud and adds
  snapshots to existing tests: what to install, the browser and viewport
  config, where the snapshot call goes, and the command that runs it. Works
  with Playwright, Selenium, Cypress, Puppeteer, WebdriverIO, or a plain list
  of URLs with no test code. Use when user mentions "SmartUI",
  "visual regression", "screenshot comparison", "visual testing". Triggers on:
  "SmartUI", "visual regression", "screenshot comparison", "pixel diff",
  "visual testing LambdaTest", "add a snapshot", "set up SmartUI".
languages:
  - JavaScript
  - TypeScript
  - Java
category: visual-testing
license: MIT
metadata:
  author: TestMu AI
  version: "1.1"
---

# SmartUI Visual Regression Skill

## Setup in four steps

Every path is the same four steps. Only the driver package, the snapshot call
and the test command change with the framework.

| Step | What | Command or file |
|------|------|-----------------|
| 1. Install | The CLI, plus the driver for the framework | `npm install --save-dev @lambdatest/smartui-cli <driver>` |
| 2. Configure | Browsers and viewports | `npx smartui config:create .smartui.json` |
| 3. Add snapshots | One call per page state to compare | see the table below |
| 4. Run | Wrap the usual test command | `npx smartui --config .smartui.json exec -- <test command>` |

If a tool named `smartui_get_setup_guide` is available (the SmartUI MCP
server), call it with the framework first. It returns these steps filled in
for that framework.

### 1. Install: the driver for each framework

| Framework | Driver package | Test command |
|-----------|----------------|--------------|
| Playwright | `@lambdatest/playwright-driver` | `npx playwright test` |
| Selenium (JavaScript) | `@lambdatest/selenium-driver` | `node test.js` |
| Cypress | `@lambdatest/cypress-driver` | `npx cypress run` |
| Puppeteer | `@lambdatest/puppeteer-driver` | `node test.js` |
| WebdriverIO | `@lambdatest/wdio-driver` | `npx wdio run wdio.conf.js` |
| List of URLs, no test code | none | `capture urls.json` (see below) |

```bash
npm install --save-dev @lambdatest/smartui-cli @lambdatest/playwright-driver
```

`smartuiSnapshot` comes from the driver package, not from
`@lambdatest/smartui-cli`.

Cypress: use Cypress 10 to 15. With Cypress 16 the driver's snapshot call
fails with "Cypress.env() was removed"; pin `cypress@15` until a newer driver
is published.

### 2. Configure: .smartui.json

```bash
npx smartui config:create .smartui.json
```

```json
{
  "web": {
    "browsers": ["chrome", "firefox"],
    "viewports": [[1920], [1366], [375]]
  }
}
```

- `browsers`: `chrome`, `firefox`, `safari`, `edge`.
- `viewports`: up to 5, each as `[width]` or `[width, height]`.
- `waitForPageRender` (up to 300000) and `waitForTimeout` (up to 30000), in
  milliseconds at the top level, delay the capture for pages that render late.
- Add `"smartIgnore": true` at the top level to stop content that only moved
  (pushed down by a new banner, for example) from being flagged as a change.
- Commit the file. Changing browsers or viewports later changes which
  screenshots a build has.

### 3. Add snapshots

One call per page state, placed where the page is ready. The name identifies
the screenshot across builds, so keep it stable and unique.

**Playwright**

```javascript
const { smartuiSnapshot } = require('@lambdatest/playwright-driver');

await page.goto('https://example.com/pricing');
await smartuiSnapshot(page, 'Pricing');
```

**Selenium (JavaScript)**

```javascript
const { smartuiSnapshot } = require('@lambdatest/selenium-driver');

await driver.get('https://example.com/pricing');
await smartuiSnapshot(driver, 'Pricing');
```

**Cypress**

```javascript
// cypress/support/e2e.js
import '@lambdatest/cypress-driver';

// in a test
cy.visit('https://example.com/pricing');
cy.smartuiSnapshot('Pricing');
```

**Puppeteer**

```javascript
const { smartuiSnapshot } = require('@lambdatest/puppeteer-driver');

await page.goto('https://example.com/pricing');
await smartuiSnapshot(page, 'Pricing');
```

**WebdriverIO**

```javascript
const { smartuiSnapshot } = require('@lambdatest/wdio-driver');

await browser.url('https://example.com/pricing');
await smartuiSnapshot(browser, 'Pricing');
```

Each call takes an optional options object last. To leave an element out of
the comparison (a timestamp, an ad, a balance), pass `ignoreDOM`; to compare
only some elements, pass `selectDOM`. Both take `id`, `class`, `cssSelector`
or `xpath` lists:

```javascript
await smartuiSnapshot(page, 'Account', {
  ignoreDOM: { id: ['last-updated'], class: ['ad-slot'] },
});
```

### 4. Run

```bash
PROJECT_NAME='shop-web' npx smartui --config .smartui.json exec -- npx playwright test
```

- `PROJECT_NAME` names the SmartUI project. A new name creates the project.
- `LT_USERNAME` and `LT_ACCESS_KEY` must be set in the shell or in CI secrets.
  Never ask the user for them in chat and never write them into a file.
- A `PROJECT_TOKEN` from the SmartUI dashboard works in place of
  `PROJECT_NAME` for a project that already exists.
- The first build of a project becomes its baseline, so it shows no changes.
  Run again after a change to see a comparison.

### No test code: a list of URLs

```bash
npm install --save-dev @lambdatest/smartui-cli
npx smartui config:create .smartui.json
npx smartui config:create-web-static urls.json
PROJECT_NAME='shop-web' npx smartui --config .smartui.json capture urls.json
```

```json
[
  { "name": "Pricing", "url": "https://example.com/pricing" },
  { "name": "Login", "url": "https://example.com/login", "waitForTimeout": 1000 }
]
```

The CLI opens each URL itself. `waitForTimeout` is optional, in milliseconds.

### Storybook

Storybook uses a separate package, `@lambdatest/smartui-storybook`, not the CLI above. Both install a `smartui`
command, so keep them out of the same global install.

```bash
npm install --save-dev @lambdatest/smartui-storybook
npx smartui storybook http://localhost:6006 --config .smartui-storybook.json
```

## Tests that already run on the TestMu AI grid

When the browser session itself runs on the cloud grid, a screenshot can be
taken from inside the session, with no CLI and no driver package:

```java
// Selenium, session on the cloud grid
((JavascriptExecutor) driver).executeScript("smartui.takeScreenshot=Login Page");
```

```java
HashMap<String, Object> ltOptions = new HashMap<>();
ltOptions.put("user", System.getenv("LT_USERNAME"));
ltOptions.put("accessKey", System.getenv("LT_ACCESS_KEY"));
ltOptions.put("build", "SmartUI Build");
ltOptions.put("smartUI.project", "My SmartUI Project");
ChromeOptions options = new ChromeOptions();
options.setCapability("LT:Options", ltOptions);
WebDriver driver = new RemoteWebDriver(
    new URL("https://hub.lambdatest.com/wd/hub"), options);
```

Use this path only for tests already pointed at the grid. For local browsers,
use the CLI steps above.

## Reading the result

1. The first run of a project creates the baseline.
2. Later runs are compared against it.
3. Differences are shown per screenshot in the SmartUI dashboard.
4. Approve a change to accept it, or reject it to mark it as a bug.
5. An approved screenshot can be moved to the baseline, so later builds
   compare against it.

If SmartUI MCP tools (`smartui_*`) are available, use them to read the build
without the dashboard: find the project and its latest build, list the
screenshots, and read what changed on each. Ask the user before approving,
rejecting or adding an ignore region.

## Anti-Patterns

| Bad | Good | Why |
|-----|------|-----|
| Importing `smartuiSnapshot` from the CLI package | Import it from the driver package | The CLI package does not export it |
| Running the tests without `npx smartui exec --` | Wrap the test command | Snapshots are only uploaded through the CLI |
| Snapshot names with a date or a counter | Stable names | A new name is a new screenshot with no baseline |
| No viewport config | A few widths in `.smartui.json` | Responsive issues |
| Snapshot before the page is ready | Wait for the element that matters, then snapshot | Incomplete screenshots |
| Screenshot everything | Key pages and components | Less noise to review |
| Leaving a timestamp or an ad in the comparison | `ignoreDOM` on that element | It fails every build |
| Credentials in a file or in chat | Shell environment or CI secrets | They are account keys |

## Quick Reference

| Task | Command |
|------|---------|
| Install | `npm install --save-dev @lambdatest/smartui-cli <driver>` |
| Create config | `npx smartui config:create .smartui.json` |
| Run tests | `npx smartui --config .smartui.json exec -- <test command>` |
| URL list template | `npx smartui config:create-web-static urls.json` |
| Capture URLs | `npx smartui --config .smartui.json capture urls.json` |
| Storybook | `npx smartui storybook <url>` |
| Dashboard | `https://smartui.lambdatest.com` |

## Deep Patterns

For advanced patterns, debugging guides, CI/CD integration, and best practices,
see `reference/playbook.md`.
