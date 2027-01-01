# Free trial: lease a machine with no account

An agent can start an TestMu Embody trial for a person who has no TestMu AI account: no sign-up, no browser, no credentials. Three HTTP calls give a bearer token for 60 minutes and 100 credits, and a link the person can open later to keep the work in a real account.

A trial leases the Android emulator, a Linux desktop (`ubuntu`) and macOS with the iOS Simulator (`ios-simulator`, `macos-…`). Real phones need an account. `lease_get` with no arguments lists exactly what the trial may lease.

**Before you start one, ask the person**, for example: "You don't have a TestMu AI account. Shall I start a free 60-minute TestMu Embody trial (no sign-up)? You can keep the work afterwards with a link." Start it only on a yes.

## Start a trial

All three calls are `POST` with `Content-Type: application/json` to `https://auth.lambdatest.com`. None takes an `Authorization` header.

### 1. Get a challenge

`POST /api/agentic/trial/challenge`, no body.

```json
{"challenge": "eyJ2Ijox...", "algorithm": "sha256", "difficulty": 12, "expires_in": 300, "expires_at": "2026-12-15T10:05:00Z"}
```

### 2. Solve it on your machine

Find the smallest whole number `nonce` such that `sha256("<challenge>:<nonce>")` starts with `difficulty` zero bits. At difficulty 12 this takes milliseconds.

Python:

```bash
curl -fsS -X POST https://auth.lambdatest.com/api/agentic/trial/challenge > challenge.json
python3 -c 'import hashlib,json; c=json.load(open("challenge.json")); t=1<<(256-c["difficulty"]); n=0
while int.from_bytes(hashlib.sha256((c["challenge"]+":"+str(n)).encode()).digest(),"big")>=t: n+=1
print(n)'
```

Node:

```bash
node -e 'const c=require("./challenge.json"),h=require("crypto");const t=1n<<BigInt(256-c.difficulty);let n=0;
while(BigInt("0x"+h.createHash("sha256").update(c.challenge+":"+n).digest("hex"))>=t)n++;console.log(n)'
```

### 3. Start the trial

`POST /api/agentic/trial`

```json
{"device_id": "<a stable id for this machine>", "challenge": "eyJ2Ijox...", "nonce": "1048576", "client_name": "claude-code"}
```

- `device_id` (required, up to 512 characters): the same value every time on the same machine. macOS: the hardware UUID, `ioreg -rd1 -c IOPlatformExpertDevice | awk -F'"' '/IOPlatformUUID/{print $4}'`. Linux: `cat /etc/machine-id`. Windows: `(Get-CimInstance Win32_ComputerSystemProduct).UUID`. Never invent or vary it to get another trial.
- `challenge` and `nonce` (required): from steps 1 and 2. A challenge works once, for 5 minutes. `nonce` is a decimal string of up to 20 digits.
- `client_name` (optional, up to 128 characters): your agent's name.

Reply:

```json
{
  "access_token": "eyJhbGci...",
  "token_type": "Bearer",
  "expires_in": 3599,
  "expires_at": "2026-12-15T11:00:00Z",
  "claim_url": "https://accounts.lambdatest.com/claim/account?code=...",
  "claim_code": "...",
  "claim_expires_at": "2026-12-15T11:00:00Z",
  "mcp_url": "https://embody-mcp.lambdatest.com/mcp"
}
```

Use the `mcp_url` and `claim_url` the reply gives; do not hard-code them.

**Keep `access_token` and `claim_code` secret.** Store them where the person's other secrets live (macOS Keychain, an environment variable for this session, a 0600 file outside the project). Never print them, paste them into the chat, write them into a file in the repository, or put them in a URL.

## Use the trial

Connect to `mcp_url` with the header `Authorization: Bearer <access_token>`, then use TestMu Embody as usual: `lease_get` lists what the trial may lease, `lease_create` leases, `guide {topic}` explains the rest. See [Connect with the trial token](#connect-with-the-trial-token) for each client.

```text
lease_get {}                                         → templates the trial may lease
lease_create {template: "android-emulator", name: "first lease", idempotency_key: "<uuid>"}
look {lease_id} → act … → lease_release {lease_id}
```

- The token and the trial end at `expires_at`. The trial has 100 credits; every minute a machine is held uses some (`credits_balance` shows what is left where the server offers it). Answers carry `warnings` when the lease or the credits are about to run out.
- A trial cannot buy credits (`CLAIM_REQUIRED`): give the person the claim link instead.
- Release every lease when done, as always.

## Keep the work: claim the trial

Give the person `claim_url` before `claim_expires_at`, for example: "To keep this session and its work, sign up with this link: <claim_url>". When they sign up or sign in through it, the trial becomes theirs. After that, connect as them (the normal sign-in) and stop using the trial token.

## Check a trial

`POST /api/agentic/trial/status` with `{"claim_code": "..."}` (in the body, so it stays out of URLs and logs).

```json
{"status": "active", "ends_at": "2026-12-15T11:00:00Z"}
```

| `status` | Do |
|---|---|
| `active` | Keep using the token |
| `expired` | The trial has ended: ask the person to sign up (below) |
| `claimed` | The person has taken it over: connect as them |

## Errors

Every error is JSON: `{"type": "error", "title": "...", "message": "..."}`.

| HTTP | When | Do |
|---|---|---|
| 428 | No `challenge` or `nonce` was sent | Do steps 1 and 2, then start again |
| 403 | The challenge is invalid, expired or already used, or the nonce does not solve it | Get a new challenge and solve it again |
| 422 | A field is missing or too long, e.g. `device_id is required` | Fix the named field |
| 429 | This device has already had its trial, or today's trials have run out | Ask the person to sign up (below). Do not retry with another `device_id` |
| 404 | `/status`: no trial matches this claim code | Check the `claim_code` |
| 503 | Trials are turned off right now | Ask the person to sign up (below) |

When there is no trial to be had, the person signs up here; the free plan includes TestMu Embody credits: https://www.testmuai.com/register/?redirectTo=https://embody.lambdatest.com

## Limits

- A device gets a limited number of trials, and a network and the whole service a limited number per UTC day. 429 says one of them is reached.
- 60 minutes and 100 credits per trial.
- The proof of work costs the caller a moment of CPU; it does not replace the limits.

## Connect with the trial token

The token arrives after the client has connected, so the client has to send it as a header. Keep it out of files you commit.

**Any client:** send `Authorization: Bearer <access_token>` on every request to `mcp_url`. A client that connected without it has to reconnect once to pick it up.

**Claude Code:** keep the token in an environment variable for the session (`EMBODY_TRIAL_TOKEN`), and reference it in the project's `.mcp.json`; Claude Code expands `${…}` in `url` and `headers` when it loads the file:

```json
{ "mcpServers": { "embody": { "type": "http", "url": "<mcp_url>", "headers": { "Authorization": "Bearer ${EMBODY_TRIAL_TOKEN}" } } } }
```

Or give the server a `headersHelper`: a command Claude Code runs at every connection, which prints a JSON object of headers, for example `{"Authorization": "Bearer <token>"}`, reading the token from the Keychain or a 0600 file. It runs again by itself when the server answers 401 or 403. Then run `/mcp` and reconnect `embody`; a new session picks it up by itself.

**Codex CLI:** in `~/.codex/config.toml`:

```toml
[mcp_servers.embody]
url = "<mcp_url>"
bearer_token_env_var = "EMBODY_TRIAL_TOKEN"
```

with `EMBODY_TRIAL_TOKEN` set in the environment Codex starts in.

**Other clients:** use the client's custom-header setting for a remote MCP server, reading the token from an environment variable rather than writing it into the config, and check that the variable is really expanded before relying on it.
