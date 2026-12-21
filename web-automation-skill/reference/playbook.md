# Playbook: web suites to the TestMu AI grid

Worked sessions, CI templates and a debugging checklist. `W="<skill dir>/scripts/lt-web.mjs"`, `D="<skill dir>/scripts/detect-web.mjs"`.

## Example 1: Playwright (Node), no code change

User: "Run our Playwright tests on Safari and Edge in the cloud."

1. `node "$W" check` → OK, concurrency 5.
2. `node "$D" .` → `playwright`, node, `@playwright/test 1.53.0`; `localUrls: http://localhost:3000 (playwright.config.ts)`.
3. Path: Playwright Node SDK. `npm i -D @lambdatest/playwright-node-sdk && npx playwright-node-sdk --init`.
4. `lambdatest.yml`: platforms `macOS Sequoia / pw-webkit / latest` and `Windows 11 / MicrosoftEdge / latest`; `tunnel: true` with `tunnel_settings.autostart: true` for `localhost:3000`; build `"safari-edge first run"`.
5. Smoke run card → yes → `npx playwright-node-sdk playwright test tests/login.spec.ts`.
6. Green, so full plan card → yes → `npx playwright-node-sdk playwright test`.
7. `node "$W" builds` → build ID → `sessions --build <id>` → result card.

## Example 2: Selenium Java + TestNG

1. Detect → `selenium`, java, `testng`, `driverCreation: src/test/java/base/BaseTest.java`.
2. Two options for the user: Selenium Java SDK (no code change: `pom.xml`, `testng.xml` listener, `lambdatest.yml`) or a `RemoteWebDriver` branch in `BaseTest`. Default to the SDK.
3. Smoke: `mvn test -Dtest=LoginTest`. Full: `mvn test` with `parallel="methods" thread-count="4"` in `testng.xml`.

## Example 3: Cypress 13

1. Detect → `cypress`, `13.15.0`, `cypress.config.js`.
2. `lambdatest-cypress init --cv=10`; delete `lambdatest_auth`; set browsers, `npm_dependencies` (cypress 13.15.0 plus every plugin in `cypress.config.js` and `support/`), `specs`.
3. Smoke: `lambdatest-cypress run --specs ./cypress/e2e/login.cy.js --sync=true`.
4. Full: `lambdatest-cypress run --sync=true -p 3`.

## Example 4: Python Selenium, many files creating drivers

Detect lists 14 files calling `webdriver.Chrome()`. Don't edit 14 files: add one fixture in `conftest.py` (see `selenium.md`) and replace the direct calls with the fixture only where the user agrees; or, if the tests already share a helper, change only the helper.

## CI templates (GitHub Actions)

Playwright SDK:

```yaml
name: web-tests-testmu
on: [pull_request, workflow_dispatch]
jobs:
  playwright:
    runs-on: ubuntu-latest
    env:
      LT_USERNAME: ${{ secrets.LT_USERNAME }}
      LT_ACCESS_KEY: ${{ secrets.LT_ACCESS_KEY }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: "20" }
      - run: npm ci
      - run: npx playwright-node-sdk playwright test
```

Cypress:

```yaml
      - run: npm ci
      - run: npx lambdatest-cypress-cli run --sync=true --eof true --bn "PR ${{ github.event.number }}"
```

Selenium Java:

```yaml
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: "17" }
      - run: mvn -B test
```

Credentials always come from repository secrets as `LT_USERNAME` / `LT_ACCESS_KEY` env vars; the Playwright SDK, Cypress CLI and Selenium Java SDK all read them, so no key goes in a committed file.

## Debugging checklist

| # | Check | How |
|---|-------|-----|
| 1 | Credentials in the shell or CI job that runs the tests | `node "$W" check` |
| 2 | Right endpoint | Selenium / WDIO `hub.lambdatest.com/wd/hub`; Playwright `cdp.lambdatest.com/playwright` |
| 3 | Capabilities valid | Compare with the capabilities generator |
| 4 | Smoke test green before the matrix | One test, one browser |
| 5 | Site reachable | Public URL, or tunnel with matching name |
| 6 | Status reported per test | Dashboard shows passed / failed |
| 7 | Dependencies on the cloud (Cypress) | `npm_dependencies` complete |
| 8 | Version alignment (Playwright) | `playwrightClientVersion` |
| 9 | Parallel within plan | `node "$W" check` before raising workers |
| 10 | Local runs still work | Run the suite once without the cloud switch |
| 11 | Build names recognisable | Branch / PR number in CI |
| 12 | Flaky only on cloud | Waits, not sleeps; `flaky-test-fixes-skill` |

More: `results-and-debugging.md`.
