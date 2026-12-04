# Applitools Eyes to SmartUI mapping

Eyes side: checked against `@applitools/eyes-playwright` 1.55.2 (its type definitions and built code) and the public package registries, 4 Dec 2026. SmartUI side: checked against the SmartUI CLI source (4.1.83); the fuller SmartUI reference is [smartui-target.md](smartui-target.md).

Contents
1. Fingerprints
2. Credentials, app, test and batch
3. Lifecycle: runner, open, check, close
4. What is captured: targets
5. How it is compared: match levels and regions
6. Browsers and viewports: the Ultrafast Grid
7. Configuration and environment variables
8. Per framework and language
9. Gaps
10. Review, baselines, branches
11. MCP tools

## 1. Fingerprints

Any of these means the repo uses Applitools Eyes.

| Where | Look for |
|---|---|
| npm | `@applitools/eyes-playwright`, `@applitools/eyes-cypress`, `@applitools/eyes-selenium`, `@applitools/eyes-webdriverio`, `@applitools/eyes-puppeteer`, `@applitools/eyes-testcafe`, `@applitools/eyes-nightwatch`, `@applitools/eyes-storybook`, `@applitools/eyes-images` |
| Maven / Gradle | `com.applitools:eyes-selenium-java5`, `eyes-playwright-java5`, `eyes-appium-java5`, `eyes-images-java5` |
| PyPI | `eyes-selenium`, `eyes-playwright`, `eyes-robotframework`, `eyes-images` |
| NuGet | `Eyes.Selenium4`, `Eyes.Selenium`, `Eyes.Playwright`, `Eyes.Appium`, `Eyes.Images` |
| RubyGems | `eyes_selenium`, `eyes_capybara`, `eyes_appium`, `eyes_images` |
| Code | `Eyes`, `Target`, `Configuration`, `BatchInfo`, `VisualGridRunner`, `ClassicRunner`, `eyes.open`, `eyes.check`, `eyes.checkWindow`, `eyes.close`, `eyes.closeAsync`, `getAllTestResults`, `cy.eyesOpen`, `cy.eyesCheckWindow`, `cy.eyesClose`, `eyesConfig` |
| Files | `applitools.config.js`, an `eyesConfig` block in `playwright.config`, `eyes-setup` in package scripts |
| CLI | `npx eyes-storybook`, `npx eyes-setup` |
| Environment | any `APPLITOOLS_*` variable, most often `APPLITOOLS_API_KEY` |

## 2. Credentials, app, test and batch

| Applitools | SmartUI | Notes |
|---|---|---|
| `APPLITOOLS_API_KEY`, `setApiKey` | `LT_USERNAME` and `LT_ACCESS_KEY` | Set in the shell or CI secrets. Never ask for them in chat or write them to a file. |
| App name (`setAppName`, the second argument of `eyes.open`) | The SmartUI project: `PROJECT_NAME` | A new name creates the project. A `PROJECT_TOKEN` from the dashboard works for a project that exists. |
| Test name (third argument of `eyes.open`) plus the checkpoint name | The snapshot name | See the naming rule below. |
| Batch (`BatchInfo`, `APPLITOOLS_BATCH_NAME`, `APPLITOOLS_BATCH_ID`) | The build: `--buildName <name>` | One `smartui exec` run is one build. There is nothing to close. |
| `APPLITOOLS_SERVER_URL` (private cloud) | No equivalent | SmartUI is one service. Remove it. |

**Naming rule.** Eyes identifies a checkpoint by app, test, and step, so two tests may both have a step named "Home". SmartUI identifies a screenshot by its name alone within the project. Give every snapshot a name that is unique across the suite and does not change between runs, such as `Checkout - payment form`. A name that contains a date, a counter or a random id is a new screenshot on every run and never gets compared.

## 3. Lifecycle: runner, open, check, close

| Applitools | SmartUI |
|---|---|
| `new VisualGridRunner(...)`, `new ClassicRunner()` | Delete. The CLI started by `smartui exec` does this job. |
| `new Eyes(runner)`, `eyes.setConfiguration(config)` | Delete. |
| `await eyes.open(driver, appName, testName, viewport)` | Delete. If it set the viewport, set it on the browser or page instead. |
| `await eyes.check(name, Target...)`, `eyes.checkWindow(name)` | `await smartuiSnapshot(driver, name, options)` |
| `await eyes.close()`, `closeAsync()`, `abort()`, `abortIfNotClosed()` | Delete. |
| `await runner.getAllTestResults()` and the test failing on differences | `smartui exec --fetch-results [file]` writes the comparison results; the `sync: true` snapshot option waits for one screenshot's result. By default a visual difference does not fail the test run; it is reviewed in SmartUI. |
| `setIsDisabled(true)`, `APPLITOOLS_IS_DISABLED` | Run the tests without `smartui exec`, with the snapshot call guarded by your own switch. Outside `smartui exec` the call fails with "Cannot find SmartUI server." |

Before, with the Ultrafast Grid:

```javascript
import { BatchInfo, BrowserType, Configuration, Eyes, Target, VisualGridRunner } from '@applitools/eyes-playwright';

const runner = new VisualGridRunner({ testConcurrency: 5 });
const config = new Configuration();
config.setAppName('shop-web');
config.setBatch(new BatchInfo({ name: 'release-42' }));
config.addBrowser(1280, 800, BrowserType.CHROME);
config.addBrowser(1280, 800, BrowserType.FIREFOX);

const eyes = new Eyes(runner);
eyes.setConfiguration(config);
await eyes.open(page, 'shop-web', 'Checkout');
await eyes.check('payment form', Target.window().fully());
await eyes.closeAsync();
await runner.getAllTestResults();
```

After:

```javascript
import { smartuiSnapshot } from '@lambdatest/playwright-driver';

await smartuiSnapshot(page, 'Checkout - payment form');
```

```json
{ "web": { "browsers": ["chrome", "firefox"], "viewports": [[1280, 800]] } }
```

```bash
PROJECT_NAME='shop-web' npx smartui --config .smartui.json exec --buildName release-42 -- npx playwright test
```

## 4. What is captured: targets

| Applitools | SmartUI |
|---|---|
| `Target.window()` | `smartuiSnapshot(driver, name)` |
| `Target.window().fully()`, `setForceFullPageScreenshot(true)` | The snapshot call. For mobile devices, full page or viewport is set with `mobile.fullPage`. Check the capture height on the first build. |
| `Target.region(selector)`, `checkRegion`, `checkElement` | `element` in the snapshot options: `{ element: { cssSelector: '#checkout' } }`. One of `id`, `class`, `cssSelector`, `xpath`. |
| `Target.frame(...)`, `checkFrame` | No direct equivalent. Snapshot the frame's own page, or the parent page. |
| `.withName(name)` | The snapshot name. |
| `.waitBeforeCapture(ms)`, `setWaitBeforeCapture` | `waitForTimeout` (up to 30000 ms) or `waitForPageRender` (up to 300000 ms) in `.smartui.json`. |
| `.lazyLoad(...)` | `lazyLoadConfiguration` in `.smartui.json`. |
| `.beforeRenderScreenshotHook(script)`, hiding elements with a script | `customCSS` in `.smartui.json` for CSS; do DOM changes in the test before the snapshot call. |
| `.layoutBreakpoints(...)` | Not needed as a setting. List the widths you want in `viewports`. |
| `.scrollRootElement(...)`, `setStitchMode`, `setHideScrollbars`, `setHideCaret` | No equivalent settings. Delete them. |
| `.sendDom()`, `.useDom()`, `.enablePatterns()` | Delete. SmartUI SDK snapshots always capture the page structure. |
| `checkImage`, `@applitools/eyes-images` | `npx smartui upload <directory>` for a folder of images. |

## 5. How it is compared: match levels and regions

Applitools compares with a match level per test, per checkpoint or per region. SmartUI compares pixels by default and offers a smaller set of switches.

| Applitools | SmartUI | Notes |
|---|---|---|
| `MatchLevel.Strict` (the Eyes default) | The default comparison | SmartUI's default is a pixel comparison, which is stricter than Eyes Strict. Expect more differences on the first changed build; see `smartIgnore` below. |
| `MatchLevel.Exact` | The default comparison | |
| `MatchLevel.Layout`, `.layout()` | `ignoreType: ['layout']` in the snapshot options | Compares page layout, not content. |
| `MatchLevel.IgnoreColors` (formerly Content), `.ignoreColors()` | A project setting in the SmartUI dashboard | No snapshot option. List it as a manual step. |
| `MatchLevel.Dynamic`, `.dynamic()`, `dynamicRegion` | `ignoreDOM` on the elements that change | Eyes checks that a dynamic value keeps its pattern; SmartUI stops comparing the element. |
| `.ignoreDisplacements()`, `setIgnoreDisplacements(true)` | `"smartIgnore": true` in `.smartui.json` | Content that only moved because something above it changed is not flagged. |
| `.ignoreRegion(selector)`, `.ignoreRegions(...)` | `ignoreDOM: { cssSelector: ['...'] }` in the snapshot options | Also takes `id`, `class`, `xpath` lists. |
| `.ignoreRegion({ left, top, width, height })` (coordinates) | An ignore region drawn on the screenshot in SmartUI | Prefer converting to a selector with `ignoreDOM`. |
| `.layoutRegion(...)`, `.strictRegion(...)`, `.contentRegion(...)` (a different match level for part of the page) | No per-region match level | Closest: `selectDOM` to compare only some elements, or `ignoreDOM` to leave some out. A gap when the page needs mixed levels. |
| `.floatingRegion(...)` | No equivalent | `smartIgnore` covers content that shifts; otherwise a gap. |
| `.ignoreCaret()`, `setIgnoreCaret` | Nothing to set | |
| `.accessibilityRegion(...)`, `setAccessibilityValidation` | Not part of SmartUI | TestMu AI has a separate accessibility product. Gap for this migration. |
| `setMatchTimeout`, `.timeout(ms)` | Nothing to set | SmartUI captures once; wait in the test for the state you want. |

```javascript
// Eyes
await eyes.check('Account', Target.window().fully().ignoreRegions('#last-updated', '.ad-slot').layoutRegions('#feed'));

// SmartUI
await smartuiSnapshot(page, 'Account', {
  ignoreDOM: { id: ['last-updated'], class: ['ad-slot'], cssSelector: ['#feed'] },
});
// TODO(testmu-migration): #feed was a layout region in Eyes; SmartUI has no per-region match level, so it is ignored here.
```

## 6. Browsers and viewports: the Ultrafast Grid

| Applitools | SmartUI `.smartui.json` |
|---|---|
| `config.addBrowser(width, height, BrowserType.CHROME)`, `setBrowsersInfo([...])`, `browser: [...]` in `applitools.config.js` | `web.browsers` and `web.viewports`. Every browser is rendered at every viewport, so list the union. |
| `BrowserType.CHROME`, `FIREFOX`, `SAFARI`, `EDGE_CHROMIUM` | `chrome`, `firefox`, `safari`, `edge` |
| `..._ONE_VERSION_BACK`, `..._TWO_VERSIONS_BACK`, `IE_11`, `EDGE_LEGACY` | No equivalent: the current version of each browser is used. List as a gap. |
| A viewport `width, height` per browser | `viewports` is shared by all browsers, at most 5, each `[width]` or `[width, height]`. Different sizes per browser: `customViewports`. |
| `addDeviceEmulation(DeviceName....)`, `chromeEmulationInfo`, `iosDeviceInfo` | `mobile.devices` in `.smartui.json`, by device name. |
| `testConcurrency`, `APPLITOOLS_CONCURRENCY` | Nothing to set. |
| The Classic runner (screenshots taken by the local browser) | The same SDK mode. SmartUI renders the snapshot in its own browsers either way. |

## 7. Configuration and environment variables

| Applitools | SmartUI |
|---|---|
| `applitools.config.js`, `eyesConfig` in `playwright.config`, `Configuration` setters | `.smartui.json` (create with `npx smartui config:create .smartui.json`) |
| `appName` | `PROJECT_NAME` |
| `batchName`, `APPLITOOLS_BATCH_NAME`, `APPLITOOLS_BATCH_ID`, `APPLITOOLS_BATCH_SEQUENCE_NAME` | `--buildName` |
| `APPLITOOLS_DONT_CLOSE_BATCHES`, `dontCloseBatches`, batch-close calls | Delete. |
| `branchName`, `APPLITOOLS_BRANCH` | `CURRENT_BRANCH`; read from Git by default |
| `parentBranchName`, `baselineBranchName`, `APPLITOOLS_PARENT_BRANCH`, `APPLITOOLS_BASELINE_BRANCH` | `BASELINE_BRANCH`, or the baseline branch in the project settings |
| `baselineEnvName`, `environmentName` | No equivalent. A screenshot's baseline is the same name on the same browser and viewport. |
| `saveNewTests`, `saveFailedTests`, `saveDiffs` | No equivalent. A new screenshot appears as new and is approved once. |
| `proxy`, `APPLITOOLS_PROXY`, `APPLITOOLS_PROXY_URL` | `HTTP_PROXY` / `HTTPS_PROXY` |
| `APPLITOOLS_SHOW_LOGS`, `APPLITOOLS_LOG_DIR`, `showLogs` | `LT_SDK_DEBUG=true` |
| `failTestsOnDiff` (Playwright fixture), `failCypressOnDiff` | `--fetch-results` and your own check of the file, or the `sync` snapshot option |

## 8. Per framework and language

The SmartUI package and call for each framework and language are in [smartui-target.md](smartui-target.md) §3. The Eyes side:

| Framework | Eyes package | Eyes checkpoint |
|---|---|---|
| Playwright JS/TS | `@applitools/eyes-playwright` | `eyes.check(name, Target...)`; with the fixture (`@applitools/eyes-playwright/fixture`), `eyes.check(name, settings)` inside a test and `eyesConfig` in the config |
| Cypress | `@applitools/eyes-cypress` | `cy.eyesOpen({ appName, testName })`, `cy.eyesCheckWindow(...)`, `cy.eyesClose()`; plugin and support-file lines added by `npx eyes-setup` |
| Selenium JS | `@applitools/eyes-selenium` | `eyes.check(name, Target...)` |
| WebdriverIO | `@applitools/eyes-webdriverio` | `eyes.check(name, Target...)`, or the Eyes service's `browser.eyes*` commands |
| Puppeteer | `@applitools/eyes-puppeteer` | `eyes.check(name, Target...)` |
| TestCafe | `@applitools/eyes-testcafe` | `eyes.checkWindow(...)` |
| Storybook | `@applitools/eyes-storybook`, `npx eyes-storybook` | Every story is a checkpoint |
| Selenium / Playwright / Appium Java | `com.applitools:eyes-selenium-java5`, `eyes-playwright-java5`, `eyes-appium-java5` | `eyes.check(Target.window().fully().withName(name))` |
| Python | `eyes-selenium`, `eyes-playwright`, `eyes-robotframework` | `eyes.check(name, Target.window())`; Robot Framework `Eyes Check Window` |
| C# | `Eyes.Selenium4`, `Eyes.Playwright`, `Eyes.Appium` | `eyes.Check(name, Target.Window())` |
| Ruby | `eyes_selenium`, `eyes_capybara`, `eyes_appium` | `eyes.check(name, Applitools::Selenium::Target.window)` |

Cypress, before and after:

```javascript
// Eyes
cy.eyesOpen({ appName: 'shop-web', testName: 'Checkout' });
cy.eyesCheckWindow({ tag: 'payment form', fully: true });
cy.eyesClose();

// SmartUI: cypress/support/e2e.js has `import '@lambdatest/cypress-driver';`
cy.smartuiSnapshot('Checkout - payment form');
```

Also remove the Eyes plugin line from `cypress.config.js` and the `import '@applitools/eyes-cypress/commands'` line from the support file.

Storybook: `@applitools/eyes-storybook` becomes `@lambdatest/smartui-storybook`, a separate package from the CLI: `npx smartui storybook <url or static directory> --config .smartui-storybook.json`.

Native apps (`eyes-appium`): use hooks mode on the TestMu AI Real Device Cloud, `smartui.takeScreenshot=<name>` with the `smartUI.project` capability.

## 9. Gaps

Say each of these in the migration summary when the repo uses it.

| Eyes feature | Status in SmartUI |
|---|---|
| A different match level for a region (`layoutRegion`, `strictRegion`, `contentRegion`) | No per-region level. Use `ignoreDOM` or `selectDOM`. |
| `floatingRegion` | No equivalent. `smartIgnore` covers shifted content. |
| `MatchLevel.IgnoreColors` in code | A project setting, not a snapshot option. |
| `MatchLevel.Dynamic` pattern checks | `ignoreDOM` stops comparing the element; it does not check the pattern. |
| Older browser versions and IE on the Ultrafast Grid | Current versions of Chrome, Firefox, Safari and Edge only. |
| `baselineEnvName` (one baseline shared across environments) | A baseline belongs to a name, browser and viewport. |
| `eyes.extractText`, visual locators | Not part of SmartUI. |
| Accessibility validation | A separate TestMu AI product. |
| Eyes Execution Cloud, self-healing | Not part of this migration; the TestMu AI grid is covered by the grid migration skills. |
| Baselines, branches and review history | Do not transfer. The first SmartUI build is the baseline. |
| The test failing on a visual difference by default | SmartUI does not fail the run by default; see §3. |

## 10. Review, baselines, branches

| Applitools Test Manager | SmartUI |
|---|---|
| Accept a difference | Approve the screenshot. An approved screenshot can be moved to the baseline. |
| Reject a difference | Reject the screenshot. |
| Save the batch | Nothing to save: approve and reject apply at once. |
| Ignore, layout or strict region drawn in the Test Manager | An ignore or select region on the screenshot, or `ignoreDOM` / `selectDOM` in code. |
| Baseline per branch, merge branches | A baseline branch (`BASELINE_BRANCH` or the project setting); `smartui merge branch` and `merge build`. |
| A new test is saved as its own baseline | A new screenshot shows as new until approved. |

## 11. MCP tools

If the repo's agent setup uses the Applitools MCP server, the SmartUI MCP server has a matching tool for each job. Use these names only when a tool of that name is available.

| Applitools MCP | SmartUI MCP |
|---|---|
| `eyes_inspect_sessions` | `smartui_list_projects`, `smartui_get_build` |
| `eyes_inspect_steps` | `smartui_list_screenshots` |
| `eyes_inspect_changed_areas` | `smartui_get_diff_areas` |
| `eyes_inspect_dom_diff`, `eyes_inspect_evidence` | `smartui_get_dom_changes`, `smartui_get_change_evidence` |
| `eyes_inspect_dom`, `eyes_inspect_dom_search` | `smartui_get_dom` |
| `eyes_inspect_image`, `eyes_inspect_image_diff` | `smartui_get_crops` |
| `eyes_inspect_history` | `smartui_get_screenshot_history` |
| `eyes_inspect_regions` | `smartui_get_screenshot_regions` |
| `eyes_review_progress`, `eyes_review_diff_report`, `eyes_review_end` | `smartui_get_review_next`, `smartui_submit_review_finding`, `smartui_finish_review` |
| `eyes_resolve_checkpoint`, `eyes_resolve_save` | `smartui_set_screenshot_status` (applies at once; there is no separate save) |
| `eyes_resolve_regions` | `smartui_propose_regions`, `smartui_edit_region` |
| `eyes_setup_project`, `eyes_setup_ufg`, `eyes_add_checkpoints_to_test` | `smartui_get_setup_guide`, `smartui_create_project` |
