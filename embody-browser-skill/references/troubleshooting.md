# When the connection fails

The refusal arrives as a failed WebSocket handshake. Read the HTTP status from the error, tell the person the status and what it means, never the raw error (it can contain the Authorization header), and do not retry in a loop.

| What you see | Meaning | Do |
|---|---|---|
| 400 at connect | a capability was rejected: a value out of range, a browser other than Chrome, an unknown country, `tunnel` with no tunnel running under that name, or `tunnel` together with `geoLocation` | fix the capabilities, or ask the person to start the tunnel; do not retry unchanged |
| 404 at connect | the browser is not available for this account or region | tell the person; do not retry |
| 401 at connect | the token or access key is invalid or expired | with MCP, call `browser_endpoint` again for a fresh endpoint and token (the sign-in token expires); otherwise re-sign-in or check the environment variables; tell the person |
| 403 at connect | the account's plan does not include the browser | tell the person |
| 402, or a message about credits | no credits left | tell the person; buy only if they asked (`embody` skill, credits) |
| 429, or a message about concurrency | the account is at its limit of sessions at once | close a session or release a lease you no longer need, then connect again |
| 503, or another 5xx | the service is busy or unavailable | wait a few seconds and try once more; if it repeats, tell the person |
| the connect call hangs, then times out | queued behind other sessions, or a proxy on the way dropped the idle wait | connect again with the 120 s timeout; behind a corporate proxy, say so to the person |
| the browser disconnects mid-task | idle for longer than `idleTimeout`, maximum length reached, or credits ran out | start a new session; check `credits_balance` first |
