# Try an official TestMu AI sample

For a user with no app and no tests yet: clone an official TestMu AI (formerly LambdaTest) Appium sample, upload the sample app, and run one test on one real device. You do every step yourself and ask only twice: which language (and platform), and the yes on the run card.

The sample list lives in `scripts/samples.mjs`; print it with:

```bash
node "<skill dir>/scripts/lt.mjs" samples                          # all
node "<skill dir>/scripts/lt.mjs" samples --lang python --platform android
node "<skill dir>/scripts/lt.mjs" samples --json                   # machine-readable
```

It needs no network and no credentials. Each entry has the repo and branch, the tools it needs, the install and run commands, the sample app, the build name it reports under, its fixups and known caveats.

## When to offer it

- `detect.mjs` prints `"noTestsFound": true` (no route found), or
- the user says they have no tests or no app, or just want to try real devices.

Say what you found and offer it in one question:

```text
I found no mobile tests in this folder. Want to try an official TestMu AI sample first?
It clones a ready-made Appium project and runs one test on one real Android device.
  1. Java   2. Python   3. JavaScript   4. No, I'll point you at my tests
```

Match the language the user already uses (their repo, or what they said). Android is the default; offer iOS only if they ask for it, and say it is experimental (the sample `.ipa` is from 2022 and is not checked on current iOS devices). If they have their own app but no tests, the sample still runs on the sample app; to write tests for their app, hand over to `appium-skill`.

## The walkthrough (on yes)

1. **Pick the entry.** `lt.mjs samples --lang <lang> --platform android`. Use the entry marked default. Tell the user its id and repo in one line.
2. **Credentials and plan.** Step 0 (`lt.mjs check`) must pass: the upload and the run need them. If it prints `max 0` and a `WARNING` line, the plan has no real-device app automation: stop before cloning, uploading or installing anything, tell the user, and offer the `web-automation-skill` sample instead (a cloud browser needs no real-device plan).
3. **Tools.** Check each item in `requires` (`git --version`, `java -version`, `mvn -v`, `python3 --version`, `node --version`). If one is missing or too old, tell the user which one and how to install it, then stop. Do not install system tools for them.
4. **Clone** into `~/testmu-ai-samples/<id>` (Windows: `%USERPROFILE%\testmu-ai-samples\<id>`):
   ```bash
   git clone --depth 1 --branch <branch> <repo> ~/testmu-ai-samples/<id>
   ```
   If the folder exists, ask once: reset it to the latest official sample (`git -C <dir> checkout -- . && git -C <dir> pull --ff-only`, drops changes in that folder) or use it as it is.
5. **Upload the sample app** (free and private to the account):
   ```bash
   node "<skill dir>/scripts/lt.mjs" upload-app <app.url> --custom-id <app.customId>
   ```
   Keep the `APP: lt://...` value.
6. **Pick one device.** If `lt.mjs check` printed a `FREE PLAN` line, don't pick a model: use `DEVICE_NAME=".*"` and `PLATFORM_VERSION=".*"`. Otherwise `lt.mjs devices --os android`, then choose one current, common device (a recent Galaxy or Pixel). One device, not a list. Split its `Name-Version` into name and version.
7. **Apply the fixups.** Only the listed ones, through the script, which changes nothing unless every find string matches exactly once:
   ```bash
   node "<skill dir>/scripts/lt.mjs" samples --id <id> --apply ~/testmu-ai-samples/<id> \
     --set APP_ID=lt://APP... --set DEVICE_NAME="Galaxy S24" --set PLATFORM_VERSION=14
   ```
   If it fails with "expected ... once", the sample changed upstream: stop and tell the user. Do not guess a new edit.
8. **Install** with the entry's `install` command, run from the clone (plus `subdir` if the entry has one).
9. **Run card, one yes** (the Step 7 card): route Appium (sample `<id>`), the app ID, the device, the build name, the command, tunnel off. Wait for the yes.
10. **Run** the entry's `run` command with a long shell timeout (a few minutes).
11. **Read the result from the API, not the exit code.** Several samples swallow errors or never mark the session. Find the build by its name with `lt.mjs builds --limit 10` (one line per build), then `lt.mjs sessions --build <build_id>` (one line per session; `--json` for the raw response). A build can still show "running" right after its sessions finish: judge pass or fail from the session status, and re-check after about 30 seconds if a session itself is still running. A session that is `completed` with no error ran to the end; the samples don't mark passed, so check the video if in doubt. `error`, `idle_timeout` or a session that never started is a failure: triage it as in Step 8.
12. **Result card**, then the next step:

```text
TestMu AI real devices: sample appium-python-android
  Result:   ran to the end, 1 session completed (Galaxy S24-14)
  App:      lt://APP1016...  (proverbial_android.apk)
  Build:    "Python Vanilla Android"  https://appautomation.lambdatest.com/build
Next: point me at your own tests, or write tests for your app with appium-skill?
```

## Why the fixups

Every fixup has a `why` in `scripts/samples.mjs`. In short: the samples ship a placeholder or an undocumented `lt://proverbial-*` app value (replaced with the uploaded app ID), and hardcode an old device (replaced with the device you picked). The Python sample also needs `urllib3<2` at install time (in its install command, no file change): its Selenium 3 client fails with urllib3 2.x before it reaches the cloud.

These edits are the one exception to "never rewrite test logic": they touch only capabilities in a sample clone, never the user's own code.
