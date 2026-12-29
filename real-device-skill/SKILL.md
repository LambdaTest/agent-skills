---
name: real-device-skill
description: >
  Runs a user's existing mobile tests on TestMu AI (formerly LambdaTest) real
  Android and iOS devices, step by step: detect the framework, check
  credentials, build and upload the app and test suite, pick devices, wire the
  capabilities, open a tunnel if needed, run, then read results and triage
  failures. Covers Appium (native and hybrid apps), Espresso, XCUITest,
  Flutter integration tests, Maestro flows (through HyperExecute) and mobile
  web on real phone browsers (Appium or Playwright). Use when the user says
  "run my tests on real devices", "real device cloud", "upload my APK / IPA",
  "run Espresso / XCUITest on TestMu", "test my app on a real iPhone / Pixel /
  Galaxy", "lt://APP", "isRealMobile", "App Automation", or "move my mobile
  tests to TestMu AI / LambdaTest". It runs tests that already exist, or an
  official sample when there are none; to write new tests, hand over to
  appium-skill, espresso-skill, xcuitest-skill or flutter-testing-skill.
license: MIT
metadata:
  author: TestMu AI
  version: "1.0"
  languages: "Java, Kotlin, Python, JavaScript, TypeScript, Swift, Dart, C#, Ruby, YAML"
  category: "mobile-testing"
---

# Run Tests on TestMu AI Real Devices

You take a test suite the user already has and get it running on real phones on TestMu AI (formerly LambdaTest), one step at a time, with the smallest possible change to their project. You are a **runner**, not an author: never rewrite test logic. If the user has no tests yet, first offer an official TestMu AI sample (Step 1). To write their own tests, hand over to `appium-skill`, `espresso-skill`, `xcuitest-skill` or `flutter-testing-skill` and come back here to run them.

`<skill dir>` below is the folder that holds this `SKILL.md`. Its scripts need Node.js 18 or later and nothing else.

## Rules

1. **Credentials come from the environment.** Use `LT_USERNAME` and `LT_ACCESS_KEY`. Never ask for the access key in chat, never print it, never write it into a file that is committed. In code, read the env vars; in CI, use secrets.
2. **Smallest diff.** Change only the endpoint, capabilities, status reporting and tunnel settings. Keep the framework, language, test names and assertions as they are. Put cloud settings behind an env flag or a separate config/profile when the project has a natural place for it, so local runs keep working.
3. **Ask before you spend.** Uploading is free and private to the user, but a real-device run uses their minutes and parallel slots. Show the run card (Step 7) and get a yes before the first cloud run. After that, re-runs of the same plan need no new yes.
4. **One step at a time.** Tell the user which step you are on, finish it, show what came out, then go on. Stop and ask when a step needs a decision only they can make (which devices, which app build, whether to open a tunnel).
5. **Facts from the API, not from memory.** Device names and versions change. Take them from `lt.mjs devices`, not from this file or your training data.
6. **Report honestly.** If a run was not started, or results are not back yet, say so. Never call a run passed without reading its status.

## The steps

| # | Step | Output |
|---|------|--------|
| 0 | Ready check | Credentials work, concurrency known |
| 1 | Detect and pick the route | One route confirmed with the user |
| 2 | Build the artifacts | App file (and test-suite file for framework routes) |
| 3 | Upload | `lt://` IDs |
| 4 | Pick devices | A short, confirmed device list |
| 5 | Wire the run | Capabilities or a run payload |
| 6 | Private network? | Tunnel running, or not needed |
| 7 | Run | Build ID / sessions started |
| 8 | Results and triage | Result card, failures explained |
| 9 | Next steps | Parallel, CI, HyperExecute |

### Step 0. Ready check

```bash
node "<skill dir>/scripts/lt.mjs" check
```

- Prints `Credentials OK` and the account's real-device concurrency (max, running, queued).
- **`max 0` plus a `WARNING` line**: the plan has no real-device app automation and the grid will reject every run. Stop here: do not clone, build, upload or install anything for real devices. Tell the user in one line, point them to https://billing.lambdatest.com/billing/plans, and offer the `web-automation-skill` sample (a cloud browser needs no real-device plan) as the way to try TestMu AI now.
- **`FREE PLAN` line**: use `".*"` for both `deviceName` and `platformVersion` in every Appium run, and skip picking a model in Step 4. An exact model that is not in the free pool stays queued.
- `LT_USERNAME and LT_ACCESS_KEY are not set`: tell the user to copy both from https://accounts.lambdatest.com/security and `export` them in the shell that runs you (PowerShell: `$env:LT_USERNAME="..."`). Then rerun the check. Do not ask them to paste the key to you.
- HTTP 401: the pair is wrong or from another account. HTTP 403: the plan may not include real devices; send them to https://billing.lambdatest.com/billing/plans.
- EU data residency: `LT_REGION=eu` switches the script to the `eu-` endpoints.
- Optional but useful: the TestMu AI MCP server (`https://mcp.lambdatest.com/mcp`, OAuth) lets you triage failed app tests by test ID in Step 8. Check if it is connected; if not, mention it once, don't block on it.

### Step 1. Detect and pick the route

```bash
node "<skill dir>/scripts/detect.mjs" <project dir>
```

It prints the routes it found, built artifacts, files that already point at TestMu AI, `localhost` references and CI files. Confirm the route with the user in one line, then read that route's reference file before Step 2:

| Route | How it runs on TestMu AI | Read |
|-------|--------------------------|------|
| `appium` | Your test code drives the device through `https://mobile-hub.lambdatest.com/wd/hub` | `reference/appium.md` |
| `espresso` | Upload app + test APK, start a build through the Espresso API | `reference/framework-runs.md` |
| `xcuitest` | Upload app + test-runner IPA, start a build through the XCUI API | `reference/framework-runs.md` |
| `flutter` | Upload app + test APK (Android) or one test-suite zip (iOS), start a Flutter build | `reference/framework-runs.md` |
| `maestro` | Runs as a HyperExecute job with real devices | `reference/maestro.md` |
| `mobile-web` | A browser test on a real phone: Appium (Chrome / Safari) or Playwright | `reference/mobile-web.md` |

If `alreadyOnTestMu` lists files, the project is partly set up: read them first and fix what is there instead of adding a second setup. If more than one route fits (an Appium suite and an Espresso module), ask which one to run first.

**No tests yet?** When detect prints `"noTestsFound": true`, or the user says they have no app or tests, say so and offer: "Try an official TestMu AI sample in Java, Python or JavaScript?" (Android by default; iOS is experimental). On yes, follow `reference/samples.md`: `lt.mjs samples --lang <lang>` gives the entry, then you check its tools, clone it to `~/testmu-ai-samples/<id>`, upload the sample app, pick one device, apply its listed fixups with `lt.mjs samples --id <id> --apply <dir>`, install, and continue at Step 7 (run card and one yes). After the result, offer: "Now point me at your own tests, or write tests with `appium-skill`?"

### Step 2. Build the artifacts

Look for builds before you build anything (`artifacts` in the detect output, `app/build/outputs/`, CI artifacts). Ask the user which build to test when there are several. When you do build:

- **Android app**: `./gradlew assembleDebug` (or the variant they test). `.apk` and `.aab` are both accepted, up to 1 GB.
- **Espresso test APK**: `./gradlew assembleDebugAndroidTest`.
- **iOS**: real devices need a device build (`.ipa`, arm64), not a simulator `.app`. Building and signing needs a Mac with Xcode and the user's signing setup. If they can't build here, ask for the `.ipa` files from their CI. Packaging steps are in `reference/framework-runs.md`.
- **Flutter**: see `reference/framework-runs.md`; the Android app must be built with the integration test as its target or the dashboard shows "No Tests Ran".

Show the user the file paths you will upload.

### Step 3. Upload

```bash
# App for Appium (or the app under test for mobile-native routes)
node "<skill dir>/scripts/lt.mjs" upload-app path/to/app.apk --name "MyApp 1.4.2"
# A public URL works too:
node "<skill dir>/scripts/lt.mjs" upload-app https://example.com/app.apk

# App and test suite for framework runs (type is required)
node "<skill dir>/scripts/lt.mjs" upload-framework app.apk      --type espresso-android
node "<skill dir>/scripts/lt.mjs" upload-framework app-test.apk --type espresso-android
```

- Each upload prints a JSON response and an `lt://APP...` ID on the last line. Keep every ID: the run needs them.
- Types: `espresso-android`, `xcuit-ios`, `flutter-android`, `flutter-ios`.
- `--custom-id <id>` gives the app a stable name for later uploads; `--team` shares it with the organisation.
- Apps already uploaded: `node "<skill dir>/scripts/lt.mjs" apps --os android`.

### Step 4. Pick devices

```bash
node "<skill dir>/scripts/lt.mjs" devices --os android --grep pixel
node "<skill dir>/scripts/lt.mjs" devices --os ios --grep "iphone 16"
```

- The output lists `Name-Version` pairs. Framework runs take that string as is (`"Pixel 8-14"`). Appium takes name and version as separate capabilities.
- Suggest 1 to 3 devices for the first run: the user's main target, plus one older OS and one other brand if they want coverage. Check the app's `minSdkVersion` / iOS deployment target against the version.
- Parallel runs are capped by the concurrency from Step 0. Extra devices queue.
- If the device list can't be parsed, the script prints the raw response: read the names from it.

### Step 5. Wire the run

Follow the reference for the route. In short:

- **Appium**: point the driver at `https://mobile-hub.lambdatest.com/wd/hub` with `LT:Options` holding `isRealMobile: true`, `platformName`, `deviceName`, `platformVersion`, `app: "lt://APP..."`, `build`, `name`, and `w3c: true`. Mark each test passed or failed with `lambda-status`. Details and per-language snippets: `reference/appium.md`.
- **Espresso / XCUITest / Flutter**: no code change. Build the run with `lt.mjs run ... --dry-run` and show the payload. Details: `reference/framework-runs.md`.
- **Maestro**: a `hyperexecute.yaml` with `framework.name: raw`, `isRealMobile: true` and the devices. Details: `reference/maestro.md`.
- **Mobile web**: Appium with `browserName` and no `app`, or Playwright over `wss://cdp.lambdatest.com/playwright`. Details: `reference/mobile-web.md`.

Show the diff before you apply it.

### Step 6. Private network?

The device runs in TestMu AI's data centre. If the app or site calls `localhost`, `10.0.2.2`, a staging host behind a VPN, or an internal API, it needs the TestMu AI Tunnel. `detect.mjs` lists `localhostReferences` as a hint; ask the user whether their backend is public. Start the tunnel (`reference/tunnel.md`); swap `10.0.2.2` (local emulator only) for `localhost`, or for `localhost.lambdatest.com` / the machine's private IP if `localhost` isn't reached, then add `tunnel: true` and `tunnelName` to the capabilities (or `--tunnel <name>` on `lt.mjs run`).

### Step 7. Run

Before the first cloud run, show a run card and wait for a yes:

```text
Ready to run on TestMu AI real devices
  Route:    Espresso
  App:      lt://APP1016...  (app-debug.apk)
  Tests:    lt://APP1016...  (app-debug-androidTest.apk)
  Devices:  Pixel 8-14, Galaxy S24-14   (2 of your 5 parallel slots)
  Tunnel:   off
  Build:    "checkout-flow first run"
Start the run?
```

Then:

- **Appium / mobile web**: run the project's own test command (`mvn test`, `pytest`, `npx wdio`, `npm test` ...) with the cloud profile or env flag on. Use a long shell timeout: real-device sessions take minutes.
- **Framework routes**: `node "<skill dir>/scripts/lt.mjs" run espresso --app lt://... --suite lt://... --device "Pixel 8-14" --build "<name>"`. It prints the response and a `BUILD:` line when the response holds an ID.
- **Maestro**: the HyperExecute CLI command in `reference/maestro.md`.

### Step 8. Results and triage

Read `reference/results-and-debugging.md`. In short:

- Framework builds: `node "<skill dir>/scripts/lt.mjs" build <build_id> --framework` lists every test with status, retries and duration. Poll every 30 to 60 seconds until no test is queued or running.
- Appium builds: `lt.mjs builds` (latest, one line per build, to find a build by name), `lt.mjs build <build_id>` and `lt.mjs sessions --build <build_id>` (one line per session; add `--json` for the raw response); one session's logs with `lt.mjs session <test_id> --log command|appium|network|devicelog`.
- A build can still show "running" right after its sessions finish: judge pass or fail from the session status, and re-check after about 30 seconds if a session itself is still running.
- With the TestMu AI MCP server connected, ask its Automation tool for the failure reason of a test ID. It reads app automation tests too.
- Dashboard: https://appautomation.lambdatest.com/build (video, device logs, network logs per test).

Then show the result card:

```text
TestMu AI real devices: checkout-flow first run
  Result:   7 passed, 1 failed, 0 skipped   (Pixel 8-14, Galaxy S24-14)
  Failed:   CheckoutTest#applyCoupon on Galaxy S24-14: element "coupon_field" not found after 10 s
  Likely:   keyboard covers the field on the 6.2" screen (see video at 0:41)
  Build:    https://appautomation.lambdatest.com/build  (build 1234567)
Next: fix the wait, or rerun only this test?
```

Separate **setup problems** (upload type wrong, app won't install, tunnel down, session not created) from **real test failures**, and fix setup problems yourself before you report.

### Step 9. Next steps

Offer one or two, not all:

- More devices or parallel: add devices; framework routes split tests across shards (`reference/framework-runs.md`).
- CI: a GitHub Actions job that builds, uploads and runs with `LT_USERNAME` / `LT_ACCESS_KEY` secrets (`reference/playbook.md`).
- HyperExecute for large suites, with `hyperexecute-skill`.
- Writing more tests: the framework skill for their stack.

## Reference files

| File | Read it when |
|------|--------------|
| `reference/playbook.md` | Worked examples end to end, CI, the debugging table |
| `reference/samples.md` | No tests yet: run an official sample |
| `reference/appium.md` | Route `appium` |
| `reference/framework-runs.md` | Routes `espresso`, `xcuitest`, `flutter` |
| `reference/maestro.md` | Route `maestro` |
| `reference/mobile-web.md` | Route `mobile-web` |
| `reference/tunnel.md` | The app or site is not public |
| `reference/results-and-debugging.md` | Step 8, and any failed run |

Source docs: https://www.testmuai.com/support/docs/real-device-app-testing/ and https://www.testmuai.com/support/docs/apis-for-app-testing/
