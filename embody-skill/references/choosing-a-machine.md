# Choosing a machine

`lease_get {}` lists the templates your account may lease and their OS versions (also agent-infra://templates).

| template | machine | UI tree | exec / files | apps |
|---|---|---|---|---|
| macos-… | macOS VM, iOS Simulator inside | desktop yes, simulator yes | yes | zipped simulator .app |
| ios-simulator | macOS VM with the iOS Simulator booted at ready | desktop yes, simulator yes | yes | zipped simulator .app |
| ubuntu | Linux VM | no | yes | none (install with exec) |
| android-emulator | Android emulator | yes | yes | .apk upload, https URL or lt:// |
| real-android | real Android phone | yes | no | https URL or lt://, at create or mid-lease |
| real-ios | real iPhone | per phone (capabilities.tree) | no | https URL or lt://, at create or mid-lease (re-signed) |

Default to a simulator (ios-simulator, or macos-… and boot it) or the emulator: they start faster and take exec and files.
Lease a real phone only when the check needs real hardware: a specific device model, camera or sensors,
cellular, real performance, or an .ipa / lt:// build that must run on a device (see real-phones).

- iOS app (.app / .zip simulator build): ios-simulator (booted for you), or a macos-… template and the simulator tool. An .ipa needs real-ios.
- Android app (.apk): android-emulator; real-android when hardware matters.
- Shell work, builds, CLIs: ubuntu or macos-….
- `os_version`: android-emulator, real phones and ios-simulator (its iOS version; see versions in lease_get).
- `device`: real phones and ios-simulator, a model such as "iPhone 15" or "Galaxy S23".
- Location and locale follow the machine's IP address and cannot be chosen.
- Several leases at once are fine; give each `labels` and pass `lease_id` everywhere.
- `reuse_if_exists: true` returns your active lease with the same template and labels instead of a new one.
- Capabilities on every lease (`lease_get {lease_id}`) are the truth for that machine; an empty template list
  means the account may not lease yet.
