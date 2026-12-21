# TestMu AI Tunnel: reaching local and private hosts

Cloud browsers and devices run in TestMu AI's data centre. To reach `localhost`, a staging server behind a VPN, or an internal API, run the TestMu AI Tunnel (binary name `LT`) on a machine that can reach those hosts: the user's laptop or the CI runner.

Docs: https://www.testmuai.com/support/docs/lambdatest-tunnel/

## 1. Get the binary

Ask before downloading. Pick the one for the machine:

| OS | URL |
|----|-----|
| macOS (Apple Silicon) | https://downloads.lambdatest.com/tunnel/v3/mac/arm64/LT |
| macOS (Intel) | https://downloads.lambdatest.com/tunnel/v3/mac/amd64/LT |
| Linux x64 | https://downloads.lambdatest.com/tunnel/v3/linux/amd64/LT |
| Linux arm64 | https://downloads.lambdatest.com/tunnel/v3/linux/arm64/LT |
| Windows x64 | https://downloads.lambdatest.com/tunnel/v3/windows/amd64/LT.exe |

Zipped builds also exist (`.../v3/mac/64bit/LT_Mac.zip`, `.../v3/linux/64bit/LT_Linux.zip`, `.../v3/windows/64bit/LT_Windows.zip`).

```bash
curl -fsSLo LT https://downloads.lambdatest.com/tunnel/v3/linux/amd64/LT && chmod +x LT
```

## 2. Start it with a name

```bash
./LT --user "$LT_USERNAME" --key "$LT_ACCESS_KEY" --tunnelName "$USER-local" &
```

- Wait for the line saying the tunnel is connected before starting tests.
- Behind a corporate proxy: add `--proxy-host <host> --proxy-port <port>` (and `--proxy-user` / `--proxy-pass` if needed).
- Node.js projects can start it from code with `@lambdatest/node-tunnel` instead of the binary.
- Stop it when the run ends (`kill %1`, or Ctrl+C), unless the user wants it kept up.

## 3. Point the tests at it

| Where | Setting |
|-------|---------|
| Selenium / Appium `LT:Options` | `tunnel: true`, `tunnelName: "<name>"` |
| Playwright `LT:Options` | `tunnel: true`, `tunnelName: "<name>"` |
| Playwright Node SDK `lambdatest.yml` | `tunnel: true` (the SDK can start it: `tunnel_settings: { autostart: true }`) |
| Cypress `lambdatest-config.json` | `"tunnel_settings": { "tunnel": true, "tunnel_name": "<name>" }` |
| Espresso / XCUITest / Flutter run | `lt.mjs run ... --tunnel <name>` |
| HyperExecute YAML | `tunnel: true` (HyperExecute starts it) |

## 4. Host names

- Browsers: `http://localhost:<port>` normally works through the tunnel. If not, use `http://localhost.lambdatest.com:<port>` or the machine's private IP.
- Native apps: the app's own base URL decides where it calls. `10.0.2.2` only exists inside a local Android emulator, so a build pointing there must be rebuilt with `localhost` or the machine's IP (ideally from a build flavor or config value, not a code edit).
- Public staging URLs need no tunnel.

## 5. Check it

The tunnel list for the account: `GET https://api.lambdatest.com/automation/api/v1/tunnels` with basic auth (`web-automation-skill` ships `lt-web.mjs tunnels` for this). The dashboard also shows running tunnels.

Typical problems: tunnel name in the capabilities doesn't match the `--tunnelName`; the tunnel started after the tests; a proxy blocks the outbound connection (use the proxy flags); two tunnels with the same name.
