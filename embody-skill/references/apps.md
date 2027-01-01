# Apps

| machine | how to install | launch |
|---|---|---|
| android-emulator | `app_upload {url}`, or `app_control {action: install, source: "lt://…"}` | `app_control {action: launch, app_id}` |
| macos-… (simulator) | fetch the zip on the VM: `exec {command: "curl -fLo ~/agent-apps/App.zip <https url>"}`, then `simulator {action: install, path}` | `simulator {action: launch, bundle_id}` |
| real-android, real-ios | `lease_create {template, app: "lt://…"}`, or mid-lease `app_control {action: install, source: "lt://…" or "https://…"}` | `app_control {action: launch, app_id}` |
| ubuntu | with exec (no package manager; download into ~) | exec |

- URLs must be https. `lt://` apps (TestMu.AI app storage) install on real phones, at `lease_create` or mid-lease
  with app_control install, and on the android-emulator mid-lease; an ID not in your account fails APP_NOT_FOUND. On
  macOS or Linux, lt:// fails UNSUPPORTED_ON_MACHINE.
- The simulator takes a simulator build zipped with the .app inside (`ditto -c -k --keepParent MyApp.app MyApp.zip`).
  An .ipa is a device build: WRONG_APP_TYPE on macOS. The macOS toolbox does not download https builds itself.
- Real phones take no uploads: a local build for a real phone is NOT_AVAILABLE; upload it to TestMu.AI app
  storage and install its `lt://…` ID (lease_create `app` or app_control install), or give an https URL.
- iOS on a real iPhone: builds (lt:// and https) are re-signed for the phone, which drops push notifications, App Groups
  and associated domains.
  app_upload warns about it; the entitlements are not checked yet.
- The wrong build for the machine fails WRONG_APP_TYPE before upload (an .apk on macOS, an .ipa on Android…).
- app_control stop, reset and uninstall are NOT_AVAILABLE: the error names the exec command (`am force-stop`,
  `pm clear`, `xcrun simctl terminate booted <id>`) or, on real phones, release (the phone is wiped).
- Launch by ID needs the package or bundle ID; otherwise look and tap the icon.
- Hosted: local files never reach this server. From your computer run `lt-agent app upload <file> --lease <id>`.
