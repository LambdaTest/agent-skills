// Official TestMu AI (formerly LambdaTest) Appium samples for users who have no app or tests yet. Data only.
// Read by `node lt.mjs samples`. Each fixup is a literal find/replace that must match exactly once in the
// cloned file; {APP_ID}, {DEVICE_NAME} and {PLATFORM_VERSION} are filled in when the fixups are applied.
// `build` is the build name the sample sets, used to find its result with `lt.mjs builds`.
// Checked against each repository's default branch on 2026-12-22 (HEAD sha in the comment above each repo).

export const APPS = {
  android: { url: "https://prod-mobile-artefacts.lambdatest.com/assets/docs/proverbial_android.apk", customId: "proverbial-android" },
  ios: { url: "https://prod-mobile-artefacts.lambdatest.com/assets/docs/proverbial_ios.ipa", customId: "proverbial-ios" },
};

const IOS_NOTE = "Experimental: the sample .ipa dates from 2022 and has not been checked on current iOS real devices. Prefer Android for a first run.";
const VENV = "python3 -m venv .venv && . .venv/bin/activate";

// LambdaTest/LT-appium-java @ 39c52d366d0aeeecf1a8d156fb3f46179e11d6eb
const java = (os, file, device, version, build) => ({
  id: `appium-java-${os}`,
  language: "java",
  framework: "appium",
  platform: os,
  repo: "https://github.com/LambdaTest/LT-appium-java",
  branch: "master",
  requires: ["git", "java 11+", "mvn"],
  install: "mvn -q -DskipTests test-compile",
  run: `mvn test -P ${os}`,
  app: APPS[os],
  build,
  fixups: [
    { file, find: 'setCapability("app", "APP_URL")', replace: 'setCapability("app", "{APP_ID}")', why: "The sample ships a placeholder; point it at the uploaded sample app." },
    { file, find: `setCapability("deviceName", "${device}")`, replace: 'setCapability("deviceName", "{DEVICE_NAME}")', why: "Use the device picked from `lt.mjs devices`, not a hardcoded one that may be retired." },
    { file, find: `setCapability("platformVersion", "${version}")`, replace: 'setCapability("platformVersion", "{PLATFORM_VERSION}")', why: "Match the OS version of the picked device." },
  ],
  notes: [
    "The README says Java 8, but its TestNG 7.6.1 dependency is built for Java 11, so use Java 11 or later.",
    "The test never sets lambda-status, so the dashboard shows the session as completed, not passed: judge the result from the session status and video.",
    ...(os === "android" ? ["Only AssertionError is caught: a missing element ends the run with a stack trace before driver.quit(), and the session stays open until its idle timeout."] : [IOS_NOTE]),
  ],
  default: os === "android",
});

// LambdaTest/LT-appium-python @ f7931eb977d75b56566f8bc4d321798db925a35a
const python = (os, file, device, version, build) => ({
  id: `appium-python-${os}`,
  language: "python",
  framework: "appium",
  platform: os,
  repo: "https://github.com/LambdaTest/LT-appium-python",
  branch: "master",
  requires: ["git", "python3 3.8+"],
  install: `${VENV} && pip install -r requirements.txt "urllib3<2"`,
  run: `. .venv/bin/activate && python ${file}`,
  app: APPS[os],
  build,
  fixups: [
    { file, find: `"app": "lt://proverbial-${os}"`, replace: '"app": "{APP_ID}"', why: "Use the sample app uploaded to this account instead of an alias that is not documented." },
    { file, find: `"deviceName": "${device}"`, replace: '"deviceName": "{DEVICE_NAME}"', why: "Use the device picked from `lt.mjs devices`, not a hardcoded one that may be retired." },
    { file, find: `"platformVersion": "${version}"`, replace: '"platformVersion": "{PLATFORM_VERSION}"', why: "Match the OS version of the picked device." },
  ],
  notes: [
    "A bare `except:` hides failures and the exit code is 0 either way: judge pass or fail from the session status (`lt.mjs builds`, then `lt.mjs sessions --build <id>`), never from the exit code.",
    "Appium-Python-Client 1.0.2 pulls Selenium 3, which breaks with urllib3 2.x, so install pins urllib3 below 2 (no file change). On Windows activate with `.venv\\Scripts\\activate`.",
    ...(os === "ios" ? [IOS_NOTE] : []),
  ],
  default: os === "android",
});

// LambdaTest/LT-appium-nodejs @ 1d4ac0b9c8563dac578fbb9b53ed966d73135188
const node = (os, file, q, device, version, build) => ({
  id: `appium-javascript-${os}`,
  language: "javascript",
  framework: "appium",
  platform: os,
  repo: "https://github.com/LambdaTest/LT-appium-nodejs",
  branch: "master",
  requires: ["git", "node 18+", "npm"],
  install: "npm install",
  run: `node ${file}`,
  app: APPS[os],
  build,
  fixups: [
    { file, find: `${q.key("app")}: ${q.val(`lt://proverbial-${os}`)}`, replace: `${q.key("app")}: ${q.val("{APP_ID}")}`, why: "Use the sample app uploaded to this account instead of an alias that is not documented." },
    { file, find: `${q.key("deviceName")}: ${q.val(device)}`, replace: `${q.key("deviceName")}: ${q.val("{DEVICE_NAME}")}`, why: "Use the device picked from `lt.mjs devices`, not a hardcoded one that may be retired." },
    { file, find: `${q.key("platformVersion")}: ${q.val(version)}`, replace: `${q.key("platformVersion")}: ${q.val("{PLATFORM_VERSION}")}`, why: "Match the OS version of the picked device." },
  ],
  notes: [
    "Uses the old `wd` client and never sets lambda-status. A failed step can end the process with an unhandled rejection before quit(), so judge the result from the session status, not the exit code.",
    ...(os === "ios" ? [IOS_NOTE] : []),
  ],
  default: os === "android",
});

const androidJs = { key: (k) => k, val: (v) => `"${v}"` };
const iosJs = { key: (k) => `'${k}'`, val: (v) => `'${v}'` };

export const SAMPLES = [
  java("android", "src/test/java/vanilla_android.java", "Galaxy S20", "11", "Java Vanilla - Android"),
  java("ios", "src/test/java/vanilla_ios.java", "iPhone 12", "15", "Java Vanilla - iOS"),
  python("android", "android.py", "Galaxy S20", "10", "Python Vanilla Android"),
  python("ios", "ios.py", "iPhone 12", "14", "Python Vanilla iOS"),
  node("android", "Android.js", androidJs, "Galaxy S20", "11", "NodeJS - Android"),
  node("ios", "IOS.js", iosJs, "iPhone 12", "14", "NodeJS Vanilla - iOS"),
];
