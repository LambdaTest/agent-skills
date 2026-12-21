# Results and triage

## Where results live

| Route | Build list | One build | One test |
|-------|-----------|-----------|----------|
| Appium, mobile web (Appium) | `lt.mjs sessions --build <id>` | `lt.mjs build <id>` | `lt.mjs session <test_id> [--log command|appium|network|devicelog]` |
| Espresso, XCUITest, Flutter | from the run response | `lt.mjs build <id> --framework` | dashboard, or the MCP Automation tool |
| Maestro | HyperExecute job page | `hyperexecute` CLI output | task logs on the job page |
| Playwright on phones | dashboard | dashboard | dashboard |

Dashboard: https://appautomation.lambdatest.com/build (video, device log, network log, Appium log per test).

APIs behind the script (all basic auth with `LT_USERNAME:LT_ACCESS_KEY`, base `https://mobile-api.lambdatest.com/mobile-automation/api/v1`):

- `GET /builds/{build_id}`: build details.
- `GET /framework/builds/{build_id}?include_session=true`: Espresso / XCUI / Flutter tests in a build: `data.sessions[]` with `test_id`, `shard_id`, `class_name`, `test_name`, `status`, `retry_count`, `duration`.
- `GET /sessions?build_id=...`: sessions of a build.
- `GET /sessions/{id}/log/command|appium|network|devicelog`, `GET /sessions/{id}/video`.
- `PUT /builds/{build_id}/stop`, `PUT /sessions/{id}/stop`: stop a run (ask first).
- `GET /org/concurrency`: parallel limit, running and queued.

## Waiting for a build

Poll every 30 to 60 seconds; tell the user you are waiting and roughly how many tests are left. Stop polling when nothing is queued or running, or after the build's `queueTimeout`. If tests stay queued, check `lt.mjs check`: all parallel slots may be busy with other runs on the account.

## Triage with the MCP server

With the TestMu AI MCP server connected (`https://mcp.lambdatest.com/mcp`), its Automation tool takes an app-automation test ID and returns the failure reason, command logs and network logs, and can suggest a code fix. Give it the test ID from the dashboard or the API. It reads results only; it does not drive devices.

## Reading a failure

1. Which step failed? Command log (Appium) or the test's stack trace (frameworks).
2. What did the screen show? Video at that timestamp, or the screenshot.
3. Was it the app or the test? Device log for crashes (`FATAL EXCEPTION`, `SIGABRT`), network log for failed calls.
4. Device-specific? Compare with the same test on the other devices in the build.

Classify before you report: **setup** (fix it yourself), **environment** (device, network, tunnel; retry or change device), **app bug** (report with video link), **test bug** (offer the fix, don't apply without a yes).

## Setup errors

| Symptom | Cause | Fix |
|---------|-------|-----|
| `401 Unauthorized` | Wrong or missing credentials | Re-export `LT_USERNAME` / `LT_ACCESS_KEY` from accounts.lambdatest.com/security |
| Upload rejected | Wrong `--type`, or file over 1 GB | Types: `espresso-android`, `xcuit-ios`, `flutter-android`, `flutter-ios`; Appium apps use `upload-app` |
| App fails to install on iPhone | Simulator build, or not signed for devices | Build for `generic/platform=iOS`, export a signed `.ipa` |
| XCUITest "no tests ran" | Deployment target of test runner differs from the app | Align iOS Deployment Target in both targets |
| Flutter "No Tests Ran" | App not built with `-Ptarget=<integration test>` | Rebuild the app APK with the integration test as target |
| Session goes to an emulator | `isRealMobile` missing or `false` | Set `isRealMobile: true` |
| `Could not find device` / long queue | Device or version not available now | Pick from `lt.mjs devices`, or use a regex like `Pixel.*-14` |
| Appium `app` error | Local path used as `app` | Use the `lt://APP...` ID |
| Hub refuses an app session | Web hub used | App sessions go to `mobile-hub.lambdatest.com` |
| Backend calls time out | Backend is private | Start the tunnel and set `tunnel` / `tunnelName` |
| Tests never leave the queue | Parallel limit reached | Wait, stop other runs, or run fewer devices |
| Dashboard shows no pass or fail for the test | No status reported | Add `lambda-status` (Appium) or `setTestStatus` (Playwright) |
| Session ends with an idle timeout | No command within `idleTimeout` (150 s by default on framework runs) | Raise `idleTimeout`, or remove long sleeps |
