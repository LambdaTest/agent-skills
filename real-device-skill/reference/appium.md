# Route: Appium on real devices

Your existing Appium tests drive a real phone on TestMu AI. Only the driver URL and capabilities change.

## What changes

| Item | Value |
|------|-------|
| Hub URL | `https://mobile-hub.lambdatest.com/wd/hub` (credentials in the URL or as basic auth) |
| App | `lt://APP...` from `lt.mjs upload-app` |
| Real device switch | `isRealMobile: true` (`false` runs on emulators / simulators) |
| Device | `deviceName` + `platformVersion` from `lt.mjs devices` (regex such as `Galaxy .*` is accepted) |
| Status | Mark each test with `lambda-status=passed` or `lambda-status=failed`, so the dashboard shows the real outcome of each test |

TestMu AI settings go in an `LT:Options` (also accepted as `lt:options`) block. Standard W3C capabilities (`platformName`, `appium:automationName`) stay at the top level.

Common `LT:Options` keys: `w3c`, `isRealMobile`, `deviceName`, `platformVersion`, `app`, `build`, `name`, `project`, `video`, `devicelog`, `network`, `visual`, `tunnel`, `tunnelName`, `autoGrantPermissions` (Android), `autoAcceptAlerts` (iOS), `geoLocation`. Generate others with https://www.testmuai.com/capabilities-generator/.

## Keep local runs working

Add a switch instead of replacing the local setup, for example `TESTMU=1`:

- Java / TestNG: a `cloud` Maven profile or a `-Dtestmu=true` check in the driver factory.
- Python / pytest: a `--cloud` option or `if os.getenv("TESTMU")` in the fixture.
- WebdriverIO: a separate `wdio.testmu.conf.js` that extends the base config.

## Java (Appium java-client 8+)

```java
UiAutomator2Options options = new UiAutomator2Options();   // XCUITestOptions for iOS
options.setPlatformName("android");

Map<String, Object> lt = new HashMap<>();
lt.put("w3c", true);
lt.put("isRealMobile", true);
lt.put("deviceName", System.getenv().getOrDefault("LT_DEVICE", "Pixel 8"));
lt.put("platformVersion", System.getenv().getOrDefault("LT_OS", "14"));
lt.put("app", System.getenv("LT_APP"));                     // lt://APP...
lt.put("build", System.getenv().getOrDefault("LT_BUILD", "local-to-cloud"));
lt.put("name", testName);
lt.put("devicelog", true);
lt.put("video", true);
options.setCapability("LT:Options", lt);

URL hub = new URL("https://" + System.getenv("LT_USERNAME") + ":" + System.getenv("LT_ACCESS_KEY")
        + "@mobile-hub.lambdatest.com/wd/hub");
AndroidDriver driver = new AndroidDriver(hub, options);     // IOSDriver for iOS

// after the test
((JavascriptExecutor) driver).executeScript("lambda-status=" + (passed ? "passed" : "failed"));
driver.quit();
```

## Python (Appium-Python-Client 2+)

```python
import os
from appium import webdriver
from appium.options.android import UiAutomator2Options   # XCUITestOptions for iOS

options = UiAutomator2Options()
options.platform_name = "android"
options.set_capability("LT:Options", {
    "w3c": True,
    "isRealMobile": True,
    "deviceName": os.getenv("LT_DEVICE", "Pixel 8"),
    "platformVersion": os.getenv("LT_OS", "14"),
    "app": os.environ["LT_APP"],                          # lt://APP...
    "build": os.getenv("LT_BUILD", "local-to-cloud"),
    "name": request.node.name,                             # in a pytest fixture
    "devicelog": True,
    "video": True,
})
hub = f"https://{os.environ['LT_USERNAME']}:{os.environ['LT_ACCESS_KEY']}@mobile-hub.lambdatest.com/wd/hub"
driver = webdriver.Remote(hub, options=options)

# after the test
driver.execute_script("lambda-status=" + ("passed" if passed else "failed"))
driver.quit()
```

A pytest hook that sets the status from the real outcome is in `playbook.md`.

## WebdriverIO

```js
// wdio.testmu.conf.js
const { config: base } = require("./wdio.conf");
exports.config = {
  ...base,
  user: process.env.LT_USERNAME,
  key: process.env.LT_ACCESS_KEY,
  hostname: "mobile-hub.lambdatest.com",
  port: 443,
  protocol: "https",
  path: "/wd/hub",
  services: [], // the hub replaces the local Appium service; keep any non-Appium services the base config needs
  maxInstances: 2,
  capabilities: [{
    platformName: "android",
    "LT:Options": {
      w3c: true,
      isRealMobile: true,
      deviceName: process.env.LT_DEVICE || "Pixel 8",
      platformVersion: process.env.LT_OS || "14",
      app: process.env.LT_APP,
      build: process.env.LT_BUILD || "local-to-cloud",
      devicelog: true,
      video: true,
    },
  }],
  afterTest: async (test, context, { passed }) => {
    await browser.execute(`lambda-status=${passed ? "passed" : "failed"}`);
  },
};
```

Remove the local `appium` service in the cloud config: the hub replaces the local Appium server. `wdio-lambdatest-service` can also handle status and tunnel; use it if the project already does.

## Other languages

C# (`Appium.WebDriver`), Ruby (`appium_lib`) and PHP follow the same pattern: hub URL, `LT:Options` map, `lambda-status` through the client's execute-script call. Language guides: https://www.testmuai.com/support/docs/appium-languages-and-frameworks/

## Hybrid apps and web views

Context switching works the same as locally (`driver.contexts`, `NATIVE_APP`, `WEBVIEW_...`). On Android the app must have web view debugging enabled in the build you upload.

## Parallel

Run the same suite on several devices by giving each worker its own `deviceName` / `platformVersion` (TestNG `<parameter>` per `<test>`, pytest-xdist with a device matrix, WebdriverIO `capabilities` array). Keep the total at or below the concurrency from `lt.mjs check`.

## Typical mistakes

- `app` pointing at a local path: on the cloud it must be the `lt://` ID.
- Running against the web hub (`hub.lambdatest.com`): app tests need `mobile-hub.lambdatest.com`.
- `isRealMobile` missing: the session goes to an emulator.
- A simulator build (`.app` for x86_64 / arm64 simulator) uploaded for an iPhone: real devices need a signed device `.ipa`.
