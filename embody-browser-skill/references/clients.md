# Connecting other clients

Every client connects to the same URL as in the skill, `wss://embody-api.lambdatest.com/agent/browser?capabilities=<url-encoded JSON>`, and sends the same `Authorization` header as the skill: a bearer from `browser_endpoint` (with MCP), or `Basic base64(username:access_key)` for CI / non-MCP. Build the header from environment variables and never print it. With the TestMu Embody MCP server connected, `browser_endpoint {os?}` returns this same **CDP WebSocket `endpoint`** and the `headers` to run a test against, so you can skip building them by hand — the `headers` carry your bearer when you signed in with OAuth; with Basic the tool returns empty `headers` and you build the Basic header (`os` is `ubuntu` by default, or `macos-tahoe` / `macos-sequoia`).

## Playwright, Python

Install the client only; the browser is remote, so skip `playwright install`:

```bash
python -c "import playwright" || pip install playwright
```

```python
import base64, json, os, re

os.environ.pop("DEBUG", None)  # before Playwright loads: its debug logs print the request headers, access key included

from urllib.parse import quote
from playwright.sync_api import sync_playwright

caps = {}  # optional settings only; the credentials go in the header
url = f"wss://embody-api.lambdatest.com/agent/browser?capabilities={quote(json.dumps(caps))}"
token = os.environ.get("EMBODY_TOKEN")  # bearer passed in memory from the MCP browser_endpoint tool; else Basic below
if token:
    headers = {"Authorization": "Bearer " + token}
else:  # CI fallback: LT_USERNAME / LT_ACCESS_KEY
    key = f'{os.environ["LT_USERNAME"]}:{os.environ["LT_ACCESS_KEY"]}'
    headers = {"Authorization": "Basic " + base64.b64encode(key.encode()).decode()}

with sync_playwright() as p:
    try:
        browser = p.chromium.connect_over_cdp(url, headers=headers, timeout=120_000)
    except Exception as e:  # never print the raw error: a server can echo the credentials in it
        status = re.search(r"WebSocket error: \S+ (\d{3})\b", str(e))  # the handshake line only, not the body
        raise SystemExit(f"connect refused: HTTP {status.group(1)}" if status else "connect failed (details withheld)") from None
    try:
        context = browser.contexts[0] if browser.contexts else browser.new_context()
        page = context.pages[0] if context.pages else context.new_page()
        page.goto("https://example.com")
        print(page.title())
    finally:
        browser.close()
```

## Tools that take a CDP WebSocket URL

The endpoint is a browser-level CDP WebSocket, so a tool with a "connect to an existing browser over CDP" option can use it, on two conditions.

**One connection only.** Every WebSocket opened to the URL starts a different browser, charged separately. A tool that opens a second connection for a side feature does not see the browser your agent is driving. Known case: an agent framework whose domain restrictions (allowed or prohibited domains) run in a separate guard connection, so the guard would watch another browser and enforce nothing on yours. Do not rely on such a feature here; restrict navigation in your own code instead.

**Credentials in a header, never in output.** The tool must be able to send a request header on the WebSocket; give it the `Authorization` value through an environment variable or its secret setting, never on a command line that is logged. A tool that accepts only a URL cannot authenticate this way: do not put the credentials in the URL to make it work; tell the person. Catch connection errors before they are printed and report only the HTTP status. Keep the tool's debug, verbose and trace logging off while it connects (`DEBUG=pw:*`, `DEBUG=puppeteer:*` and the like print the headers).

| Tool | Where the URL goes | Status |
|---|---|---|
| Playwright, Node | `chromium.connectOverCDP(url, { headers })` | verified |
| Playwright, Python | `chromium.connect_over_cdp(url, headers=headers)` | verified |
| Puppeteer | `puppeteer.connect({ browserWSEndpoint: url, headers })` | verified; redact errors |
| Playwright MCP server | its CDP endpoint and CDP header options | not yet verified |
| Agent frameworks that accept a CDP URL | their CDP URL and headers settings | not yet verified; needs custom headers, single connection only, no separate domain guard |
| Raw CDP | open the WebSocket and send JSON-RPC messages | one socket per browser |

If a client fails to connect where Playwright and Puppeteer succeed, tell the person and offer to draft an issue for https://github.com/LambdaTest/embody with the client name, its version and the HTTP status. Show them the text first, with the URL, keys and private page content removed, and file it only after they agree.

Whatever the client: one connection is one browser, a connect timeout of about 120 s, some traffic within the session's `idleTimeout` (5 minutes by default), and close the connection when done.
