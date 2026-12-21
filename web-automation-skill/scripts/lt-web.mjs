#!/usr/bin/env node
// TestMu AI (formerly LambdaTest) web automation helper. Node 18+, no dependencies.
// Reads LT_USERNAME and LT_ACCESS_KEY from the environment and never prints the key.
// Set LT_REGION=eu to use the EU data centre API.
//
//   node lt-web.mjs check
//   node lt-web.mjs builds [--limit 10]
//   node lt-web.mjs build <build_id>
//   node lt-web.mjs sessions --build <build_id> [--limit 100]
//   node lt-web.mjs session <session_id> [--log command|selenium|network|console]
//   node lt-web.mjs tunnels
import { pathToFileURL } from "node:url";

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

const print = (d) => console.log(typeof d === "string" ? d : JSON.stringify(d, null, 2));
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
      return print(await get(`/builds?limit=${num(args.limit, "10")}`));
    case "build":
      if (!id) fail("give the build ID");
      return print(await get(`/builds/${encodeURIComponent(id)}`));
    case "sessions":
      if (typeof args.build !== "string") fail("--build <build_id> is required");
      return print(await get(`/sessions?build_id=${encodeURIComponent(args.build)}&limit=${num(args.limit, "100")}`));
    case "session": {
      if (!id) fail("give the session (test) ID");
      if (args.log && !LOGS.includes(args.log)) fail(`--log must be one of ${LOGS.join(", ")}`);
      return print(await get(`/sessions/${encodeURIComponent(id)}${args.log ? `/log/${args.log}` : ""}`));
    }
    case "tunnels":
      return print(await get("/tunnels"));
    default:
      console.log("Usage: node lt-web.mjs <check|builds|build|sessions|session|tunnels> ...\nSee the header of this file for options.");
      if (cmd && cmd !== "--help" && cmd !== "help") process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => fail(e.cause ? `${e.message}: ${e.cause.code || e.cause.message} (network or proxy problem; check that api.lambdatest.com is reachable)` : e.message));
}
