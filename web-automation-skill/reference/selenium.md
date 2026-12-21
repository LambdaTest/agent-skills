# Selenium on the TestMu AI grid

Endpoint: `https://hub.lambdatest.com/wd/hub` (credentials in the URL or as basic auth). Selenium 4 W3C capabilities: `browserName`, `browserVersion`, and an `LT:Options` map for TestMu AI settings.

Common `LT:Options` keys: `platformName`, `build`, `name`, `project`, `w3c`, `video`, `visual` (step screenshots), `network`, `console`, `tunnel`, `tunnelName`, `resolution` (for example `1920x1080`), `timezone`, `geoLocation`, `idleTimeout`, `tags`. Generate others with https://www.testmuai.com/capabilities-generator/.

The only code to change is **where the driver is created** (`detect-web.mjs` lists those files under `driverCreation`). Keep the local branch behind a switch such as `TESTMU=1`.

## Java + TestNG: no code change (Selenium Java SDK)

For Maven + TestNG projects whose tests create a normal local driver, the Selenium Java SDK attaches a Java agent that sends sessions to the grid.

1. `pom.xml`: add the dependency `io.github.lambdatest:lambdatest-selenium-java-sdk` (check https://mvnrepository.com/artifact/io.github.lambdatest/lambdatest-selenium-java-sdk for the latest version), copy it to `target/agents/lambdatest-agent.jar` with `maven-dependency-plugin` at `generate-test-resources`, and start Surefire with `-javaagent:${project.build.directory}/agents/lambdatest-agent.jar`. The full `pom.xml` block is in https://www.testmuai.com/support/docs/selenium-java-sdk/
2. `testng.xml`: add `<listener class-name="com.lambdatest.selenium.testng.TestNgTestListener"/>` (reports pass / fail).
3. `lambdatest.yml` in the project root:

```yaml
username: ${LT_USERNAME}
accesskey: ${LT_ACCESS_KEY}
platforms:
  - browserName: Chrome
    browserVersion: latest
    platformName: Windows 11
build: "selenium sdk first run"
project: "web regression"
video: true
network: false
console: true
tunnel: false
```

4. `mvn test`.

The SDK supports TestNG only for now; JUnit projects use the remote-driver path below.

## Java (remote driver)

```java
ChromeOptions browser = new ChromeOptions();        // FirefoxOptions, EdgeOptions, SafariOptions
browser.setBrowserVersion("latest");
Map<String, Object> lt = new HashMap<>();
lt.put("platformName", "Windows 11");
lt.put("build", System.getenv().getOrDefault("LT_BUILD", "local-to-cloud"));
lt.put("name", testName);
lt.put("w3c", true);
lt.put("video", true);
lt.put("network", true);
lt.put("console", true);
browser.setCapability("LT:Options", lt);

WebDriver driver = new RemoteWebDriver(
    new URL("https://" + System.getenv("LT_USERNAME") + ":" + System.getenv("LT_ACCESS_KEY") + "@hub.lambdatest.com/wd/hub"),
    browser);

// after each test (TestNG @AfterMethod with ITestResult)
((JavascriptExecutor) driver).executeScript("lambda-status=" + (result.isSuccess() ? "passed" : "failed"));
driver.quit();
```

## Python (pytest)

```python
# conftest.py
import os
import pytest
from selenium import webdriver

@pytest.fixture
def driver(request):
    if not os.getenv("TESTMU"):
        d = webdriver.Chrome()                      # the existing local setup stays
    else:
        options = webdriver.ChromeOptions()
        options.browser_version = "latest"
        options.set_capability("LT:Options", {
            "platformName": os.getenv("LT_PLATFORM", "Windows 11"),
            "build": os.getenv("LT_BUILD", "local-to-cloud"),
            "name": request.node.name,
            "w3c": True, "video": True, "network": True, "console": True,
        })
        d = webdriver.Remote(
            f"https://{os.environ['LT_USERNAME']}:{os.environ['LT_ACCESS_KEY']}@hub.lambdatest.com/wd/hub",
            options=options,
        )
    request.node._driver = d
    yield d
    d.quit()

@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    rep = (yield).get_result()
    if rep.when == "call" and os.getenv("TESTMU") and hasattr(item, "_driver"):
        item._driver.execute_script("lambda-status=" + ("passed" if rep.passed else "failed"))
```

Parallel: `pip install pytest-xdist` and `pytest -n 4`.

## Node.js (selenium-webdriver)

```js
const { Builder } = require("selenium-webdriver");
const caps = {
  browserName: "Chrome",
  browserVersion: "latest",
  "LT:Options": {
    platformName: "Windows 11",
    build: process.env.LT_BUILD || "local-to-cloud",
    name: "login",
    w3c: true, video: true, network: true, console: true,
  },
};
const driver = await new Builder()
  .usingServer(`https://${process.env.LT_USERNAME}:${process.env.LT_ACCESS_KEY}@hub.lambdatest.com/wd/hub`)
  .withCapabilities(caps)
  .build();
// after the test
await driver.executeScript(`lambda-status=${passed ? "passed" : "failed"}`);
await driver.quit();
```

## C# (NUnit / xUnit / MSTest)

```csharp
var options = new ChromeOptions { BrowserVersion = "latest" };
options.AddAdditionalOption("LT:Options", new Dictionary<string, object> {
    ["platformName"] = "Windows 11",
    ["build"] = Environment.GetEnvironmentVariable("LT_BUILD") ?? "local-to-cloud",
    ["name"] = TestContext.CurrentContext.Test.Name,
    ["w3c"] = true, ["video"] = true, ["network"] = true, ["console"] = true,
});
var hub = new Uri($"https://{Environment.GetEnvironmentVariable("LT_USERNAME")}:{Environment.GetEnvironmentVariable("LT_ACCESS_KEY")}@hub.lambdatest.com/wd/hub");
IWebDriver driver = new RemoteWebDriver(hub, options);
// TearDown
((IJavaScriptExecutor)driver).ExecuteScript($"lambda-status={(passed ? "passed" : "failed")}");
driver.Quit();
```

## Ruby (selenium-webdriver)

```ruby
options = Selenium::WebDriver::Options.chrome(browser_version: "latest")
options.add_option("LT:Options", { platformName: "Windows 11", build: ENV.fetch("LT_BUILD", "local-to-cloud"), name: "login", w3c: true, video: true })
driver = Selenium::WebDriver.for(:remote,
  url: "https://#{ENV['LT_USERNAME']}:#{ENV['LT_ACCESS_KEY']}@hub.lambdatest.com/wd/hub",
  options: options)
driver.execute_script("lambda-status=#{passed ? 'passed' : 'failed'}")
driver.quit
```

## Gotchas

- Local-only code: `ChromeDriverManager`, `webdriver-manager`, `--user-data-dir`, local file paths for uploads. On the grid, skip driver managers; uploads need `LocalFileDetector` (Java/JS) or the user-files API.
- `driver.manage().window().maximize()` works; fixed sizes come from `resolution`.
- Safari runs only on macOS platforms. `browserVersion: latest` is the safest start.
- A test that never calls `quit()` holds a parallel slot until `idleTimeout`.

Docs: https://www.testmuai.com/support/docs/getting-started-with-selenium-4/, https://www.testmuai.com/support/docs/lambda-hooks/
