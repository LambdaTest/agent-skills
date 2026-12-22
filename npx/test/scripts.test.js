// Tests the helper scripts the two skills ship (no network: only parsing, payloads and detection).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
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

// The "try a sample" path: registries, the samples command (no network, no credentials) and fixup application.
const { SAMPLES: rdSamples, APPS } = await import(pathToFileURL(join(repo, "real-device-skill/scripts/samples.mjs")).href);
const { SAMPLES: webSamples } = await import(pathToFileURL(join(repo, "web-automation-skill/scripts/samples-web.mjs")).href);
const RD = "real-device-skill/scripts/lt.mjs";
const WEB = "web-automation-skill/scripts/lt-web.mjs";
const LANGUAGES = ["java", "python", "javascript"];

function checkEntry(x, platforms, frameworks) {
  for (const k of ["id", "repo", "branch", "install", "run", "build"]) assert.ok(typeof x[k] === "string" && x[k].length, `${x.id}: ${k}`);
  assert.ok(LANGUAGES.includes(x.language), `${x.id}: language`);
  assert.ok(platforms.includes(x.platform), `${x.id}: platform`);
  assert.ok(frameworks.includes(x.framework), `${x.id}: framework`);
  assert.match(x.repo, /^https:\/\/github\.com\/LambdaTest\/[\w.-]+$/, `${x.id}: official repo`);
  assert.ok(Array.isArray(x.requires) && x.requires.includes("git"), `${x.id}: requires`);
  assert.ok(Array.isArray(x.notes), `${x.id}: notes`);
  assert.equal(typeof x.default, "boolean", `${x.id}: default`);
  if (x.subdir !== undefined) assert.ok(typeof x.subdir === "string" && x.subdir.length, `${x.id}: subdir`);
  for (const f of x.fixups) {
    for (const k of ["file", "find", "replace", "why"]) assert.ok(typeof f[k] === "string" && f[k].trim().length, `${x.id}: fixup ${k}`);
    assert.notEqual(f.find, f.replace, `${x.id}: fixup changes nothing`);
  }
}

test("samples.mjs: every real-device entry is complete and uploads the sample app", () => {
  const ids = rdSamples.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length, "unique ids");
  for (const x of rdSamples) {
    checkEntry(x, ["android", "ios"], ["appium"]);
    assert.deepEqual(x.app, APPS[x.platform]);
    assert.match(x.app.url, /^https:\/\/.+\.(apk|ipa)$/);
    assert.ok(x.fixups.some((f) => f.replace.includes("{APP_ID}")), `${x.id}: {APP_ID} fixup`);
    const tokens = x.fixups.flatMap((f) => [...f.replace.matchAll(/\{([A-Z_]+)\}/g)].map((m) => m[1]));
    assert.deepEqual([...new Set(tokens)].sort(), ["APP_ID", "DEVICE_NAME", "PLATFORM_VERSION"], `${x.id}: tokens`);
  }
  for (const lang of LANGUAGES) {
    for (const os of ["android", "ios"]) assert.equal(rdSamples.filter((x) => x.language === lang && x.platform === os).length, 1, `${lang} ${os}`);
    const defaults = rdSamples.filter((x) => x.language === lang && x.default);
    assert.deepEqual(defaults.map((x) => x.platform), ["android"], `${lang}: Android is the default`);
  }
  assert.ok(rdSamples.filter((x) => x.platform === "ios").every((x) => x.notes.some((n) => /experimental/i.test(n))));
});

test("samples-web.mjs: every web entry is complete, Selenium is the default per language", () => {
  const ids = webSamples.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length, "unique ids");
  for (const x of webSamples) {
    checkEntry(x, ["browser"], ["selenium", "playwright"]);
    assert.ok(!x.fixups.some((f) => /\{[A-Z_]+\}/.test(f.replace)), `${x.id}: no tokens in web fixups`);
  }
  for (const lang of LANGUAGES) {
    assert.deepEqual(webSamples.filter((x) => x.language === lang && x.default).map((x) => x.framework), ["selenium"], lang);
    assert.equal(webSamples.filter((x) => x.language === lang && x.framework === "playwright").length, 1, `${lang} playwright`);
  }
  assert.match(webSamples.find((x) => x.id === "selenium-java").run, /-Dsuite=single\.xml/);
});

test("lt.mjs samples: lists and filters with no credentials", () => {
  const all = noCreds(RD, "samples");
  assert.equal(all.status, 0, all.stderr);
  for (const x of rdSamples) assert.match(all.stdout, new RegExp(`^${x.id}`, "m"));
  for (const lang of LANGUAGES) {
    const r = noCreds(RD, "samples", "--lang", lang);
    assert.equal(r.status, 0, r.stderr);
    const shown = rdSamples.filter((x) => new RegExp(`^${x.id}\\b`, "m").test(r.stdout)).map((x) => x.language);
    assert.deepEqual([...new Set(shown)], [lang]);
    assert.match(r.stdout, /upload-app https:\/\//);
  }
  const one = noCreds(RD, "samples", "--lang", "py", "--platform", "ios", "--json");
  assert.equal(one.status, 0, one.stderr);
  const parsed = JSON.parse(one.stdout);
  assert.deepEqual(parsed.map((x) => x.id), ["appium-python-ios"]);
  assert.deepEqual(Object.keys(parsed[0]).sort(), Object.keys(rdSamples.find((x) => x.id === "appium-python-ios")).sort());
  assert.equal(JSON.parse(noCreds(RD, "samples", "--json").stdout).length, rdSamples.length);
  const bad = noCreds(RD, "samples", "--lang", "ruby");
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /--lang must be java, python or javascript/);
  assert.equal(noCreds(RD, "samples", "--platform", "windows").status, 1);
});

test("lt-web.mjs samples: lists and filters with no credentials", () => {
  const all = noCreds(WEB, "samples");
  assert.equal(all.status, 0, all.stderr);
  for (const x of webSamples) assert.match(all.stdout, new RegExp(`^${x.id}`, "m"));
  for (const lang of LANGUAGES) {
    const r = JSON.parse(noCreds(WEB, "samples", "--lang", lang, "--json").stdout);
    assert.deepEqual([...new Set(r.map((x) => x.language))], [lang]);
    assert.equal(r.length, 2);
  }
  const pw = JSON.parse(noCreds(WEB, "samples", "--framework", "playwright", "--json").stdout);
  assert.deepEqual(pw.map((x) => x.id).sort(), ["playwright-java", "playwright-javascript", "playwright-python"]);
  assert.ok(pw.every((x) => x.repo === "https://github.com/LambdaTest/playwright-sample"));
  const sel = noCreds(WEB, "samples", "--lang", "python", "--framework", "selenium");
  assert.equal(sel.status, 0, sel.stderr);
  assert.match(sel.stdout, /^selenium-python {3}\(default for python\)/m);
  assert.equal(noCreds(WEB, "samples", "--framework", "cypress").status, 1);
  assert.equal(noCreds(WEB, "samples", "--id", "nope").status, 1);
});

test("lt.mjs samples --apply: fills tokens, all or nothing", () => {
  const x = rdSamples.find((s) => s.id === "appium-python-android");
  const file = x.fixups[0].file;
  const original = `caps = {\n${x.fixups.map((f) => `    ${f.find},`).join("\n")}\n}\n`;
  const root = project({ [file]: original });
  const sets = ["--set", "APP_ID=lt://APP1016", "--set", "DEVICE_NAME=Galaxy S24", "--set", "PLATFORM_VERSION=14"];
  const read = () => readFileSync(join(root, file), "utf8");

  const missing = noCreds(RD, "samples", "--id", x.id, "--apply", root, "--set", "APP_ID=lt://APP1016");
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /needs --set DEVICE_NAME=/);
  assert.equal(read(), original);

  const quoted = noCreds(RD, "samples", "--id", x.id, "--apply", root, ...sets.slice(0, 2), "--set", 'DEVICE_NAME=a"b', ...sets.slice(4));
  assert.equal(quoted.status, 1);
  assert.equal(read(), original);
  const notLt = noCreds(RD, "samples", "--id", x.id, "--apply", root, "--set", "APP_ID=APP1016", ...sets.slice(2));
  assert.equal(notLt.status, 1);
  assert.match(notLt.stderr, /APP_ID must be the lt:\/\//);

  const ok = noCreds(RD, "samples", "--id", x.id, "--apply", root, ...sets);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(read(), /"app": "lt:\/\/APP1016"/);
  assert.match(read(), /"deviceName": "Galaxy S24"/);
  assert.match(read(), /"platformVersion": "14"/);

  const again = noCreds(RD, "samples", "--id", x.id, "--apply", root, ...sets);
  assert.equal(again.status, 1);
  assert.match(again.stderr, /no file changed[\s\S]*found it 0 times/);

  const twice = project({ [file]: original + original });
  const dup = noCreds(RD, "samples", "--id", x.id, "--apply", twice, ...sets);
  assert.equal(dup.status, 1);
  assert.match(dup.stderr, /found it 2 times/);
  assert.equal(readFileSync(join(twice, file), "utf8"), original + original);
  assert.equal(noCreds(RD, "samples", "--apply", root).status, 1, "--apply needs --id");
});

test("lt-web.mjs samples --apply: subdir and several fixups in one file", () => {
  const x = webSamples.find((s) => s.id === "playwright-java");
  const file = join(x.subdir, x.fixups[0].file);
  const root = project({ [file]: x.fixups.map((f) => f.find).join("\n") + "\n" });
  const r = noCreds(WEB, "samples", "--id", x.id, "--apply", root);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(root, file), "utf8"), x.fixups.map((f) => f.replace).join("\n") + "\n");
  const none = noCreds(WEB, "samples", "--id", "selenium-javascript", "--apply", root);
  assert.equal(none.status, 0, none.stderr);
});

test("detect: reports noTestsFound for an empty project only", () => {
  const empty = project({ "README.md": "# nothing here" });
  assert.equal(detect(empty).noTestsFound, true);
  assert.match(detect(empty).nextStep, /official TestMu AI sample/);
  assert.equal(detectWeb(empty).noTestsFound, true);
  assert.match(detectWeb(empty).nextStep, /official TestMu AI sample/);
  assert.equal(detect(project({ "requirements.txt": "Appium-Python-Client==3.1.0", "t.py": "from appium import webdriver" })).noTestsFound, false);
  assert.equal(detectWeb(project({ "requirements.txt": "selenium==4.27.0" })).noTestsFound, false);
});

test("sample files: no em or en dashes", () => {
  for (const f of ["real-device-skill/scripts/samples.mjs", "web-automation-skill/scripts/samples-web.mjs", "real-device-skill/reference/samples.md", "web-automation-skill/reference/samples.md", "real-device-skill/SKILL.md", "web-automation-skill/SKILL.md"]) {
    assert.doesNotMatch(readFileSync(join(repo, f), "utf8"), /[\u2013\u2014]/, f);
  }
});
