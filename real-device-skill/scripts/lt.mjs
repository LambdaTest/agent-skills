#!/usr/bin/env node
// TestMu AI (formerly LambdaTest) Real Device Cloud helper. Node 18+, no dependencies.
// Reads LT_USERNAME and LT_ACCESS_KEY from the environment and never prints the key.
// Set LT_REGION=eu to use the EU data centre endpoints.
//
//   node lt.mjs check
//        Prints a WARNING when the plan has real device concurrency 0 (no real-device app automation).
//        Prints a FREE PLAN line when the account runs on the free device pool.
//   node lt.mjs devices [--os android|ios] [--region us|eu|ap] [--grep <text>] [--json]
//   node lt.mjs apps [--os android|ios] [--json]
//   node lt.mjs upload-app <file|https-url> [--name <name>] [--custom-id <id>] [--team]
//   node lt.mjs upload-framework <file> --type espresso-android|xcuit-ios|flutter-android|flutter-ios [--name <name>]
//   node lt.mjs run <espresso|xcui|flutter-android|flutter-ios> --suite lt://... [--app lt://...]
//        --device "Pixel 8-14" [--device ...] [--build <name>] [--tunnel <tunnelName>] [--set key=value ...]
//   node lt.mjs builds [--limit 10] [--json]
//   node lt.mjs build <build_id> [--framework]
//   node lt.mjs sessions --build <build_id> [--json]
//   node lt.mjs session <session_id> [--log command|appium|network|devicelog]
//   node lt.mjs samples [--lang java|python|javascript] [--platform android|ios] [--id <id>] [--json]
//        Official sample projects for users with no app or tests yet (no network, no credentials).
//   node lt.mjs samples --id <id> --apply <clone dir> --set APP_ID=lt://... --set DEVICE_NAME=... --set PLATFORM_VERSION=...
//        Applies the sample's fixups; changes nothing unless every find string matches exactly once.
import * as fs from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { SAMPLES } from "./samples.mjs";

const STAGE = process.env.TESTMUAI_ENV === "stage";
const EU = !STAGE && (process.env.LT_REGION || "").toLowerCase() === "eu";
const host = (name) => `https://${EU ? "eu-" : ""}${name}.lambdatest.com`;
const STAGE_HOST = "lambdatestinternal.com";
export const URLS = STAGE
  ? {
      manual: `https://stage-app-api.${STAGE_HOST}`,
      mobile: `https://stage-mobile-api.${STAGE_HOST}/mobile-automation/api/v1`,
      framework: `https://stage-mobile-api.${STAGE_HOST}/framework/v1`,
      dashboard: `https://stage-appautomation.${STAGE_HOST}/build`,
      accounts: `https://stage-accounts.${STAGE_HOST}`,
    }
  : {
      manual: host("manual-api"),
      mobile: `${host("mobile-api")}/mobile-automation/api/v1`,
      framework: `${host("mobile-api")}/framework/v1`,
      dashboard: "https://appautomation.lambdatest.com/build",
      accounts: host("accounts"),
    };
const HUB = { prod: "mobile-hub.lambdatest.com", stage: `stage-mobile-hub.${STAGE_HOST}` };
export const FRAMEWORK_RUNS = {
  espresso: { path: "espresso/build", needsApp: true },
  xcui: { path: "xcui/build", needsApp: true },
  "flutter-android": { path: "flutter/android/build", needsApp: true },
  "flutter-ios": { path: "flutter/ios/build", needsApp: false },
};
export const UPLOAD_TYPES = ["espresso-android", "xcuit-ios", "flutter-android", "flutter-ios"];

export function parseArgs(argv) {
  const out = { _: [], device: [], set: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { out._.push(a); continue; }
    const key = a.slice(2);
    const next = argv[i + 1];
    const flag = next === undefined || next.startsWith("--");
    const value = flag ? true : (i++, next);
    if (Array.isArray(out[key])) out[key].push(value);
    else out[key] = value;
  }
  return out;
}

function fail(message, code = 1) {
  console.error(`error: ${message}`);
  process.exit(code);
}

function auth() {
  const user = process.env.LT_USERNAME;
  const key = process.env.LT_ACCESS_KEY;
  if (!user || !key) {
    fail("LT_USERNAME and LT_ACCESS_KEY are not set. Get them at https://accounts.lambdatest.com/security and export them in your shell (never paste the key into chat or commit it).", 2);
  }
  return "Basic " + Buffer.from(`${user}:${key}`).toString("base64");
}

async function call(method, url, { json, form } = {}) {
  const headers = { Authorization: auth() };
  let body;
  if (json) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  if (form) body = form;
  const res = await fetch(url, { method, headers, body });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) {
    const hint = res.status === 401 ? " (check LT_USERNAME / LT_ACCESS_KEY)" : "";
    fail(`${method} ${url.split("?")[0]} -> HTTP ${res.status}${hint}\n${typeof data === "string" ? data.slice(0, 800) : JSON.stringify(data, null, 2).slice(0, 800)}`);
  }
  return data;
}

const print = (data) => console.log(typeof data === "string" ? data : JSON.stringify(data, null, 2));

const ID_KEYS = ["build_id", "buildId", "BuildID", "test_id", "session_id", "sessionId", "app_url", "appUrl", "app_id", "appId", "id"];

const firstOf = (row, keys) => {
  for (const k of keys) if (row[k] !== undefined && row[k] !== null && row[k] !== "" && typeof row[k] !== "object") return String(row[k]);
};

// One line per row: id, name, status, duration, created, remark, device/browser, dashboard URL (whatever the row has).
// Returns null when the response is not a list, so the caller can print it raw.
export function formatList(data, label) {
  const d = data && typeof data === "object" && !Array.isArray(data) && "data" in data ? data.data : data;
  const rows = Array.isArray(d) ? d : d && typeof d === "object" ? [d.builds, d.sessions, d.apps, d.data].find(Array.isArray) : d === null ? [] : undefined;
  if (!rows) return null;
  if (!rows.length) return `No ${label} found.`;
  return rows.map((r) => {
    const duration = firstOf(r, ["duration"]);
    return [
      firstOf(r, ID_KEYS),
      firstOf(r, ["name", "app_name", "appName", "build_name", "test_name"]),
      firstOf(r, ["status_ind", "status"]),
      duration && `duration ${duration}`,
      firstOf(r, ["device", "device_name", "deviceName", "browser", "os", "platform_name"]),
      firstOf(r, ["create_timestamp", "created_at", "createdAt", "created"]),
      firstOf(r, ["remark"]) && `remark: ${firstOf(r, ["remark"])}`,
      firstOf(r, ["dashboard_url"]),
    ].filter(Boolean).join("  ");
  }).join("\n");
}

// Compact list by default, raw JSON with --json (or when the response is not a list).
function printList(data, label, args) {
  const text = args.json ? null : formatList(data, label);
  if (text === null) return print(data);
  console.log(text);
}

// The device list format is not documented in detail, so flatten whatever comes back into "Name-Version" strings.
export function flattenDevices(data, os) {
  const rows = [];
  const walk = (node, platform) => {
    if (Array.isArray(node)) return node.forEach((n) => walk(n, platform));
    if (!node || typeof node !== "object") return;
    const name = node.deviceName ?? node.device_name ?? node.name;
    const versions = node.platformVersion ?? node.osVersion ?? node.os_version ?? node.version ?? node.versions;
    const plat = String(node.platformName ?? node.os ?? node.platform ?? platform ?? "").toLowerCase();
    if (typeof name === "string" && versions !== undefined) {
      for (const v of [].concat(versions)) {
        const version = typeof v === "object" && v ? v.version ?? v.platformVersion ?? JSON.stringify(v) : v;
        rows.push({ os: plat, device: `${name}-${version}` });
      }
      return;
    }
    for (const [k, v] of Object.entries(node)) walk(v, /android|ios/i.test(k) ? k.toLowerCase() : platform);
  };
  walk(data);
  const seen = new Set();
  return rows
    .filter((r) => !os || !r.os || r.os.includes(os))
    .filter((r) => (seen.has(r.device) ? false : seen.add(r.device)));
}

async function fileOrUrlForm(target, fields) {
  const form = new FormData();
  if (/^https?:\/\//.test(target)) {
    form.append("url", target);
  } else {
    const info = await stat(target).catch(() => fail(`file not found: ${target}`));
    if (info.size > 1024 ** 3) fail(`${target} is over the 1 GB upload limit`);
    const blob = fs.openAsBlob ? await fs.openAsBlob(target) : new Blob([await readFile(target)]);
    form.append("appFile", blob, basename(target));
  }
  for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== true) form.append(k, String(v));
  return form;
}

export function buildRunBody(kind, args) {
  const run = FRAMEWORK_RUNS[kind];
  if (!run) fail(`unknown run kind "${kind}". Use one of: ${Object.keys(FRAMEWORK_RUNS).join(", ")}`);
  if (!args.suite || args.suite === true) fail("--suite lt://... is required (the uploaded test suite)");
  if (run.needsApp && (!args.app || args.app === true)) fail("--app lt://... is required (the uploaded app)");
  if (!args.device.length) fail('at least one --device "Name-Version" is required, e.g. --device "Pixel 8-14"');
  const body = {
    testSuite: args.suite,
    device: args.device,
    build: typeof args.build === "string" ? args.build : `${kind} run`,
    deviceLog: true,
    video: true,
    network: false,
    queueTimeout: 10800,
    idleTimeout: 150,
  };
  if (run.needsApp) body.app = args.app;
  if (typeof args.tunnel === "string") { body.tunnel = true; body.tunnelName = args.tunnel; }
  for (const pair of args.set) {
    const i = String(pair).indexOf("=");
    if (i < 1) fail(`--set expects key=value, got "${pair}"`);
    const k = pair.slice(0, i);
    const raw = pair.slice(i + 1);
    let v = raw;
    try { v = JSON.parse(raw); } catch { /* keep string */ }
    body[k] = v;
  }
  // The XCUI API documents the device log flag in lower case.
  if (kind === "xcui") { body.devicelog = body.deviceLog; delete body.deviceLog; }
  return body;
}

const LANGS = { java: "java", python: "python", py: "python", javascript: "javascript", js: "javascript", node: "javascript" };

export function selectSamples(args, samples = SAMPLES) {
  const lang = typeof args.lang === "string" ? LANGS[args.lang.toLowerCase()] : undefined;
  if (args.lang !== undefined && !lang) fail("--lang must be java, python or javascript");
  const platform = typeof args.platform === "string" ? args.platform.toLowerCase() : undefined;
  if (args.platform !== undefined && !["android", "ios"].includes(platform)) fail("--platform must be android or ios");
  if (args.id !== undefined && !samples.some((x) => x.id === args.id)) fail(`no sample "${args.id}". Known: ${samples.map((x) => x.id).join(", ")}`);
  return samples.filter((x) => (!lang || x.language === lang) && (!platform || x.platform === platform) && (args.id === undefined || x.id === args.id));
}

export function formatSample(x) {
  const lines = [
    `${x.id}${x.default ? `   (default for ${x.language})` : ""}`,
    `  Repo:     ${x.repo} (branch ${x.branch})${x.subdir ? `, folder ${x.subdir}` : ""}`,
    `  Needs:    ${x.requires.join(", ")}`,
    `  Install:  ${x.install}`,
    `  Run:      ${x.run}`,
  ];
  if (x.app) lines.push(`  App:      node lt.mjs upload-app ${x.app.url} --custom-id ${x.app.customId}`);
  lines.push(`  Build:    "${x.build}" (find it with: node lt.mjs builds)`);
  lines.push(`  Fixups:   ${x.fixups.length ? x.fixups.map((f) => `${f.file}: ${f.why}`).join("\n            ") : "none"}`);
  for (const n of x.notes) lines.push(`  Note:     ${n}`);
  return lines.join("\n");
}

const TOKEN = /\{([A-Z_]+)\}/g;

// All or nothing: every find string must occur exactly once, every {TOKEN} must have a safe value.
export function applyFixups(dir, sample, values) {
  const base = sample.subdir ? join(dir, sample.subdir) : dir;
  const problems = [];
  for (const [k, v] of Object.entries(values)) {
    if (/["'`\\\r\n]/.test(v)) problems.push(`${k} must not contain quotes, backslashes or line breaks`);
  }
  if (values.APP_ID !== undefined && !/^lt:\/\/\S+$/.test(values.APP_ID)) problems.push("APP_ID must be the lt://... ID printed by upload-app");
  const files = new Map();
  for (const f of sample.fixups) {
    const path = join(base, f.file);
    if (!files.has(path)) {
      try { files.set(path, fs.readFileSync(path, "utf8")); } catch { problems.push(`${f.file}: file not found in ${base}`); continue; }
    }
    const text = files.get(path);
    const count = text.split(f.find).length - 1;
    if (count !== 1) { problems.push(`${f.file}: expected "${f.find}" once, found it ${count} times`); continue; }
    const missing = [...f.replace.matchAll(TOKEN)].map((m) => m[1]).filter((t) => values[t] === undefined);
    if (missing.length) { problems.push(`${f.file}: needs --set ${missing.map((t) => `${t}=...`).join(" --set ")}`); continue; }
    files.set(path, text.replace(f.find, () => f.replace.replace(TOKEN, (_, t) => values[t])));
  }
  if (STAGE) for (const [path, text] of files) files.set(path, text.split(HUB.prod).join(HUB.stage));
  if (problems.length) return { ok: false, problems };
  for (const [path, text] of files) fs.writeFileSync(path, text);
  return { ok: true, changed: [...files.keys()] };
}

export function planWarning(d) {
  if (Number(d?.max_concurrency) !== 0) return null;
  return "WARNING: this account has real device concurrency 0, so its plan does not include real-device app automation. The grid rejects runs with \"Real Mobile App Automation not allowed on your current plan\". Do not upload, clone or run anything for real devices; upgrade at https://billing.lambdatest.com/billing/plans or use the web automation skill.";
}

// Same rule as the device cloud: a positive monthly free test count means a free organisation.
export function freePlanNote(user) {
  const tests = Number(user?.organization?.plan_attributes?.MAX_FREE_APP_AUTOMATION_TEST_COUNT_PER_MONTH);
  if (!(tests > 0)) return null;
  return `FREE PLAN: ${tests} real-device Appium tests a month, on a small pool of free devices. Use ".*" for both deviceName and platformVersion so any free device can take the test; an exact model may stay queued.`;
}

// Never blocks the check: an account that cannot be read is treated as paid.
async function fetchUser() {
  try {
    const res = await fetch(`${URLS.accounts}/api/user`, { headers: { Authorization: auth() }, signal: AbortSignal.timeout(10000) });
    return res.ok ? JSON.parse(await res.text()) : null;
  } catch { return null; }
}

export function pickId(data) {
  const keys = ["app_url", "appUrl", "app_id", "appId", "buildId", "build_id", "BuildID", "buildID", "id"];
  const seen = [];
  const walk = (n) => {
    if (!n || typeof n !== "object") return;
    for (const k of keys) if (typeof n[k] === "string" || typeof n[k] === "number") seen.push([k, n[k]]);
    Object.values(n).forEach(walk);
  };
  walk(data);
  return seen[0];
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const [cmd, target] = args._;
  switch (cmd) {
    case "check": {
      const data = await call("GET", `${URLS.mobile}/org/concurrency`);
      const d = data?.data ?? data;
      console.log(`Credentials OK for ${process.env.LT_USERNAME}${EU ? " (EU)" : ""}.`);
      console.log(`Real device concurrency: max ${d.max_concurrency ?? "?"}, running ${d.running ?? "?"}, queued ${d.queued ?? "?"} (queue limit ${d.max_queue ?? "?"}).`);
      const warning = planWarning(d);
      if (warning) return console.log(warning);
      const free = freePlanNote(await fetchUser());
      if (free) console.log(free);
      return;
    }
    case "devices": {
      const q = new URLSearchParams();
      if (typeof args.region === "string") q.set("region", args.region);
      if (typeof args.os === "string") q.set("os", args.os);
      const data = await call("GET", `${URLS.mobile}/list?${q}`);
      if (args.json) return print(data);
      let rows = flattenDevices(data, typeof args.os === "string" ? args.os : "");
      if (typeof args.grep === "string") rows = rows.filter((r) => r.device.toLowerCase().includes(args.grep.toLowerCase()));
      if (!rows.length) { console.log("Could not read device names from the response; raw response follows."); return print(data); }
      for (const r of rows) console.log(`${r.os.padEnd(8)} ${r.device}`);
      console.log(`\n${rows.length} device/version pairs. Use the "Name-Version" value with --device, or Name + Version in Appium capabilities.`);
      return;
    }
    case "apps": {
      const types = typeof args.os === "string" ? [args.os] : ["android", "ios"];
      for (const t of types) {
        const data = await call("GET", `${URLS.manual}/app/data?type=${t}&level=user`);
        if (!args.json && types.length > 1) console.log(`${t}:`);
        printList(data, `${t} apps`, args);
      }
      return;
    }
    case "upload-app": {
      if (!target) fail("give the app file (.apk, .aab, .ipa) or a public https URL");
      const form = await fileOrUrlForm(target, {
        name: typeof args.name === "string" ? args.name : basename(target),
        custom_id: args["custom-id"],
        visibility: args.team ? "team" : undefined,
      });
      const data = await call("POST", `${URLS.manual}/app/upload/realDevice`, { form });
      print(data);
      const id = pickId(data);
      if (id) console.log(`\nAPP: ${id[1]}`);
      return;
    }
    case "upload-framework": {
      if (!target) fail("give the file to upload");
      if (!UPLOAD_TYPES.includes(args.type)) fail(`--type must be one of ${UPLOAD_TYPES.join(", ")}`);
      const form = await fileOrUrlForm(target, { type: args.type, name: typeof args.name === "string" ? args.name : undefined });
      const data = await call("POST", `${URLS.manual}/app/uploadFramework`, { form });
      print(data);
      const id = pickId(data);
      if (id) console.log(`\nUPLOADED: ${id[1]}`);
      return;
    }
    case "run": {
      const body = buildRunBody(target, args);
      if (args["dry-run"]) return print(body);
      const data = await call("POST", `${URLS.framework}/${FRAMEWORK_RUNS[target].path}`, { json: body });
      print(data);
      const id = pickId(data);
      if (id) console.log(`\nBUILD: ${id[1]}`);
      console.log(`Dashboard: ${URLS.dashboard}`);
      return;
    }
    case "builds":
      return printList(await call("GET", `${URLS.mobile}/builds?limit=${/^\d+$/.test(String(args.limit)) ? args.limit : 10}`), "builds", args);
    case "build": {
      if (!target) fail("give the build ID");
      const url = args.framework
        ? `${URLS.mobile}/framework/builds/${encodeURIComponent(target)}?include_session=true&limit=500`
        : `${URLS.mobile}/builds/${encodeURIComponent(target)}`;
      return print(await call("GET", url));
    }
    case "sessions": {
      if (typeof args.build !== "string") fail("--build <build_id> is required");
      return printList(await call("GET", `${URLS.mobile}/sessions?build_id=${encodeURIComponent(args.build)}&limit=100`), "sessions", args);
    }
    case "session": {
      if (!target) fail("give the session (test) ID");
      const logs = ["command", "appium", "network", "devicelog"];
      if (args.log && !logs.includes(args.log)) fail(`--log must be one of ${logs.join(", ")}`);
      const suffix = args.log ? `/log/${args.log}` : "";
      return print(await call("GET", `${URLS.mobile}/sessions/${encodeURIComponent(target)}${suffix}`));
    }
    case "samples": {
      const list = selectSamples(args);
      if (typeof args.apply === "string") {
        if (list.length !== 1 || typeof args.id !== "string") fail("--apply needs --id <sample id>");
        const values = {};
        for (const pair of args.set) {
          const i = String(pair).indexOf("=");
          if (i < 1) fail(`--set expects KEY=value, got "${pair}"`);
          values[pair.slice(0, i)] = pair.slice(i + 1);
        }
        const r = applyFixups(args.apply, list[0], values);
        if (!r.ok) fail(`no file changed.\n  ${r.problems.join("\n  ")}\nIf a find string is missing, the sample changed upstream or the fixups were already applied (git -C <clone dir> checkout -- . restores the originals).`);
        console.log(`Applied ${list[0].fixups.length} fixup(s) to ${r.changed.length} file(s):\n  ${r.changed.join("\n  ")}`);
        return;
      }
      if (args.json) return print(list);
      if (!list.length) return console.log("No sample matches these filters.");
      console.log(`Official TestMu AI Appium samples (${list.length}). Clone one, apply its fixups, install, run.\n`);
      console.log(list.map(formatSample).join("\n\n"));
      return;
    }
    default:
      console.log("Usage: node lt.mjs <check|devices|apps|upload-app|upload-framework|run|builds|build|sessions|session|samples> ...\nSee the header of this file for options.");
      if (cmd && cmd !== "--help" && cmd !== "help") process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => fail(e.cause ? `${e.message}: ${e.cause.code || e.cause.message} (network or proxy problem; check that *.lambdatest.com is reachable)` : e.message));
}
