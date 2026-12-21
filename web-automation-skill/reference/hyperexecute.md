# Optional step: scale out on HyperExecute

Offer HyperExecute **after** the suite runs green on the grid, when one of these is true:

- The full run takes more than ~15 minutes, or the suite has hundreds of tests.
- Network round trips dominate (many short commands against a remote browser).
- The user wants auto-split across machines, smart retries, test ordering, or job-level artifacts and reports.

HyperExecute runs the tests **on the same machines as the browsers**, so the test code, its dependencies and the browsers sit together. The suite moves from "my runner talks to remote browsers" to "a YAML job runs my test command in the cloud".

## How it starts

1. Download the CLI for the user's OS (ask first):
   - macOS: https://downloads.lambdatest.com/hyperexecute/darwin/hyperexecute
   - Linux: https://downloads.lambdatest.com/hyperexecute/linux/hyperexecute
   - Windows: https://downloads.lambdatest.com/hyperexecute/windows/hyperexecute.exe
2. Write `hyperexecute.yaml` (version `0.2`). A Playwright starting point:

```yaml
version: "0.2"
runson: linux
autosplit: true
concurrency: 4
pre:
  - npm ci
  - npx playwright install --with-deps
testDiscovery:
  type: raw
  mode: dynamic
  command: find tests -name '*.spec.ts' -o -name '*.spec.js'
testRunnerCommand: npx playwright test $test --reporter=list
framework:
  name: playwright
uploadArtefacts:
  - name: playwright-output
    path: [playwright-report/**, test-results/**]
```

3. Validate, then run after a yes:

```bash
./hyperexecute --user "$LT_USERNAME" --key "$LT_ACCESS_KEY" --config hyperexecute.yaml --validate
./hyperexecute --user "$LT_USERNAME" --key "$LT_ACCESS_KEY" --config hyperexecute.yaml
```

The CLI prints the job link (https://hyperexecute.lambdatest.com/hyperexecute) and streams progress.

## Hand over

For anything past a first job (Cypress, Selenium Java, pytest and WebdriverIO recipes, matrix, caching, retries, CI, artifact triage), load **`hyperexecute-skill`**: it ships validators and per-framework recipes. With the TestMu AI MCP server connected, its HyperExecute tool can also generate the YAML and the runner command and trigger the job.

Docs: https://www.testmuai.com/support/docs/getting-started-with-hyperexecute/ and https://www.testmuai.com/support/docs/hyperexecute-yaml-version0.2/
