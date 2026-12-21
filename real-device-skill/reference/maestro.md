# Route: Maestro flows on real devices

Maestro runs on TestMu AI as a **HyperExecute** job: your flows are uploaded with the job, HyperExecute books the real devices, installs the app and runs `maestro test` against each flow. There is no separate Maestro upload API.

Source: https://www.testmuai.com/support/docs/hyperexecute-maestro-testing/
Working sample (copy its scripts): https://github.com/LambdaTest/hyperexecute-maestro-sample-test

## 1. Get the HyperExecute CLI

Ask before downloading. Pick the binary for the user's OS:

```bash
# macOS
curl -O https://downloads.lambdatest.com/hyperexecute/darwin/hyperexecute
# Linux
curl -O https://downloads.lambdatest.com/hyperexecute/linux/hyperexecute
chmod +x hyperexecute
# Windows: https://downloads.lambdatest.com/hyperexecute/windows/hyperexecute.exe
```

## 2. Lay out the project

```
maestro-test/
  flows/            # the user's existing Maestro .yaml flows
  discover.txt      # one flow path per line; HyperExecute splits on these lines
  runTest.sh        # runs one flow
  setup-script.sh   # installs Maestro on the HyperExecute machine
  app.apk | app.ipa # or reference an uploaded lt://APP id instead
hyperexecute.yaml
```

Build `discover.txt` from the flows the user wants (`ls maestro-test/flows/*.yaml > maestro-test/discover.txt`). Copy `setup-script.sh` and `runTest.sh` (Android) or `runTest_ios_realdevice.sh` (iOS) from the sample repo instead of writing your own; they pin the paths HyperExecute expects. The Android runner is:

```bash
#!/bin/bash
adb devices
/home/ltuser/.maestro/bin/maestro -v
/home/ltuser/.maestro/bin/maestro test $1 --debug-output ./MaestroLogs --format junit
```

## 3. hyperexecute.yaml (Android real devices)

```yaml
version: "0.2"
autosplit: true
concurrency: 2              # at most the user's parallel limit
runson: android
dynamicAllocation: true

runtime:
  - language: java
    version: "21"

framework:
  name: raw
  args:
    devices: ["Pixel 8-14"]          # "Name-Version"; regex like "Pixel.*-14" works
    appPath: maestro-test/app.apk    # or appId: lt://APP... after lt.mjs upload-app
    isRealMobile: true
    platformName: android
    buildName: maestro-first-run
    video: true
    deviceLog: true
    network: true
    queueTimeout: 600
    region: ap
    disableReleaseDevice: true
    reservation: false

env:
  MAESTRO: true
  MAESTRO_LOGS_DIR: MaestroLogs

pre:
  - chmod +x ./maestro-test/setup-script.sh
  - chmod +x ./maestro-test/runTest.sh
  - ./maestro-test/setup-script.sh

testDiscovery:
  command: cat ./maestro-test/discover.txt
  mode: static
  type: raw

testRunnerCommand: ./maestro-test/runTest.sh $test

frameworkStatusOnly: true
report: true
partialReports:
  - location: .
    type: xml
    frameworkName: junit
```

For iOS real devices start from `yaml/ios/ios-realdevice.yaml` in the sample repo (`runson: ios`, `platformName: ios`, an iOS device, the iOS runner script). The iOS app must be an ARM (or universal) build, not x86-only.

Private backend: set `tunnel: true` at the top level of the YAML (the docs' iOS example has `tunnel: false` there); HyperExecute supports the tunnel for Maestro on real and virtual devices. See https://www.testmuai.com/support/docs/hyperexecute-how-to-configure-tunnel/

## 4. Validate, then run

```bash
./hyperexecute --user "$LT_USERNAME" --key "$LT_ACCESS_KEY" --config hyperexecute.yaml --validate
# after the user's yes:
./hyperexecute --user "$LT_USERNAME" --key "$LT_ACCESS_KEY" --config hyperexecute.yaml
```

The CLI prints the job link (https://hyperexecute.lambdatest.com/hyperexecute) and streams the status. Each flow becomes one task; the JUnit reports and `MaestroLogs` are collected per task.

For deeper YAML work (matrix, retries, caching, artifacts) hand over to `hyperexecute-skill`.
