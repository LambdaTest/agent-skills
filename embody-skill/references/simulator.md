# iOS Simulator (inside a macos-… lease)

1. `lease_create {template: "ios-simulator", os_version?: "26.2", device?: "iPhone 17 Pro"}` leases a Mac with the
   Simulator already booted: when the lease is ready its `simulator` has the udid; go straight to step 4 or 6. It runs
   on the macOS template whose image has that iOS version (any of `versions["ios-simulator:<template>"]` in lease_get;
   default the newest), and is billed as that Mac. To pick the macOS version yourself, lease a macos-… template and boot:
2. `simulator {action: list}`: devices with name, iOS version, state and udid.
3. `simulator {action: boot, device?: "iPhone 17 Pro", os_version?, udid?}`. Past 45 s it returns
   `status: booting`: go on with `look {target: "simulator"}`, `open_url` or `launch`, which wait for the boot to
   finish. Versions you may ask for are `versions["ios-simulator:<template>"]` (else `versions["ios-simulator"]`) in
   lease_get; another version fails with the allowed list.
4. Install: exec `curl -fLo ~/agent-apps/App.zip <https url>`, then `simulator {action: install, path: "~/agent-apps/App.zip"}`.
5. `simulator {action: launch, bundle_id}`; `simulator {action: open_url, url}` for deep links
   (`device_control open_url` does the same on macOS).
6. `look {target: "simulator"}` returns the Simulator's screenshot and UI tree; `act {target: "simulator", screenshot_id,
   steps}` takes its refs, selectors (text=…, id=…) or x,y, and `wait_for {target: "simulator", text | gone | stable_ms}` waits on it.

- Simulator input: tap, double_tap, long_press, swipe, type, key (hardware buttons). No scroll: swipe instead.
- Any look/act on the simulator before a boot fails SIMULATOR_NOT_BOOTED → `simulator {action: boot}`.
- `shutdown` is NOT_AVAILABLE: boot another device, or release for a fresh VM.
- Builds: a simulator .app zipped (`ditto -c -k --keepParent MyApp.app MyApp.zip`); an .ipa does not run here.
- Simulator logs: exec `xcrun simctl spawn booted log show --last 5m --style compact`.
