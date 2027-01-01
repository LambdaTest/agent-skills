# Errors

A failed call returns `CODE: message`, then `Next: <the call to make>`, sometimes `Candidates` and `Details`
(lease_id, idempotency_key, release_reason, allowed). Do what Next says; do not retry blindly.

| code | what to do |
|---|---|
| NO_CREDENTIALS | set LT_USERNAME and LT_ACCESS_KEY, or run `lt-agent login` (stdio) |
| UNAUTHORIZED | check the username and access key, or sign in again |
| NOT_FOUND | lease_get {} lists your leases; a lease of another user is never visible |
| NO_LEASE | lease_create |
| AMBIGUOUS_LEASE | pass lease_id: one of the candidates |
| LEASE_NOT_READY | lease_get {lease_id, wait_seconds: 30} until ready |
| LEASE_RECOVERING | retry the same call in a few seconds; do not release |
| LEASE_ENDED | lease_create; release_reason says why (user, expired, idle, device_lost…) |
| LEASE_FAILED | lease_create again; try another os_version or device if it repeats |
| DEVICE_NOT_FOUND, NOT_IN_PLAN, DEVICE_OFFLINE | no phone of that device and OS (in your plan, or online now): lease_create with a pair from Candidates |
| DEVICE_LOGS_NOT_READY | the lease is releasing: device_logs {lease_id} again in a few seconds reads the log kept at release |
| DEVICE_LOGS_NOT_FOUND | the ended lease kept no device log: lease_create with device_logs: true and reproduce again |
| INVALID_ARGUMENT | fix the argument named in the message (template, os_version, ttl, screenshot_id, selector…) |
| CONFLICT | the machine refused the call in its current state; read the message |
| SIMULATOR_NOT_BOOTED | simulator {action: boot} |
| REF_STALE | look again and use a ref from the new tree, or a selector |
| ELEMENT_NOT_FOUND | look to see the screen |
| AMBIGUOUS_SELECTOR | a ref from look, or a more specific selector |
| WAIT_TIMEOUT | look to see the screen |
| UNSUPPORTED_ON_MACHINE | the machine cannot do it; lease_get {lease_id} shows capabilities |
| NOT_AVAILABLE | not built yet; Next names the exec command or call to use instead |
| CLAIM_REQUIRED | an unclaimed trial cannot buy credits: show the person the claim link, then sign in as them |
| CREDITS_NOT_ALLOWED | this user may not buy for the account: ask an account admin, or use the billing page |
| INSUFFICIENT_CREDITS, BILLING_UNAVAILABLE | see the credits topic |
| PAYMENT_REFUSED | the payment credential was refused (expired, wrong amount, not issued here): if you sent it before, call credits_balance first; otherwise call buy_credits again for a fresh price. From subscribe_plan: Next says whether a new approval or a fresh quote is needed |
| PLANS_NOT_ALLOWED, PLAN_MOVED_TO_CARD, NO_PLAN, BILLING_DETAILS_REQUIRED, BILLING_DETAILS_SET | agent plans and billing details: see the plans topic |
| WRONG_APP_TYPE | the build does not fit the machine (see the apps topic) |
| LOCAL_PATH_UNAVAILABLE | hosted: pass a URL or content, or run lt-agent locally |
| TIMEOUT | retry, or raise timeout_seconds (after exec or act: see below) |
| RATE_LIMITED | slow down and retry |
| RELEASE_UNCONFIRMED | the release got no answer and the lease may still run: lease_release {lease_id} again |
| MACHINE_UNREACHABLE | retry; if it repeats, lease_release and lease_create (after exec or act: see below) |
| DEVICE_UNAVAILABLE | the phone's agent never took the call (nothing ran): retry it in a few seconds |
| DEVICE_ERROR | the phone failed the call (a tap that timed out…); after act: see below |
| NETWORK, UNAVAILABLE, AUTH_UNAVAILABLE | "TestMu Embody is unavailable right now": try again in a few minutes |
| INTERNAL | retry a call safe to repeat (look, lease_get…); with the person's agreement, report_issue if it repeats; after exec or act: see below |

- lease_create never loses a lease: a transient failure returns `status: provisioning` with lease_id and
  idempotency_key; an error after the lease existed carries both in Details. Retry with that idempotency_key.
- exec and act steps are never retried for you, and after INTERNAL, MACHINE_UNREACHABLE, TIMEOUT, NETWORK or DEVICE_ERROR they
  may still have run: check the machine's state before running them again (look, a read-only exec). Next says so.
- Resource reads fail with an MCP error whose message has the same `CODE: message Next: …`.

## Reporting a bug or asking for a feature

When TestMu Embody keeps failing in a way Next does not fix, or the person needs something it cannot do, offer to report it.
With their agreement call `report_issue {kind: bug | feature, title, details, expected?, steps?, lease_id?, tool?,
error?}` and give them the link it returns. It files nothing: they read, edit and submit it on GitHub
(LambdaTest/embody, public) with their own account. Keys, tokens, URL queries and emails are removed, but keep screen
text, app data and device logs out of it unless the person asks for them.
