#!/usr/bin/env node
// Optional smoke test for the TestMu Embody browser: connect, open a page, print its title, close.
// It opens a real session, so it uses credits like any other. Run it for first setup or troubleshooting only.
// Usage: node check.mjs [https://page-to-open]
// With the TestMu Embody MCP server connected, the browser_endpoint tool returns this endpoint and headers for you; this script is the standalone (no-MCP) path.
// Needs playwright-core (npm install playwright-core) and auth: LT_USERNAME / LT_ACCESS_KEY (Basic), or a bearer in EMBODY_TOKEN that an MCP agent passed in from browser_endpoint (in memory).

// Playwright's debug logging (DEBUG=pw:*) prints the request headers, the token included, before any
// error handler runs. Turn it off before the library loads.
delete process.env.DEBUG;
const { chromium } = await import("playwright-core").catch(() => {
  console.error("playwright-core is not installed here. Run: npm install playwright-core");
  process.exit(2);
});

// Prefer Basic (LT_USERNAME/LT_ACCESS_KEY) when both are set so a stale EMBODY_TOKEN does not block; otherwise use the bearer an MCP agent passed in via EMBODY_TOKEN (from browser_endpoint, in memory).
const { EMBODY_TOKEN: token, LT_USERNAME: user, LT_ACCESS_KEY: accessKey } = process.env;
const auth = user && accessKey ? "Basic " + Buffer.from(`${user}:${accessKey}`).toString("base64")
  : token ? "Bearer " + token
  : null;
if (!auth) {
  console.error("Set LT_USERNAME and LT_ACCESS_KEY (Basic), or pass a bearer via EMBODY_TOKEN from browser_endpoint.");
  process.exit(2);
}

const url = `wss://embody-api.lambdatest.com/agent/browser?capabilities=${encodeURIComponent("{}")}`;
const headers = { Authorization: auth };

const MEANING = {
  400: "a capability was rejected",
  401: "the token or access key is invalid or expired",
  402: "no credits left",
  403: "the account's plan does not include the browser",
  404: "the browser is not available for this account or region",
  429: "the account is at its limit of sessions at once",
  503: "the service is busy or unavailable",
};

// The raw error is never printed: a server can echo the credentials in it.
function explain(error) {
  const text = String(error?.message ?? error);
  // Only the handshake line names the status; the response body after it can hold any number.
  const status = text.match(/WebSocket error: \S+ (\d{3})\b/)?.[1];
  if (status) return `HTTP ${status}: ${MEANING[status] ?? "unexpected answer from the service"}`;
  if (/timeout|timed out/i.test(text)) return "timed out waiting for a browser (queued, or a proxy dropped the wait)";
  return "connection failed; details withheld because they can contain the token or access key";
}

let browser;
try {
  browser = await chromium.connectOverCDP(url, { headers, timeout: 120_000 });
} catch (error) {
  console.error("failed:", explain(error));
  process.exit(1);
}

try {
  const context = browser.contexts()[0] ?? (await browser.newContext());
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(process.argv[2] ?? "https://example.com");
  console.log("ok:", await page.title());
} catch (error) {
  console.error("connected, but the page did not load:", error?.name ?? "error");
  process.exitCode = 1;
} finally {
  await browser.close().catch(() => {});
}
