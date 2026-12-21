# Cypress on the TestMu AI grid

Cypress runs through `lambdatest-cypress-cli`: it zips the project, installs the npm dependencies you list on the cloud machines, runs the specs on the browsers you choose and reports per spec. No test code changes.

Docs: https://www.testmuai.com/support/docs/getting-started-with-cypress-testing/ and https://www.testmuai.com/support/docs/cypress-cli-commands/

## 1. Install and init

```bash
npm install -g lambdatest-cypress-cli      # or npx lambdatest-cypress-cli ...
lambdatest-cypress init --cv=10            # Cypress 10 and later (cypress.config.*)
lambdatest-cypress init                    # Cypress 9 and earlier (cypress.json)
```

`detect-web.mjs` reports the Cypress version and whether the project still uses `cypress.json`.

## 2. lambdatest-config.json

```json
{
  "browsers": [
    { "browser": "Chrome", "platform": "Windows 11", "versions": ["latest"] },
    { "browser": "MicrosoftEdge", "platform": "Windows 11", "versions": ["latest"] }
  ],
  "run_settings": {
    "cypress_config_file": "cypress.config.js",
    "build_name": "cypress first cloud run",
    "parallels": 2,
    "specs": "./cypress/e2e/**/*.cy.js",
    "ignore_files": "",
    "network": false,
    "headless": false,
    "npm_dependencies": {
      "cypress": "13.15.0"
    }
  },
  "tunnel_settings": {
    "tunnel": false,
    "tunnel_name": null
  }
}
```

- **Credentials:** the CLI reads them in this order: CLI arguments > `lambdatest_auth` in this file > `LT_USERNAME` / `LT_ACCESS_KEY`. Delete the `lambdatest_auth` block that `init` writes, so the environment variables are used and no key lands in git.
- `npm_dependencies` must list **every package the specs import** (plugins, `@testing-library/cypress`, `cypress-real-events`, ...), with the exact Cypress version from `package.json`. A missing package is the most common first-run failure.
- `specs`: a glob, a folder or a comma-separated list. Narrow it for the smoke run.
- Browsers: `Chrome`, `MicrosoftEdge`, `Firefox`, `Webkit`; platforms like `Windows 11`, `Windows 10`, `macOS Sequoia`. Electron (Cypress's default) is not offered: use Chrome.
- `parallels`: spec files run in parallel, up to the account's concurrency.
- `cypress.env.json` or `--envs` passes environment values.

## 3. Run

```bash
lambdatest-cypress run --specs ./cypress/e2e/login.cy.js --sync=true       # smoke run
lambdatest-cypress run --sync=true                                          # full run from the config
```

Useful flags: `--bn` build name, `-p` parallels, `--brs "Windows 11:Chrome:latest"` browsers, `--envs "KEY=value"`, `--tun true --tname <name>` tunnel, `--autostart true` let the CLI start the tunnel, `--eof true` exit with code 1 on failure (for CI), `--net true` network logs, `--geo FR`.

`--sync=true` keeps the command waiting for the results and prints a summary, which is what CI and you need. `lambdatest-cypress build-info --id <build id>` shows a build's status later; `build-stop --id <session id>` stops a run (ask first); `generate-report` builds a session report.

## 4. Local app

For `baseUrl: http://localhost:3000`, set `"tunnel_settings": { "tunnel": true, "tunnel_name": "<name>" }` with a tunnel running, or pass `--tun true --tname <name> --autostart true` and let the CLI start one.

## Gotchas

- Private npm registry or scoped packages: see https://www.testmuai.com/support/docs/private-dependencies-cypress/
- Big repos upload slowly: add `node_modules`, videos, screenshots and build output to `ignore_files`.
- Tests that read local files outside the project folder fail on the cloud: keep fixtures inside the repo.
- `cy.visit` to `localhost` without the tunnel: `ECONNREFUSED` in the command log.
- For very large suites, Cypress on HyperExecute is faster (`hyperexecute.md`).
