// Tests the helper scripts the two skills ship (no network: only parsing, payloads and detection).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const rd = await import(pathToFileURL(join(repo, "real-device-skill/scripts/lt.mjs")).href);
const { detect } = await import(pathToFileURL(join(repo, "real-device-skill/scripts/detect.mjs")).href);
const web = await import(pathToFileURL(join(repo, "web-automation-skill/scripts/lt-web.mjs")).href);
const { detect: detectWeb } = await import(pathToFileURL(join(repo, "web-automation-skill/scripts/detect-web.mjs")).href);

function project(files) {
  const root = mkdtempSync(join(tmpdir(), "testmu-proj-"));
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), body);
  }
  return root;
}

const noCreds = (script, ...args) =>
  spawnSync(process.execPath, [join(repo, script), ...args], { env: { PATH: process.env.PATH }, encoding: "utf8" });

test("lt.mjs: framework run payloads", () => {
  const args = rd.parseArgs(["espresso", "--app", "lt://A", "--suite", "lt://S", "--device", "Pixel 8-14", "--device", "Galaxy S24-14", "--tunnel", "t1", "--set", "retries=2", "--set", "geoLocation=FR"]);
  const body = rd.buildRunBody("espresso", args);
  assert.deepEqual(body.device, ["Pixel 8-14", "Galaxy S24-14"]);
  assert.equal(body.app, "lt://A");
  assert.equal(body.testSuite, "lt://S");
  assert.equal(body.tunnel, true);
  assert.equal(body.tunnelName, "t1");
  assert.equal(body.retries, 2);
  assert.equal(body.geoLocation, "FR");
  assert.equal(body.deviceLog, true);

  const xcui = rd.buildRunBody("xcui", rd.parseArgs(["--app", "lt://A", "--suite", "lt://S", "--device", "iPhone 16-18"]));
  assert.equal(xcui.devicelog, true);
  assert.ok(!("deviceLog" in xcui));

  const flutterIos = rd.buildRunBody("flutter-ios", rd.parseArgs(["--suite", "lt://S", "--device", "iPhone.*-16"]));
  assert.ok(!("app" in flutterIos));
});

test("lt.mjs: refuses a run without the needed IDs and without credentials", () => {
  const r = spawnSync(process.execPath, [join(repo, "real-device-skill/scripts/lt.mjs"), "run", "espresso", "--suite", "lt://S", "--device", "Pixel 8-14", "--dry-run"], { encoding: "utf8" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--app lt:\/\/\.\.\. is required/);

  const c = noCreds("real-device-skill/scripts/lt.mjs", "check");
  assert.equal(c.status, 2);
  assert.match(c.stderr, /LT_USERNAME and LT_ACCESS_KEY are not set/);
  const w = noCreds("web-automation-skill/scripts/lt-web.mjs", "check");
  assert.equal(w.status, 2);
});

test("lt.mjs: device list flattening and ID picking", () => {
  const data = { data: { android: [{ deviceName: "Pixel 8", platformVersion: ["14", "15"] }], ios: [{ deviceName: "iPhone 16", platformVersion: "18" }] } };
  const rows = rd.flattenDevices(data, "");
  assert.deepEqual(rows.map((r) => r.device), ["Pixel 8-14", "Pixel 8-15", "iPhone 16-18"]);
  assert.deepEqual(rd.flattenDevices(data, "ios").map((r) => r.device), ["iPhone 16-18"]);
  assert.deepEqual(rd.pickId({ app_url: "lt://APP1", name: "x" }), ["app_url", "lt://APP1"]);
  assert.deepEqual(rd.pickId({ status: "ok", data: { buildId: "B1" } }), ["buildId", "B1"]);
});

test("lt.mjs: EU switch and API bases", () => {
  assert.equal(rd.URLS.manual, "https://manual-api.lambdatest.com");
  assert.equal(rd.URLS.mobile, "https://mobile-api.lambdatest.com/mobile-automation/api/v1");
  assert.equal(rd.URLS.framework, "https://mobile-api.lambdatest.com/framework/v1");
  assert.equal(web.API, "https://api.lambdatest.com/automation/api/v1");
});

test("detect.mjs: finds each real-device route", () => {
  const root = project({
    "app/build.gradle": "dependencies { androidTestImplementation 'androidx.test.espresso:espresso-core:3.5.1' }",
    "app/src/androidTest/java/ExampleTest.kt": "class ExampleTest",
    "ios/MyApp.xcodeproj/project.pbxproj": "",
    "ios/MyAppUITests/LoginTests.swift": "import XCTest",
    "appium/requirements.txt": "Appium-Python-Client==3.1.0\npytest",
    "appium/test_login.py": "from appium import webdriver\ncaps = {'app': 'lt://APP1', 'isRealMobile': True}",
    "web/test_mobile_web.py": "caps = {'deviceName': 'Galaxy S24', 'isRealMobile': True, 'browserName': 'Chrome'}",
    ".maestro/login.yaml": "appId: com.example\n---\n- launchApp\n",
    "app/src/main/res/values/config.xml": "<string name=\"api\">http://10.0.2.2:8080</string>",
  });
  const r = detect(root);
  const routes = r.routes.map((x) => x.route).sort();
  assert.deepEqual(routes, ["appium", "espresso", "maestro", "mobile-web", "xcuitest"]);
  assert.ok(r.localhostReferences.some((f) => f.endsWith("config.xml")));
  assert.ok(r.alreadyOnTestMu.some((f) => f.endsWith("test_login.py")));
});

test("detect.mjs: Flutter projects are not reported as plain Espresso", () => {
  const root = project({
    "pubspec.yaml": "name: app\ndependencies:\n  flutter:\n    sdk: flutter\n",
    "integration_test/app_test.dart": "void main() {}",
    "android/app/src/androidTest/java/MainActivityTest.java": "@RunWith(FlutterTestRunner.class)",
  });
  assert.deepEqual(detect(root).routes.map((x) => x.route), ["flutter"]);
});

test("detect-web.mjs: frameworks, languages and quick paths", () => {
  const root = project({
    "package.json": JSON.stringify({ devDependencies: { "@playwright/test": "1.53.0", cypress: "13.15.0" }, scripts: { "test:e2e": "playwright test" } }),
    "playwright.config.ts": "export default { use: { baseURL: 'http://localhost:3000' } }",
    "cypress.config.js": "module.exports = {}",
    "selenium/pom.xml": "<dependency><groupId>org.seleniumhq.selenium</groupId></dependency><dependency><groupId>org.testng</groupId></dependency>",
    "selenium/src/test/java/BaseTest.java": "driver = new ChromeDriver();",
    "py/requirements.txt": "selenium==4.27.0\npytest",
    "codecept.conf.js": "exports.config = { helpers: {} }",
  });
  const r = detectWeb(root);
  const got = Object.fromEntries(r.frameworks.map((f) => [f.framework + ":" + f.language, f]));
  assert.ok(got["playwright:node"]);
  assert.ok(got["cypress:node"]);
  assert.ok(got["selenium:java"]);
  assert.equal(got["selenium:java"].runner, "testng");
  assert.ok(got["selenium:java"].driverCreation.some((f) => f.endsWith("BaseTest.java")));
  assert.ok(!r.frameworks.some((f) => f.framework === "webdriverio"), "a codecept config is not WebdriverIO");
  assert.ok(r.localUrls.some((u) => u.startsWith("http://localhost:3000")));
  assert.match(got["playwright:node"].quickPath, /playwright-node-sdk/);
});

test("lt-web.mjs: argument parsing and log names", () => {
  const a = web.parseArgs(["session", "ABC", "--log", "console"]);
  assert.deepEqual(a._, ["session", "ABC"]);
  assert.equal(a.log, "console");
  assert.deepEqual(web.LOGS, ["command", "selenium", "network", "console"]);
});
