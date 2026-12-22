// Official TestMu AI (formerly LambdaTest) web samples for users who have no tests yet. Data only.
// Read by `node lt-web.mjs samples`. Each fixup is a literal find/replace that must match exactly once
// in the cloned file. Checked against each repository's default branch on 2026-12-22 (HEAD sha in the
// comment above each entry). Every sample runs one test on its own browser: Chrome latest on Windows 10.
// `build` is the build name the sample sets, used to find its result with `lt-web.mjs builds`.

const VENV = "python3 -m venv .venv && . .venv/bin/activate";
const WINDOWS_VENV = "On Windows activate with `.venv\\Scripts\\activate`.";

export const SAMPLES = [
  // LambdaTest/java-testng-selenium @ 4aa46a7728c3f20ee722978a47ec44a22c8269cc
  {
    id: "selenium-java",
    language: "java",
    framework: "selenium",
    platform: "browser",
    repo: "https://github.com/LambdaTest/java-testng-selenium",
    branch: "master",
    requires: ["git", "java 11+", "mvn"],
    install: "mvn -q -DskipTests -Dsuite=single.xml test-compile",
    run: "mvn test -Dsuite=single.xml",
    build: "TestNG With Java",
    fixups: [],
    notes: [
      "The README says `mvn test`, but pom.xml passes `${suite}` to Surefire and defines no default, so `-Dsuite=single.xml` is required. single.xml runs one class (TestNGTodo2).",
      "TestNG decides the exit code, and the test sets lambda-status itself.",
    ],
    default: true,
  },
  // LambdaTest/python-selenium-sample @ f6962dfa1c48e40f6b2b9e68f11716e5f5e2a08b
  {
    id: "selenium-python",
    language: "python",
    framework: "selenium",
    platform: "browser",
    repo: "https://github.com/LambdaTest/python-selenium-sample",
    branch: "master",
    requires: ["git", "python3 3.10+"],
    install: `${VENV} && pip install -r requirements.txt`,
    run: ". .venv/bin/activate && python lambdatest.py",
    build: "Selenium 4 Example",
    fixups: [
      {
        file: "lambdatest.py",
        find: '"http://{}:{}@hub.lambdatest.com/wd/hub"',
        replace: '"https://{}:{}@hub.lambdatest.com/wd/hub"',
        why: "The sample sends the username and access key to the hub over plain http; use https.",
      },
    ],
    notes: [
      "It also sets `smartUI.project: test`, so the run may show up under a SmartUI project called \"test\".",
      WINDOWS_VENV,
    ],
    default: true,
  },
  // LambdaTest/nodejs-selenium-sample @ 016dfcbd5f26f62e130876e62ee9b62483276550
  {
    id: "selenium-javascript",
    language: "javascript",
    framework: "selenium",
    platform: "browser",
    repo: "https://github.com/LambdaTest/nodejs-selenium-sample",
    branch: "master",
    requires: ["git", "node 18+", "npm"],
    install: "npm install",
    run: "npm test",
    build: "NodeJS Loves LambdaTest",
    fixups: [],
    notes: ["A failed step is caught and reported as lambda-status=failed, and the exit code stays 0: read the session status, not the exit code."],
    default: true,
  },
  // LambdaTest/playwright-sample @ 2dd6a2a64abf67858d5e4e2be4118181ac95c7da (repository root)
  {
    id: "playwright-javascript",
    language: "javascript",
    framework: "playwright",
    platform: "browser",
    repo: "https://github.com/LambdaTest/playwright-sample",
    branch: "main",
    requires: ["git", "node 18+", "npm"],
    install: "npm install",
    run: "node playwright-single.js",
    build: "Playwright Single Build",
    fixups: [
      {
        file: "playwright-single.js",
        find: "const title = await page.title()",
        replace: "await page.waitForTimeout(2000)\n  const title = await page.title()",
        why: "The title is read right after Enter, before the results page loads; wait like the Python and Java samples do.",
      },
      {
        file: "playwright-single.js",
        find: "expect(title).toEqual('LambdaTest at DuckDuckGo')",
        replace: "expect(title).toContain('LambdaTest')",
        why: "The exact results title changes with DuckDuckGo wording; checking that it names the search term still proves the search ran.",
      },
    ],
    notes: ["Searches DuckDuckGo, a third-party site: a bot check there fails the test without any setup problem on your side."],
    default: false,
  },
  {
    id: "playwright-python",
    language: "python",
    framework: "playwright",
    platform: "browser",
    repo: "https://github.com/LambdaTest/playwright-sample",
    branch: "main",
    subdir: "playwright-python",
    requires: ["git", "python3 3.8 to 3.12"],
    install: `${VENV} && pip install playwright==1.39.0`,
    run: ". .venv/bin/activate && python playwright_sample.py",
    build: "Playwright Python Build",
    fixups: [],
    notes: [
      "The README pins playwright 1.39.0 (Oct 2023) in its install command; no file pins it. Kept as is: the sample sends its client version to the cloud, and a newer pin has not been checked there. It needs greenlet 3.0.0, which has no wheel for Python 3.13 or later, so use Python 3.8 to 3.12.",
      "The title check is already `\"LambdaTest\" in title`. Status goes to the dashboard only, and the exit code is 0 either way: read the session status.",
      "The script runs `playwright --version`, so the venv must be active (it puts the playwright command on PATH).",
      WINDOWS_VENV,
    ],
    default: false,
  },
  {
    id: "playwright-java",
    language: "java",
    framework: "playwright",
    platform: "browser",
    repo: "https://github.com/LambdaTest/playwright-sample",
    branch: "main",
    subdir: "playwright-java",
    requires: ["git", "java 11+", "mvn"],
    install: "mvn -q test-compile",
    run: 'PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 mvn -q -Dexec.mainClass="com.lambdatest.PlaywrightTestSingle" -Dexec.classpathScope=test test-compile exec:java',
    build: "Playwright Java Build",
    fixups: [
      {
        file: "src/test/java/com/lambdatest/PlaywrightTestSingle.java",
        find: '"wss://cdp.lambdatest.com/playwright?capabilities=" + capabilities;',
        replace: '"wss://cdp.lambdatest.com/playwright?capabilities=" + caps;',
        why: "The sample URL-encodes the capabilities into `caps` but then sends the raw JSON; send the encoded value.",
      },
      {
        file: "src/test/java/com/lambdatest/PlaywrightTestSingle.java",
        find: 'title.equals("TestMu AI at DuckDuckGo")',
        replace: 'title.contains("TestMu AI")',
        why: "The exact results title changes with DuckDuckGo wording; checking that it names the search term still proves the search ran.",
      },
    ],
    notes: [
      "pom.xml pins playwright 1.34.0 (May 2023) and the sample does not send playwrightClientVersion. Kept as is; bump the one <version> line only if the cloud rejects the client.",
      "PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 stops Playwright Java from downloading local browsers it does not need for a cloud run (PowerShell: `$env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`).",
      "Status goes to the dashboard only, and exceptions are printed, not thrown: read the session status.",
    ],
    default: false,
  },
];
