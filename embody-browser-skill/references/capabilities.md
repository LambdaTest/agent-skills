# Browser capabilities

Every key is optional; `capabilities` itself must be present and may be `{}`. Credentials do not belong here: they go in the `Authorization` header. The values are the current ones and the service's answer wins.

| Key | Meaning | Values |
|---|---|---|
| `browserName` | the browser | `Chrome`, the default and the only one; anything else is refused |
| `idleTimeout` | seconds without traffic before the session is closed | 120 to 600, default 300 (a network limit closes a connection with no traffic for about 11 minutes, so values above 600 do not help) |
| `queueTimeout` | seconds to wait for a browser when all are busy | 300 to 900 accepted, default 600; the wait itself ends at 600 |
| `resolution` | window size, `<width>x<height>` | for example `1280x720`; default 1920x1080 |
| `tunnel` | reach the person's localhost and private hosts through their running tunnel | `true` |
| `tunnelName` | which tunnel, when the person runs more than one; without it their running tunnel is used | the name they started it with |
| `geoLocation` | the country the pages see the browser coming from | a two-letter country code, for example `US`, `GB` |

Do not send other keys. The session's maximum length comes from the account's plan, not from a capability.

## Private sites: the tunnel

The browser is on the public internet. To open `localhost`, a staging host or anything else only the person's network can reach, the person starts a LambdaTest Tunnel on a machine inside that network (the same tunnel app or binary they use for other TestMu AI testing), and you connect with `tunnel: true`, plus `tunnelName` if they named it. Then use the address as they would type it, `http://localhost:3000` included.

- You do not start the tunnel and you do not handle its key: ask the person to start it and to tell you its name.
- A tunnel opens their network to the browser for that session. Use it only when the task needs it and the person asked for it.
- No tunnel running, or the wrong name: the connection is refused with HTTP 400.

## Location

`geoLocation` routes the pages' traffic through a proxy in that country. Use it to see a site as a visitor from there would.

- Country level only. The exact city is not yours to choose, and a site's own IP database can place a proxy address in a neighbouring country: when the country matters, check it on the page before relying on it.
- Without it, the browser's location is wherever it runs and cannot be chosen.
- `geoLocation` and `tunnel` cannot be combined: the connection is refused with HTTP 400. Pick the one the task needs.
