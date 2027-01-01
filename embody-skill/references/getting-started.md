# Getting started

TestMu Embody leases you a machine; you drive it with these tools and release it when done.

1. `lease_get {}`: your templates (what you may lease) and your active leases.
2. `lease_create {template}`: waits up to 45 s with progress. `status: provisioning` means poll
   `lease_get {lease_id, wait_seconds: 30}` until `state: ready`. Retry a lost create with the same
   `idempotency_key`, never without it (you would lease twice).
3. `look {lease_id}`: a JPEG, its `screenshot_id`, and a numbered UI tree (@e1, @e2…) where the machine has one.
4. `act {lease_id, screenshot_id, steps: [...]}`, then `look` or `wait_for` to verify. Never assume an action worked.
5. `lease_release {lease_id}`, also when the work failed. Leases end by themselves only at their TTL or idle timeout.

- `lease_id` may be omitted only while you hold exactly one active lease; otherwise AMBIGUOUS_LEASE lists candidates.
- Errors read `CODE: message` then `Next:` (the call to make next). See the errors topic.
- Prompts: test-app, reproduce-bug, explore-device, run-on-desktop.
- Resources: agent-infra://templates, agent-infra://leases, agent-infra://leases/{lease_id} (and /screen, /ui-tree, /actions), agent-infra://guides/{topic}.
- Topics: getting-started, choosing-a-machine, look-and-act, apps, desktop, simulator, real-phones, errors, limits, security, credits, plans. Read one with `guide {topic}`.

This is the hosted server: it never reads files on your computer. Pass https URLs or inline content, or run `lt-agent` locally for local files.
