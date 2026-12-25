# Security

- Never paste passwords, tokens or keys into the conversation. Pass them only as typed text with
  `sensitive: true` (act type steps), in exec `env`, or with `sensitive: true` on exec.
- `sensitive: true` keeps the value out of the call log and the action log (`[redacted]`).
- Your TestMu.AI access key and the per-lease token are never returned by a tool. The OAuth token never leaves this server; the lease service gets your username and access key.
- Everything you lease is yours only: another user's lease is NOT_FOUND for every tool and resource, its action log
  included (checked with your own credentials on every call).
- Release ends access: a phone is wiped, a VM is replaced.
- Each lease records the client that created it (`client` in lease_get): your MCP client's name and version, read from its User-Agent, and the User-Agent; never a secret.

What is logged (the server log), one line per tool call or resource read:
tool, duration, ok/code, lease_id and the arguments, with
- URLs reduced to scheme, host and path (userinfo, query and fragment dropped: presigned links stay out),
- env values replaced by `[redacted]` (the whole env, always), file content by its length,
- sensitive typed text and sensitive exec commands as `[redacted]`; on this hosted server every exec command is `[redacted]`,
- every string cut at 200 characters.
Screenshots, UI trees and file content are not logged or stored by this server.
The action log (logs source actions, agent-infra://leases/{lease_id}/actions) is the machine's own record of every call
on the lease, kept by the lease service with credentials redacted; this server shows exec commands and typed text in it
only as `[redacted]` and a length.

## Acceptable use

Do not:
- install terminal, adb or root tools on a phone, or try to get a shell on a real phone;
- accept "Allow USB debugging", wireless debugging or iOS profile-install prompts;
- disable, stop or uninstall TestMu.AI apps or device management;
- reach TestMu.AI internal hosts or other devices on the network, or scan networks;
- send email, or run IRC/C2, mining, torrents or traffic floods from a lease.

These are refused, as `BLOCKED_BY_POLICY: rule <name>: …` or a blocked connection, and may end the lease. Do not
work around a refusal; tell the person what was blocked. Rules you may see: power_key, sensitive_setting (Wi-Fi,
VPN, developer options, reset and similar settings), notification_shade (close the shade with key back or home),
vpn_dialogs, restricted_app, unverified_target (the screen could not be read to check the target; on a real iPhone
this refuses x,y taps too: launch the app, look and retry),
adb_authorization, app_not_allowed.
