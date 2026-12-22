#!/usr/bin/env node
// Looks at a project and reports which web automation setup it has and how to move it to TestMu AI.
// Read-only, no network.   node detect-web.mjs [project-dir]   prints JSON
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";

const SKIP = new Set([".git", "node_modules", "venv", ".venv", "__pycache__", "target", "build", "dist", ".idea", "vendor", "bin", "obj", "playwright-report", "test-results", "coverage"]);
const MAX_FILES = 20000;

export function walk(root) {
  const files = [];
  const stack = [root];
  while (stack.length && files.length < MAX_FILES) {
    const dir = stack.pop();
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const p = join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP.has(e.name)) stack.push(p); }
      else if (e.isFile()) files.push(relative(root, p).split(sep).join("/"));
    }
  }
  return files;
}

function read(root, rel) {
  try {
    const p = join(root, rel);
    return statSync(p).size > 256 * 1024 ? "" : readFileSync(p, "utf8");
  } catch { return ""; }
}

function pkgInfo(root, files) {
  const pkgs = files.filter((f) => /(^|\/)package\.json$/.test(f)).map((f) => {
    try { return { file: f, json: JSON.parse(read(root, f)) }; } catch { return null; }
  }).filter(Boolean);
  const deps = {};
  const scripts = {};
  for (const { file, json } of pkgs) {
    Object.assign(deps, json.dependencies, json.devDependencies);
    for (const [k, v] of Object.entries(json.scripts || {})) scripts[`${file}:${k}`] = v;
  }
  return { deps, scripts };
}

export function detect(root) {
  const files = walk(root);
  const { deps, scripts } = pkgInfo(root, files);
  const manifests = files.filter((f) => /(^|\/)(requirements[^/]*\.txt|pyproject\.toml|Pipfile|pom\.xml|build\.gradle(\.kts)?|Gemfile|[^/]+\.csproj)$/.test(f));
  const manifestText = manifests.map((f) => [f, read(root, f)]);
  const KINDS = {
    python: /(^|\/)(requirements[^/]*\.txt|pyproject\.toml|Pipfile)$/,
    java: /(^|\/)(pom\.xml|build\.gradle(\.kts)?)$/,
    dotnet: /\.csproj$/,
    ruby: /(^|\/)Gemfile$/,
  };
  const inManifests = (re, kind) => [...new Set(manifestText.filter(([f, t]) => (!kind || KINDS[kind].test(f)) && re.test(t)).map(([f]) => f))];
  const codeFiles = files.filter((f) => /\.(js|ts|mjs|cjs|py|java|kt|cs|rb)$/.test(f));
  const codeHits = (re, n = 10) => {
    const hits = [];
    for (const f of codeFiles) {
      if (hits.length >= n) break;
      if (re.test(read(root, f))) hits.push(f);
    }
    return hits;
  };

  const frameworks = [];

  const pwConfig = files.filter((f) => /(^|\/)playwright\.config\.(t|j|mj|cj)s$/.test(f));
  const pwPy = inManifests(/\bplaywright\b|pytest-playwright/i, "python");
  const pwJava = inManifests(/com\.microsoft\.playwright/, "java");
  const pwNet = inManifests(/Microsoft\.Playwright/, "dotnet");
  if (deps["@playwright/test"] || deps.playwright || pwConfig.length || pwPy.length || pwJava.length || pwNet.length) {
    frameworks.push({
      framework: "playwright",
      language: deps["@playwright/test"] || deps.playwright || pwConfig.length ? "node" : pwPy.length ? "python" : pwJava.length ? "java" : "dotnet",
      version: deps["@playwright/test"] || deps.playwright || null,
      runner: deps["@playwright/test"] ? "@playwright/test" : null,
      evidence: [...pwConfig, ...pwPy, ...pwJava, ...pwNet].slice(0, 6),
    });
  }

  const cyConfig = files.filter((f) => /(^|\/)cypress\.config\.(t|j|mj|cj)s$|(^|\/)cypress\.json$/.test(f));
  if (deps.cypress || cyConfig.length) {
    frameworks.push({ framework: "cypress", language: "node", version: deps.cypress || null, evidence: cyConfig.slice(0, 6), legacyConfig: cyConfig.some((f) => f.endsWith("cypress.json")) });
  }

  const wdioConfig = files.filter((f) => /(^|\/)(wdio\.[^/]*|[^/]*\.conf)\.(t|j|mj|cj)s$/.test(f) && /exports\.config|export const config/.test(read(root, f)) && (/(^|\/)wdio\./.test(f) || /\bspecs\s*:/.test(read(root, f))));
  if (deps["@wdio/cli"] || deps.webdriverio || wdioConfig.length) {
    frameworks.push({ framework: "webdriverio", language: "node", version: deps["@wdio/cli"] || deps.webdriverio || null, evidence: wdioConfig.slice(0, 6) });
  }

  const selJava = inManifests(/org\.seleniumhq\.selenium|selenium-java/, "java");
  const selPy = inManifests(/^\s*selenium\b|["']selenium["'<>=~ ]/im, "python");
  const selNet = inManifests(/Selenium\.WebDriver/, "dotnet");
  const selRb = inManifests(/selenium-webdriver/, "ruby");
  const selNode = deps["selenium-webdriver"] ? ["package.json"] : [];
  const selenium = [...selJava, ...selPy, ...selNet, ...selRb, ...selNode];
  if (selenium.length) {
    const testng = inManifests(/org\.testng/, "java").length > 0;
    const junit = inManifests(/junit-jupiter|junit:junit|org\.junit/, "java").length > 0;
    frameworks.push({
      framework: "selenium",
      language: selJava.length ? "java" : selPy.length ? "python" : selNet.length ? "csharp" : selRb.length ? "ruby" : "node",
      runner: testng ? "testng" : junit ? "junit" : inManifests(/pytest/, "python").length ? "pytest" : null,
      driverCreation: codeHits(/new\s+(Chrome|Firefox|Edge|Safari)Driver\s*\(|webdriver\.(Chrome|Firefox|Edge|Safari)\s*\(|new\s+Builder\(\)\.forBrowser|RemoteWebDriver\s*\(|webdriver\.Remote\s*\(/, 10),
      evidence: selenium.slice(0, 6),
    });
  }

  const already = files
    .filter((f) => /\.(js|ts|mjs|cjs|py|java|kt|cs|rb|json|ya?ml|properties|xml)$/.test(f))
    .filter((f) => !/(^|\/)package-lock\.json$/.test(f))
    .filter((f) => /hub\.lambdatest\.com|cdp\.lambdatest\.com|LT:Options|lt:options|lambdatest-config\.json|playwright-node-sdk|lambdatest-selenium-java-sdk/i.test(read(root, f)) || /(^|\/)(lambdatest\.yml|lambdatest-config\.json|hyperexecute\.ya?ml)$/.test(f))
    .slice(0, 12);

  const localUrls = [...new Set(
    files.filter((f) => /\.(js|ts|mjs|cjs|py|java|cs|rb|json|ya?ml|properties|env)$/.test(f) && !/package-lock|yarn\.lock/.test(f))
      .flatMap((f) => (read(root, f).match(/https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?/g) || []).map((u) => `${u} (${f})`))
  )].slice(0, 10);

  const testScripts = Object.fromEntries(Object.entries(scripts).filter(([k, v]) => /test|e2e|cypress|playwright|wdio/i.test(k) || /playwright|cypress|wdio|jest|mocha/.test(v)));

  const ci = files.filter((f) => /^\.github\/workflows\/.+\.ya?ml$|(^|\/)(Jenkinsfile|\.gitlab-ci\.yml|azure-pipelines\.yml|\.circleci\/config\.yml|bitbucket-pipelines\.yml)$/.test(f));

  const quickPath = {
    playwright: "Node: @lambdatest/playwright-node-sdk (lambdatest.yml, no code change). Other languages: connect to wss://cdp.lambdatest.com/playwright",
    cypress: "lambdatest-cypress-cli (lambdatest-config.json, no code change)",
    webdriverio: "Separate wdio config pointing at hub.lambdatest.com",
    selenium: "Swap the driver for RemoteWebDriver on https://hub.lambdatest.com/wd/hub; Java + TestNG can use the Selenium Java SDK (no code change)",
  };

  return {
    root,
    frameworks: frameworks.map((f) => ({ ...f, quickPath: quickPath[f.framework] })),
    alreadyOnTestMu: already,
    localUrls,
    testScripts,
    ci,
    noTestsFound: frameworks.length === 0,
    nextStep: frameworks.length
      ? `Confirm with the user which suite to run first: ${frameworks.map((f) => `${f.framework} (${f.language})`).join(", ")}`
      : "No Selenium, Playwright, Cypress or WebdriverIO setup found. Offer an official TestMu AI sample (lt-web.mjs samples, reference/samples.md), ask where the tests are, or hand over to a framework skill to write them.",
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(detect(process.argv[2] || process.cwd()), null, 2));
}
