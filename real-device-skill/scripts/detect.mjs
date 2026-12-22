#!/usr/bin/env node
// Looks at a project and reports which real-device route fits it. Read-only, no network.
//   node detect.mjs [project-dir]      prints JSON
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";

const SKIP = new Set([".git", "node_modules", ".gradle", "Pods", "DerivedData", ".dart_tool", "venv", ".venv", "__pycache__", "target", ".idea", "vendor"]);
const MAX_FILES = 20000;
const TEXT_LIMIT = 256 * 1024;

export function walk(root) {
  const files = [];
  const dirs = [];
  const stack = [root];
  while (stack.length && files.length < MAX_FILES) {
    const dir = stack.pop();
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const p = join(dir, e.name);
      if (e.isDirectory()) {
        if (SKIP.has(e.name)) continue;
        dirs.push(relative(root, p).split(sep).join("/"));
        // An .xcodeproj is a folder; list it but don't descend.
        if (!e.name.endsWith(".xcodeproj") && !e.name.endsWith(".xcworkspace")) stack.push(p);
      } else if (e.isFile()) files.push(relative(root, p).split(sep).join("/"));
    }
  }
  return { files, dirs };
}

function read(root, rel) {
  try {
    const p = join(root, rel);
    if (statSync(p).size > TEXT_LIMIT) return "";
    return readFileSync(p, "utf8");
  } catch { return ""; }
}

const has = (list, re) => list.filter((f) => re.test(f));

export function detect(root) {
  const { files, dirs } = walk(root);
  const text = (re) => has(files, re).map((f) => [f, read(root, f)]);
  const manifests = text(/(^|\/)(package\.json|requirements[^/]*\.txt|pyproject\.toml|Pipfile|pom\.xml|build\.gradle(\.kts)?|Gemfile|[^/]+\.csproj|pubspec\.yaml)$/);
  const matchIn = (re) => manifests.filter(([, t]) => re.test(t)).map(([f]) => f);

  const routes = [];

  // Appium (native or hybrid app, any language)
  const appium = matchIn(/["']?(appium|webdriverio|io\.appium|Appium-Python-Client|appium_lib|Appium\.WebDriver|appium-python-client)["']?/i)
    .filter((f) => /appium/i.test(read(root, f)));
  const appiumCode = has(files, /\.(java|kt|py|js|ts|rb|cs)$/).filter((f) => /appium|UiAutomator2|XCUITest|AndroidDriver|IOSDriver|wdio/i.test(f) || /io\.appium|from appium|appium:|UiAutomator2Options|XCUITestOptions/.test(read(root, f))).slice(0, 15);
  if (appium.length || appiumCode.length) routes.push({ route: "appium", evidence: [...appium, ...appiumCode].slice(0, 10) });

  // Espresso (Android instrumentation tests)
  const espresso = [...matchIn(/androidx\.test\.espresso|espresso-core/), ...dirs.filter((d) => /(^|\/)src\/androidTest$/.test(d))];
  const isFlutter = files.some((f) => /(^|\/)pubspec\.yaml$/.test(f) && /flutter/.test(read(root, f)));
  if (espresso.length && !isFlutter) routes.push({ route: "espresso", evidence: espresso.slice(0, 10) });

  // XCUITest (iOS UI tests)
  const xcodeproj = dirs.filter((d) => d.endsWith(".xcodeproj"));
  const uiTests = dirs.filter((d) => /UITests?$/.test(d));
  if (xcodeproj.length && uiTests.length && !isFlutter) routes.push({ route: "xcuitest", evidence: [...xcodeproj, ...uiTests].slice(0, 10) });

  // Flutter integration tests
  if (isFlutter && dirs.some((d) => /(^|\/)integration_test$/.test(d))) {
    routes.push({ route: "flutter", evidence: [...has(files, /(^|\/)pubspec\.yaml$/), ...dirs.filter((d) => /integration_test$/.test(d))].slice(0, 10) });
  }

  // Maestro flows
  const maestro = [...dirs.filter((d) => /(^|\/)\.maestro$/.test(d)), ...has(files, /\.ya?ml$/).filter((f) => /^\s*appId:/m.test(read(root, f)) && /^\s*-\s*launchApp/m.test(read(root, f)))];
  if (maestro.length) routes.push({ route: "maestro", evidence: maestro.slice(0, 10) });

  // Mobile web: browser tests that already target phones, or a web suite the user may want on phones
  const pwConfig = has(files, /(^|\/)playwright\.config\.(t|j|mj|cj)s$/);
  // A phone-targeting script with no app capability is a mobile web test.
  const webOnPhones = has(files, /\.(js|ts|py|java|cs|rb)$/).filter((f) => {
    const t = read(root, f);
    if (/devices\[["'](iPhone|Pixel|Galaxy)/.test(t)) return true;
    if (!/isRealMobile|deviceName/.test(t)) return false;
    if (/["']app["']\s*[:=,]|appium:app|setApp\(|\.app\s*=/.test(t)) return false;
    return /isRealMobile|browserName/.test(t);
  }).slice(0, 10);
  if (webOnPhones.length || pwConfig.length) routes.push({ route: "mobile-web", evidence: [...webOnPhones, ...pwConfig].slice(0, 10), note: pwConfig.length && !webOnPhones.length ? "Playwright project found; mobile web only if the user wants these tests on real phones" : undefined });

  const artifacts = has(files, /\.(apk|aab|ipa)$|(^|\/)[^/]*\.app\.zip$/).filter((f) => !/node_modules/.test(f)).slice(0, 20);
  const testSuiteArtifacts = artifacts.filter((f) => /androidTest|test|UITests|Runner/i.test(f.split("/").pop()));

  const already = has(files, /\.(js|ts|py|java|kt|cs|rb|json|ya?ml|properties)$/)
    .filter((f) => /mobile-hub\.lambdatest\.com|isRealMobile|lt:\/\/APP|LT:Options|lt:options/i.test(read(root, f)))
    .slice(0, 10);

  const localRefs = has(files, /\.(json|ya?ml|properties|env|xml|gradle|kts|plist|dart|js|ts|py|java|kt|swift)$/)
    .filter((f) => !/\.lock$|package-lock/.test(f))
    .filter((f) => /(https?:\/\/)(localhost|127\.0\.0\.1|10\.0\.2\.2|0\.0\.0\.0)(:\d+)?/.test(read(root, f)))
    .slice(0, 10);

  const ci = has(files, /^\.github\/workflows\/.+\.ya?ml$|(^|\/)(Jenkinsfile|\.gitlab-ci\.yml|bitrise\.yml|azure-pipelines\.yml|\.circleci\/config\.yml)$/);

  return {
    root,
    routes,
    artifacts: { all: artifacts, likelyTestSuites: testSuiteArtifacts },
    alreadyOnTestMu: already,
    localhostReferences: localRefs,
    ci,
    noTestsFound: routes.length === 0,
    nextStep: routes.length
      ? `Confirm the route with the user: ${routes.map((r) => r.route).join(", ")}`
      : "No mobile tests found. Offer an official TestMu AI sample (lt.mjs samples, reference/samples.md), or ask where the tests are (Appium, Espresso, XCUITest, Flutter, Maestro or mobile web).",
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(detect(process.argv[2] || process.cwd()), null, 2));
}
