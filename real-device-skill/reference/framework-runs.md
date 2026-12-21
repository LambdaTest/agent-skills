# Routes: Espresso, XCUITest and Flutter on real devices

These frameworks need no code change. You upload the app and the test suite, then start a build through the framework API. `lt.mjs` wraps all three calls.

| Framework | Upload type | Files | Run command |
|-----------|-------------|-------|-------------|
| Espresso | `espresso-android` | app `.apk` + test `.apk` | `lt.mjs run espresso --app ... --suite ...` |
| XCUITest | `xcuit-ios` | app `.ipa` + test-runner `.ipa` | `lt.mjs run xcui --app ... --suite ...` |
| Flutter Android | `flutter-android` | app `.apk` + test `.apk` | `lt.mjs run flutter-android --app ... --suite ...` |
| Flutter iOS | `flutter-ios` | one test-suite `.zip` | `lt.mjs run flutter-ios --suite ...` |

API endpoints behind the script: uploads go to `POST https://manual-api.lambdatest.com/app/uploadFramework` (form fields `appFile`, `type`); runs go to `POST https://mobile-api.lambdatest.com/framework/v1/<espresso|xcui|flutter/android|flutter/ios>/build` with basic auth and a JSON body.

## Espresso

Build:

```bash
./gradlew assembleDebug assembleDebugAndroidTest
# app:   app/build/outputs/apk/debug/app-debug.apk
# tests: app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
```

Use the variant the team tests (`assembleStagingDebug` ...). Both APKs must come from the same variant and signing key.

Upload and run:

```bash
S="<skill dir>/scripts/lt.mjs"
node "$S" upload-framework app/build/outputs/apk/debug/app-debug.apk --type espresso-android
node "$S" upload-framework app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk --type espresso-android
node "$S" run espresso --app lt://APP_ID --suite lt://SUITE_ID \
  --device "Pixel 8-14" --device "Galaxy S24-14" --build "espresso first run" --dry-run
# drop --dry-run after the user says yes
```

## XCUITest

Real iPhones need device builds (arm64), signed by the user's team. You need a Mac with Xcode and their signing set up; otherwise ask for the two `.ipa` files from CI.

```bash
xcodebuild -scheme <AppScheme> -destination 'generic/platform=iOS' \
  -derivedDataPath build build-for-testing
# App:          build/Build/Products/<Config>-iphoneos/<App>.app
# Test runner:  build/Build/Products/<Config>-iphoneos/<App>UITests-Runner.app
```

Turn each `.app` into an `.ipa`:

```bash
pack() { rm -rf Payload && mkdir Payload && cp -R "$1" Payload/ && zip -qr "$2" Payload && rm -rf Payload; }
pack "build/Build/Products/Debug-iphoneos/MyApp.app" MyApp.ipa
pack "build/Build/Products/Debug-iphoneos/MyAppUITests-Runner.app" MyAppUITests.ipa
```

The app and the UI test target must have the same **iOS Deployment Target**; if they differ, tests pass locally but don't run on TestMu AI.

```bash
node "$S" upload-framework MyApp.ipa --type xcuit-ios
node "$S" upload-framework MyAppUITests.ipa --type xcuit-ios
node "$S" run xcui --app lt://APP_ID --suite lt://SUITE_ID --device "iPhone 16-18" --build "xcui first run" --dry-run
```

## Flutter

**Android.** The app under test must be built with the integration test as its entry point, plus an instrumentation test APK:

```bash
cd android
./gradlew app:assembleAndroidTest
./gradlew app:assembleDebug -Ptarget="$(pwd)/../integration_test/app_test.dart"
cd ..
```

The project needs an `androidTest` class annotated with `@RunWith(FlutterTestRunner.class)` and `testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"` in `android/app/build.gradle` (the `integration_test` package documents both). Without the `-Ptarget` build the dashboard shows "No Tests Ran".

```bash
node "$S" upload-framework build/app/outputs/apk/debug/app-debug.apk --type flutter-android
node "$S" upload-framework build/app/outputs/apk/androidTest/debug/app-debug-androidTest.apk --type flutter-android
node "$S" run flutter-android --app lt://APP_ID --suite lt://SUITE_ID --device "Galaxy S21 5G-12" --dry-run
```

**iOS.** One `.zip` holds the built app and its tests. Build it the way Flutter's `integration_test` package describes for device test labs (`flutter build ios --config-only integration_test/app_test.dart`, then `xcodebuild build-for-testing` for `generic/platform=iOS`, then zip the `Release-iphoneos` folder with the `.xctestrun` file). Compare the layout with the sample: https://prod-mobile-artefacts.lambdatest.com/assets/docs/Flutter_iOS.zip

```bash
node "$S" upload-framework flutter_ios_tests.zip --type flutter-ios
node "$S" run flutter-ios --suite lt://SUITE_ID --device "iPhone.*-16" --dry-run
```

## Choosing devices

- Format: `"Name-Version"`, for example `"Pixel 8-14"`, `"iPhone 16-18"`.
- Regex is accepted when the exact device is busy: `"Pixel.*-14"`, `"iPhone.*-16"`, `"Pixel.*"`.
- Each device in the list starts its own run, in parallel up to the account's concurrency.

## Payload options

`lt.mjs run` sets `build`, `device`, `deviceLog`, `video`, `queueTimeout` (10800) and `idleTimeout` (150). Add or override anything with `--set key=value` (values are parsed as JSON when they can be):

| Key | What it does |
|-----|--------------|
| `network` | Capture network logs (`--set network=true`) |
| `tunnel`, `tunnelName` | Reach private hosts; `--tunnel <name>` sets both |
| `geoLocation` | Country code for IP geolocation, e.g. `FR` |
| `retries` | Retry failed tests, up to 5 |
| `singleRunnerInvocation` | Espresso: run tests in one runner invocation, much faster for big suites |
| `clearPackageData` | Espresso: clear app data after each test |
| `disableAnimation` | Espresso: turn animations off |
| `testRemarks` | Show the failure remark at the top of the dashboard |
| `region` | `US`, `EU` or `AP` data centre |
| `resignApp` | XCUITest: `false` to keep your signature (needs enterprise signing) |

Full lists: https://www.testmuai.com/support/docs/espresso-supported-capabilities/ and https://www.testmuai.com/support/docs/xcui-supported-capibilities/

Sharding (splitting one suite across devices) is configured in the same payload: https://www.testmuai.com/support/docs/sharding-espresso/ and https://www.testmuai.com/support/docs/sharding-xcui/

## Results

The run response holds the build ID. Then:

```bash
node "$S" build <build_id> --framework     # every test: class, name, status, retries, duration, shard
```

`data.sessions[]` has one entry per test; page with the `Meta.result_set` counts if there are more than 500.
