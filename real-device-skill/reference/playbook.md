# Playbook: real-device runs end to end

Three worked sessions, a CI template and the debugging checklist. Commands assume `S="<skill dir>/scripts/lt.mjs"`.

## Example 1: an Espresso module, first run

User: "Run our Android UI tests on a couple of real phones."

1. `node "$S" check` → Credentials OK, concurrency max 5.
2. `node "<skill dir>/scripts/detect.mjs" .` → route `espresso` (`app/src/androidTest`), no artifacts, `localhostReferences: app/src/debug/res/values/config.xml`.
3. Ask: "Your debug build calls `http://10.0.2.2:8080`. Is the staging API reachable from the internet, or should I build against staging?" User: "use the staging flavor, it's public."
4. `./gradlew assembleStagingDebug assembleStagingDebugAndroidTest`.
5. Upload both with `--type espresso-android`; note `lt://APP_A`, `lt://APP_T`.
6. `node "$S" devices --os android --grep pixel` → offer `Pixel 8-14` and `Galaxy S24-14`.
7. Dry run, run card, yes, then `node "$S" run espresso --app lt://APP_A --suite lt://APP_T --device "Pixel 8-14" --device "Galaxy S24-14" --build "staging first run" --set singleRunnerInvocation=true`.
8. Poll `node "$S" build <id> --framework` until done; result card; one failure classified as a test bug (fixed sleep) with the video link.

## Example 2: a Python Appium suite

User: "Our pytest Appium tests run against a local emulator. Get them on a real Galaxy and iPhone."

1. Detect → route `appium` (`requirements.txt`, `conftest.py` building `webdriver.Remote("http://127.0.0.1:4723")`).
2. Upload both apps with `upload-app`.
3. Change only `conftest.py`: when `TESTMU=1`, use the hub URL and `LT:Options` from `appium.md`; keep the local branch.
4. Add status reporting from the real outcome:

```python
# conftest.py
import pytest

@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    outcome = yield
    rep = outcome.get_result()
    if rep.when == "call" and "driver" in item.funcargs:
        status = "passed" if rep.passed else "failed"
        item.funcargs["driver"].execute_script(f"lambda-status={status}")
```

5. Run card, then `TESTMU=1 LT_APP=lt://APP_A LT_DEVICE="Galaxy S24" LT_OS=14 pytest -n 2` (and the iOS pair).
6. Results through `lt.mjs sessions --build <id>`.

## Example 3: mobile web with Playwright

User: "Does our checkout page work on a real iPhone?"

1. Detect → `playwright.config.ts`, `@playwright/test`.
2. Offer the Playwright Node SDK (no code change). `npm i -D @lambdatest/playwright-node-sdk && npx playwright-node-sdk --init`, set one iOS and one Android platform as the template shows, `isRealMobile: true`.
3. The site is on `localhost:3000`: enable the tunnel in `lambdatest.yml`.
4. Run card, then `npx playwright-node-sdk playwright test tests/checkout.spec.ts`.

## CI: GitHub Actions (Espresso)

```yaml
name: real-device-tests
on: [workflow_dispatch, pull_request]
jobs:
  espresso:
    runs-on: ubuntu-latest
    env:
      LT_USERNAME: ${{ secrets.LT_USERNAME }}
      LT_ACCESS_KEY: ${{ secrets.LT_ACCESS_KEY }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: "17" }
      - uses: actions/setup-node@v4
        with: { node-version: "20" }
      - run: ./gradlew assembleDebug assembleDebugAndroidTest
      - name: Upload and run on TestMu AI real devices
        run: |
          S=.github/testmu/lt.mjs   # copy of <skill dir>/scripts/lt.mjs committed to the repo
          APP=$(node $S upload-framework app/build/outputs/apk/debug/app-debug.apk --type espresso-android | sed -n 's/^UPLOADED: //p')
          SUITE=$(node $S upload-framework app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk --type espresso-android | sed -n 's/^UPLOADED: //p')
          node $S run espresso --app "$APP" --suite "$SUITE" --device "Pixel 8-14" --build "PR ${{ github.event.number }}"
```

For Appium suites, CI only needs the two secrets, the `upload-app` step, and the test command with the cloud switch on.

## Debugging checklist

Work down the list; most first-run failures are in the first five.

| # | Check | How |
|---|-------|-----|
| 1 | Credentials load in the shell that runs the tests | `node "$S" check` |
| 2 | Right upload API for the route | Appium → `upload-app`; frameworks → `upload-framework --type ...` |
| 3 | Device build, not simulator build (iOS) | `lipo -info` on the binary shows `arm64`; the `.ipa` contains `Payload/<App>.app` |
| 4 | Device name and version exist now | `node "$S" devices --grep <name>` |
| 5 | `isRealMobile: true` and the mobile hub | Capabilities dump in the test log |
| 6 | Backend reachable from the cloud | Public URL, or tunnel up with a matching `tunnelName` |
| 7 | App permissions don't block the flow | `autoGrantPermissions` (Android), `autoAcceptAlerts` (iOS) |
| 8 | Timeouts fit real devices | Raise explicit waits; real devices are slower than a warm emulator |
| 9 | Status reported per test | `lambda-status` or `setTestStatus` |
| 10 | Parallel within the plan | `node "$S" check`; queued tests wait for free slots |
| 11 | Framework suite matches the app | Same variant and signing; same iOS Deployment Target |
| 12 | Flaky only on one device | Re-run on that device and another; compare videos before calling it an app bug |

More: `results-and-debugging.md`.
