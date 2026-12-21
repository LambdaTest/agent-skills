# WebdriverIO on the TestMu AI grid

Add a cloud config that extends the existing one. The tests don't change.

```js
// wdio.testmu.conf.js
const { config: base } = require("./wdio.conf");   // ESM projects: import { config as base } from "./wdio.conf.js"

exports.config = {
  ...base,
  user: process.env.LT_USERNAME,
  key: process.env.LT_ACCESS_KEY,
  hostname: "hub.lambdatest.com",
  port: 443,
  protocol: "https",
  path: "/wd/hub",
  services: [],              // drop local chromedriver / selenium-standalone services; keep unrelated ones
  maxInstances: 2,           // within the account's concurrency
  capabilities: [
    {
      browserName: "Chrome",
      browserVersion: "latest",
      "LT:Options": {
        platformName: "Windows 11",
        build: process.env.LT_BUILD || "wdio first cloud run",
        name: "wdio suite",
        w3c: true,
        video: true,
        network: false,
        console: true,
      },
    },
    {
      browserName: "MicrosoftEdge",
      browserVersion: "latest",
      "LT:Options": { platformName: "Windows 11", build: process.env.LT_BUILD || "wdio first cloud run", w3c: true },
    },
  ],
  afterTest: async (test, context, { passed }) => {
    await browser.execute(`lambda-status=${passed ? "passed" : "failed"}`);
  },
};
```

Run:

```bash
npx wdio run wdio.testmu.conf.js --spec ./test/specs/login.e2e.js    # smoke run
npx wdio run wdio.testmu.conf.js                                     # full run
```

Add a script such as `"test:testmu": "wdio run wdio.testmu.conf.js"` if the project uses npm scripts.

Optional: `wdio-lambdatest-service` sets test names and status and can start the tunnel (`services: [["lambdatest", { tunnel: true }]]`). Use it if the project already has it or wants the tunnel managed for it.

Gotchas:

- `capabilities` from the base config are replaced, not merged: copy anything the suite relies on (for example `goog:chromeOptions` args that still make sense remotely).
- `baseUrl: "http://localhost:..."` needs the tunnel (`tunnel.md`): `tunnel: true` and `tunnelName` in `LT:Options`.
- Mobile apps in WebdriverIO are Appium tests: use `real-device-skill`.
