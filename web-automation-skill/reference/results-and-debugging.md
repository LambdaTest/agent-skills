# Results and triage

## Where results live

| Path | Live output | After the run |
|------|-------------|---------------|
| Selenium, WebdriverIO, Playwright (connect) | The project's own runner output | `lt-web.mjs builds`, `sessions --build <id>`, `session <id> --log ...` |
| Playwright Node SDK | `playwright test` output | Same as above |
| Cypress CLI | `--sync=true` summary | `lambdatest-cypress build-info --id <build id>` |
| HyperExecute | CLI stream | Job page and downloaded artifacts |

Dashboard: https://automation.lambdatest.com/build (video, step screenshots, command, network and console logs per test).

APIs behind `lt-web.mjs` (basic auth, base `https://api.lambdatest.com/automation/api/v1`):

- `GET /builds`, `GET /builds/{build_id}`
- `GET /sessions?build_id=...`, `GET /sessions/{session_id}`
- `GET /sessions/{session_id}/log/command|selenium|network|console`, `GET /sessions/{session_id}/video`
- `GET /tunnels`, `GET /org/concurrency`
- `PUT /sessions/{session_id}/stop`, `PUT /build/stop`: stop runs (ask first)

## Triage with the MCP server

The TestMu AI MCP server's Automation tool (`https://mcp.lambdatest.com/mcp`, OAuth) takes a test ID and pulls the command log, network log, console errors and the failure reason together, and can propose a code fix. Use it when connected; otherwise read the logs with `lt-web.mjs`.

## Reading a failure

1. Failing command and error: command log, or the runner's stack trace.
2. What the page looked like: video at that moment, or the step screenshot (`visual: true`).
3. App or test? Console errors and failed requests in the network log point at the app; timeouts on a selector that exists later point at the test.
4. One browser or all? Compare across the matrix before calling it a browser bug.

Classify: **setup** (fix it yourself and rerun), **environment** (tunnel, staging down, quota), **app bug** (report with the video link), **test bug** (propose the fix; apply only with a yes).

## Setup errors

| Symptom | Cause | Fix |
|---------|-------|-----|
| `401` / `Unauthorized` | Credentials missing or wrong | Re-export `LT_USERNAME` / `LT_ACCESS_KEY`; Cypress: remove placeholder `lambdatest_auth` |
| Session not created: invalid capabilities | Browser / version / OS combination doesn't exist | Use the capabilities generator; start with `latest` |
| Playwright `browserType.connect` version error | Client and grid version differ | Set `playwrightClientVersion` to the project's version |
| `ECONNREFUSED` / blank page on `localhost` | No tunnel | Start the tunnel and set `tunnel` / `tunnelName` |
| Tunnel set but still unreachable | Name mismatch, or tunnel started after the tests | Same `tunnelName` everywhere; wait for "tunnel is connected" |
| Cypress: `Cannot find module` | Package missing from `npm_dependencies` | List every imported package with its version |
| Cypress: wrong Cypress version on the cloud | `npm_dependencies.cypress` differs from `package.json` | Use the same version |
| Tests queue for minutes | Parallel limit reached | Lower `parallels` / workers; check `lt-web.mjs check` |
| Dashboard shows no pass or fail | Status not reported | `lambda-status` (Selenium / WebdriverIO), `setTestStatus` (Playwright) |
| Session ends with an idle timeout | No command for `idleTimeout` seconds | Raise `idleTimeout` or remove long sleeps; always `quit()` |
| File upload test fails | Local path not on the remote machine | `LocalFileDetector` (Selenium) or the user-files API |
| Safari session refused | Safari requested on Windows | Use a macOS platform |
| Works locally, flaky on cloud | Timing differences, missing waits | Explicit waits; hand over to `flaky-test-fixes-skill` |
