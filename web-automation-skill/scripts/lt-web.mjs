#!/usr/bin/env node
// TestMu AI (formerly LambdaTest) web automation helper. Node 18+, no dependencies.
// Reads LT_USERNAME and LT_ACCESS_KEY from the environment and never prints the key.
// Set LT_REGION=eu to use the EU data centre API.
//
//   node lt-web.mjs check
//   node lt-web.mjs builds [--limit 10] [--json]
//   node lt-web.mjs build <build_id>
//   node lt-web.mjs sessions --build <build_id> [--limit 100] [--json]
//   node lt-web.mjs session <session_id> [--log command|selenium|network|console]
//   node lt-web.mjs tunnels
//   node lt-web.mjs samples [--lang java|python|javascript] [--framework selenium|playwright] [--id <id>] [--json]
//        Official sample projects for users with no tests yet (no network, no credentials).
//   node lt-web.mjs samples --id <id> --apply <clone dir>
//        Applies the sample's fixups; changes nothing unless every find string matches exactly once.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { SAMPLES } from "./samples-web.mjs";

const EU = (process.env.LT_REGION || "").toLowerCase() === "eu";
export const API = `https://${EU ? "eu-" : ""}api.lambdatest.com/automation/api/v1`;
export const DASHBOARD = "https://automation.lambdatest.com/build";
export const LOGS = ["command", "selenium", "network", "console"];

export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { out._.push(a); continue; }
    const next = argv[i + 1];
    out[a.slice(2)] = next === undefined || next.startsWith("--") ? true : (i++, next);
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

async function get(path) {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: auth() } });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) {
    const hint = res.status === 401 ? " (check LT_USERNAME / LT_ACCESS_KEY)" : "";
    fail(`GET ${path.split("?")[0]} -> HTTP ${res.status}${hint}\n${String(typeof data === "string" ? data : JSON.stringify(data, null, 2)).slice(0, 800)}`);
  }
  return data;
}

const LANGS = { java: "java", python: "python", py: "python", javascript: "javascript", js: "javascript", node: "javascript" };

export function selectSamples(args, samples = SAMPLES) {
  const lang = typeof args.lang === "string" ? LANGS[args.lang.toLowerCase()] : undefined;
  if (args.lang !== undefined && !lang) fail("--lang must be java, python or javascript");
  const framework = typeof args.framework === "string" ? args.framework.toLowerCase() : undefined;
  if (args.framework !== undefined && !["selenium", "playwright"].includes(framework)) fail("--framework must be selenium or playwright");
  if (args.id !== undefined && !samples.some((x) => x.id === args.id)) fail(`no sample "${args.id}". Known: ${samples.map((x) => x.id).join(", ")}`);
  return samples.filter((x) => (!lang || x.language === lang) && (!framework || x.framework === framework) && (args.id === undefined || x.id === args.id));
}

export function formatSample(x) {
  const lines = [
    `${x.id}${x.default ? `   (default for ${x.language})` : ""}`,
    `  Repo:     ${x.repo} (branch ${x.branch})${x.subdir ? `, folder ${x.subdir}` : ""}`,
    `  Needs:    ${x.requires.join(", ")}`,
    `  Install:  ${x.install}`,
    `  Run:      ${x.run}`,
    `  Build:    "${x.build}" (find it with: node lt-web.mjs builds)`,
    `  Fixups:   ${x.fixups.length ? x.fixups.map((f) => `${f.file}: ${f.why}`).join("\n            ") : "none"}`,
  ];
  for (const n of x.notes) lines.push(`  Note:     ${n}`);
  return lines.join("\n");
}

// All or nothing: every find string must occur exactly once before any file is written.
export function applyFixups(dir, sample) {
  const base = sample.subdir ? join(dir, sample.subdir) : dir;
  const problems = [];
  const files = new Map();
  for (const f of sample.fixups) {
    const path = join(base, f.file);
    if (!files.has(path)) {
      try { files.set(path, readFileSync(path, "utf8")); } catch { problems.push(`${f.file}: file not found in ${base}`); continue; }
    }
    const text = files.get(path);
    const count = text.split(f.find).length - 1;
    if (count !== 1) { problems.push(`${f.file}: expected "${f.find}" once, found it ${count} times`); continue; }
    files.set(path, text.replace(f.find, () => f.replace));
  }
  if (problems.length) return { ok: false, problems };
  for (const [path, text] of files) writeFileSync(path, text);
  return { ok: true, changed: [...files.keys()] };
}

const print = (d) => console.log(typeof d === "string" ? d : JSON.stringify(d, null, 2));

const ID_KEYS = ["build_id", "test_id", "session_id", "id"];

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
const num = (v, d) => (typeof v === "string" && /^\d+$/.test(v) ? v : d);

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const [cmd, id] = args._;
  switch (cmd) {
    case "check": {
      const data = await get("/org/concurrency");
      const d = data?.data ?? data;
      console.log(`Credentials OK for ${process.env.LT_USERNAME}${EU ? " (EU)" : ""}.`);
      console.log(`Web automation concurrency: ${JSON.stringify(d)}`);
      return;
    }
    case "builds":
      return printList(await get(`/builds?limit=${num(args.limit, "10")}`), "builds", args);
    case "build":
      if (!id) fail("give the build ID");
      return print(await get(`/builds/${encodeURIComponent(id)}`));
    case "sessions":
      if (typeof args.build !== "string") fail("--build <build_id> is required");
      return printList(await get(`/sessions?build_id=${encodeURIComponent(args.build)}&limit=${num(args.limit, "100")}`), "sessions", args);
    case "session": {
      if (!id) fail("give the session (test) ID");
      if (args.log && !LOGS.includes(args.log)) fail(`--log must be one of ${LOGS.join(", ")}`);
      return print(await get(`/sessions/${encodeURIComponent(id)}${args.log ? `/log/${args.log}` : ""}`));
    }
    case "tunnels":
      return print(await get("/tunnels"));
    case "samples": {
      const list = selectSamples(args);
      if (typeof args.apply === "string") {
        if (list.length !== 1 || typeof args.id !== "string") fail("--apply needs --id <sample id>");
        const r = applyFixups(args.apply, list[0]);
        if (!r.ok) fail(`no file changed.\n  ${r.problems.join("\n  ")}\nIf a find string is missing, the sample changed upstream or the fixups were already applied (git -C <clone dir> checkout -- . restores the originals).`);
        console.log(`Applied ${list[0].fixups.length} fixup(s) to ${r.changed.length} file(s)${r.changed.length ? `:\n  ${r.changed.join("\n  ")}` : "."}`);
        return;
      }
      if (args.json) return print(list);
      if (!list.length) return console.log("No sample matches these filters.");
      console.log(`Official TestMu AI web samples (${list.length}). Each runs one test on the browser and OS the sample itself sets. Clone one, apply its fixups, install, run.\n`);
      console.log(list.map(formatSample).join("\n\n"));
      return;
    }
    default:
      console.log("Usage: node lt-web.mjs <check|builds|build|sessions|session|tunnels|samples> ...\nSee the header of this file for options.");
      if (cmd && cmd !== "--help" && cmd !== "help") process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => fail(e.cause ? `${e.message}: ${e.cause.code || e.cause.message} (network or proxy problem; check that api.lambdatest.com is reachable)` : e.message));
}
