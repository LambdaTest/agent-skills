# Limits

Lease lifetime (lease service defaults):
- TTL: `ttl_seconds` default 1800 (30 min), 60 to 21600 (6 h). At `expires_at` the lease ends (`expired`).
- Idle: `idle_timeout_seconds` default 600 (10 min), at most the TTL. A ready lease with no toolbox call (look, act,
  exec…) for that long ends (`idle`). A recovering phone's idle clock is paused. lease_get and lease_create warn
  when under 2 min of idle time is left. lease_release on a lease that had already ended says so (`already_ended`).
- `lease_extend {lease_id, seconds}`: ready leases only; moves expires_at out, capped at ready_at + the maximum
  lifetime, and restarts the idle clock. `capped: true` says it gave less than asked: finish, or lease a new machine
  before it expires. Extending does not stop the idle timeout: a lease with no machine call for
  `idle_timeout_seconds` after the extend still ends (`idle`), and `idle_seconds_left` (lease_get) says when. To
  leave a lease idle longer, set a larger `idle_timeout_seconds` (up to the TTL) at lease_create; it cannot be raised
  later.
- Free accounts: a lease lasts at most 30 min from ready (1800 s), default TTL included. A paid plan may set its own
  maximum (Builder 4 h, Team 6 h). A ttl_seconds above the account's maximum fails INVALID_ARGUMENT, which names it, and
  extend clamps at it (`capped: true`). For longer work on a free account, lease again when one ends.
- A deployment may set a lower maximum lifetime: a ttl_seconds above it fails INVALID_ARGUMENT
  and extend clamps at it.
- `seconds_left` and `expires_at` are on every lease (lease_get, agent-infra://leases/{lease_id}).
- Release when done: the TTL is the orphan guard, not a plan.
- Where billing applies, a lease ends `credits_exhausted` as soon as the account's credits run out. See credits.
- Every answer of a call on a ready lease ends with a note when the lease reaches its maximum lifetime in under 2 min
  ("reaches its maximum lifetime in N s") or when the credits left pay for under about 10 min of it ("Credits are
  low"); the same notes are in the answer's `warnings` list. Tell the person, and lease_extend, save your work or
  release as the note says.
- In a terminal, `lt-agent status` prints one line: the lease that ends first (time left, idle time, ⚠ under 2 min)
  and the credits left. Claude Code shows it under the prompt with
  `"statusLine": {"type": "command", "command": "lt-agent status"}` in its settings.

Network: each lease has a rate limit and a quota of internet traffic (received and sent together) set by your plan.
Everything the machine moves counts, including a fresh macOS VM's own background downloads (tens of MB in its first
minutes). Once the quota is used, the lease has no internet: on macOS HTTPS fails as `CONNECT tunnel failed, response
403` (Safari: "network connection was lost"), on Linux connections time out. `network` on a lease is its rate and quota;
`lease_metrics` shows how much of the quota is used and the MB in and out per minute; when the internet stops, check it before debugging, and lease a new machine to get a fresh quota.

Waits and sizes:
- lease_create and lease_get wait at most 45 s per call; simulator boot answers within 45 s (then `booting`).
- act: 1-20 steps; wait_for: timeout ≤30 s (text/gone ≤15 s), stable_ms 100-10000.
- exec: timeout_seconds 1-600 (default 60); output over 20,000 characters keeps the end.
- record: one recording per lease at a time, at most an hour each (desktops, simulator, emulator and real phones).
- file_transfer pull inline ≤256 KB (desktops: larger in parts with offset and length); look max_edge 256-1568 (defaults 1024 phones, 1280 desktops).
- logs actions: what agents did on the lease (every call on the machine, whichever client made it), the last `lines` entries (default 200), strings cut at 200 characters, read from the lease service: live while the lease runs and kept after it ends.
- logs app, system, crash: the last `lines` (default 200) of the last 512 KB of a phone's or the android-emulator's device log.
- viewer_url, when a lease has one, is a view-only live view valid for 1 h.
- Hosted request bodies: up to 20 MB.
