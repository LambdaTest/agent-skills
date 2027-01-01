# Real phones (real-android, real-ios)

Availability: real phones come from a shared pool. A phone of the model and OS version you ask for may be busy:
lease_create does not refuse a real phone, the lease service queues it, and a phone whose prepare fails goes back to the pool while the lease waits (up to 600 s queued).
If a real-phone lease is not ready after one or two `lease_get {lease_id, wait_seconds: 30}` waits, or it ends
with a failure_reason, release it; ask for another `device` and `os_version` from lease_get {} (it lists the phone
models per real-device template with their OS versions), or stop and tell the user.

- `lease_create {template: "real-android", os_version?, device?: "Pixel 8", app?: "lt://…"}`: an lt:// app is
  installed before the lease is ready. If lease_create returns provisioning, poll lease_get.
- UI tree: real-android yes (refs, selectors, wait_for text). real-ios: depends on the phone, so read
  `capabilities.tree` in the lease answer; without it, target x,y from look.
- No exec and no file_transfer on real phones (UNSUPPORTED_ON_MACHINE). Device logs (logcat / iOS syslog):
  `device_logs {lease_id}` (also on android-emulator). On a lease without them, device_logs starts the capture mid-lease
  (started: true; earlier lines may be missing), so call it before you reproduce; `device_logs: true` at lease_create
  captures from the first second. After lease_release, `device_logs {lease_id}` reads the log kept at release
  (ended: true; DEVICE_LOGS_NOT_READY for a few seconds while the lease is releasing). Without offset it answers the last
  ~64 KB and skipped_bytes; prev_offset pages back (its first line may be partial), next_offset reads on. `logs {source: "actions"}`
  shows what agents did on the lease; `logs {source: "crash" | "system" | "app", app_id?}` gives the last 512 KB of
  the device log as lines (crash: FATAL EXCEPTION / ANR / tombstone, iOS Exception Type / Termination Reason; app:
  lines naming app_id), starting the capture like device_logs.
- Apps: an lt:// app or https URL, at create (`app`) or mid-lease (`app_control {action: install, source}`). No
  uploads of local builds. iPhone builds are re-signed for the phone (drops push, App Groups, associated domains).
- Buttons: `device_control {action: home | back | volume_up | volume_down}`. alert is NOT_AVAILABLE: look and tap
  the alert's button. open_url is the iOS Simulator's only (UNSUPPORTED_ON_MACHINE on real phones): act
  `launch` com.apple.mobilesafari (real-ios) or com.android.chrome (real-android), tap the address bar, type the URL
  and key enter; or app_control launch the app and navigate. In portrait, Safari on iOS 26 and later has its address bar
  at the bottom of the screen.
- Orientation: a phone can open an app in landscape, the way it sits in its rack. A look with width > height, or one
  whose content lies on its side, is landscape: rotate to portrait before you tap or type. On an iPhone, taps in
  landscape can miss while act still answers done, so check with look. Launching an app can turn the phone back.
- Rotate: `device_control {action: rotate, orientation: portrait | landscape}` (also android-emulator), then look:
  x,y follow the new orientation. Desktops and the iOS Simulator do not rotate (NOT_AVAILABLE).
- Screenshots arrive full size and are scaled by the server, so a look takes a little longer than on an emulator.
- Screen recording: `record {action: "start"}`, later `{action: "stop"}` (the whole screen; `view: "simulator"`
  is macOS only). Up to an hour; the service keeps the MP4 with the session and stop answers its `url`.
- Typing is sent in pieces of up to 1000 bytes.
- `state: recovering` (LEASE_RECOVERING): the phone is briefly unusable, not billed, and its idle clock is paused.
  Retry the same call in a few seconds; do not release.
- `release_reason: device_lost` means the phone went away: lease another. `credits_exhausted`: see credits.
- Release wipes the phone: anything installed or signed in is gone.
