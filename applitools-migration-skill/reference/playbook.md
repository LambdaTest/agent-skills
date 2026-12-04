# Applitools to SmartUI migration playbook

Use with [applitools.md](applitools.md) (the mapping) and [smartui-target.md](smartui-target.md) (the SmartUI side).

## Reference files

| File | Holds |
|---|---|
| `applitools.md` | Fingerprints, lifecycle, targets, match levels and regions, Ultrafast Grid, config and environment variables, per-framework calls, gaps, review and MCP tools |
| `smartui-target.md` | SmartUI SDKs per language, `.smartui.json`, snapshot options, CLI commands, environment variables, baselines, CI |

## Migration order

1. Detect Eyes usage and count checkpoints per file.
2. Choose the mode (SDK mode unless tests already run on a cloud grid or are native app tests).
3. Create `.smartui.json` from the Ultrafast Grid browser list.
4. Convert one spec end to end: dependencies, lifecycle, checkpoints, names. Run it under `smartui exec`.
5. Convert the rest, then the package scripts and CI.
6. Remove the Applitools packages, config and secrets.
7. Run the full suite once on the main branch for the baseline, then once more to confirm a clean comparison.

## Debugging table

| # | Problem | Cause | Fix |
|---|---|---|---|
| 1 | "Cannot find SmartUI server" | The tests ran without the CLI | Run them as `npx smartui --config .smartui.json exec -- <test command>` |
| 2 | `smartuiSnapshot is not a function` | Imported from `@lambdatest/smartui-cli` | Import it from the driver package for the framework |
| 3 | Fewer screenshots in SmartUI than checkpoints in Eyes | Two tests used the same step name, so the snapshots share one name | Make names unique across the suite: `<test> - <step>` |
| 4 | Every run shows the screenshot as new | The name holds a date, counter or random id | Use a stable name |
| 5 | The first build shows no differences at all | The first build of a project is its baseline | Expected. Differences appear from the second build |
| 6 | Many more differences than Eyes showed | SmartUI compares pixels by default; Eyes Strict tolerates rendering noise | Add `"smartIgnore": true`, and `ignoreDOM` for values that change every run |
| 7 | A region that was a layout region in Eyes now fails | No per-region match level | `ignoreType: ['layout']` for the whole snapshot, or `ignoreDOM` on that element; note the gap |
| 8 | Dynamic text (dates, balances) fails every build | It was `MatchLevel.Dynamic` or an ignore region drawn in the Test Manager | `ignoreDOM` with its selector |
| 9 | Browsers missing compared with the Ultrafast Grid | Older versions and IE have no equivalent | Keep the current-version browsers; list the rest as a gap |
| 10 | Viewport count rejected | More than 5 viewports | Keep the 5 that matter, or split into two configs and two runs |
| 11 | Build not created; authentication error | `LT_USERNAME` / `LT_ACCESS_KEY` not set, or still only `APPLITOOLS_API_KEY` in CI | Add the two secrets and `PROJECT_NAME` or `PROJECT_TOKEN` |
| 12 | Cypress fails on the snapshot call with "Cypress.env() was removed" | Cypress 16 with the current Cypress driver | Pin `cypress@15` until a newer driver is published |
| 13 | CI no longer fails on a visual change | Eyes threw on differences; SmartUI does not by default | Use `--fetch-results` and check the file, or gate the merge on the SmartUI status check |
| 14 | Images or styles missing in the SmartUI screenshot | The page's resources were not reachable when the snapshot was rendered | Keep the app or dev server running until `smartui exec` finishes; add external hosts to `allowedHostnames` |

## CI/CD integration (GitHub Actions)

```yaml
name: Visual tests
on: [pull_request]
jobs:
  smartui:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npx smartui --config .smartui.json exec --buildName "${{ github.sha }}" -- npx playwright test
        env:
          PROJECT_NAME: shop-web
          LT_USERNAME: ${{ secrets.LT_USERNAME }}
          LT_ACCESS_KEY: ${{ secrets.LT_ACCESS_KEY }}
```

Remove the `APPLITOOLS_API_KEY` secret and any batch-close step once the Eyes run is gone.

## Best practices checklist

1. One SmartUI project per Eyes app name.
2. Snapshot names are unique across the suite and never change between runs.
3. `.smartui.json` is committed; browsers and viewports are the union of the Ultrafast Grid list.
4. No runner, `eyes.open`, `eyes.close` or `getAllTestResults` left in the code.
5. No `@applitools/*` package, `applitools.config.js` or `APPLITOOLS_*` secret left, unless a parallel run period was asked for.
6. Ignore regions that were selectors are `ignoreDOM` in code, not regions drawn by hand.
7. Every Eyes feature with no equivalent is listed in the migration summary and marked `TODO(testmu-migration)`.
8. Credentials come from the environment or CI secrets, never from a file or the chat.
9. The first build was run on the main branch and looked at before it was trusted as the baseline.
10. The team knows that differences already accepted in Applitools need approving once in SmartUI.
