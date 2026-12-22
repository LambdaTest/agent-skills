# Try an official TestMu AI sample

For a user with no web tests yet: clone an official TestMu AI (formerly LambdaTest) sample and run its one test on one cloud browser. You do every step yourself and ask only twice: which language (and framework), and the yes on the run card.

The sample list lives in `scripts/samples-web.mjs`; print it with:

```bash
node "<skill dir>/scripts/lt-web.mjs" samples                         # all
node "<skill dir>/scripts/lt-web.mjs" samples --lang python --framework selenium
node "<skill dir>/scripts/lt-web.mjs" samples --json                  # machine-readable
```

It needs no network and no credentials. Each entry has the repo, branch and folder, the tools it needs, the install and run commands, the build name it reports under, its fixups and known caveats. Each sample runs one test on the browser and OS its own code sets (the session list shows which).

## When to offer it

- `detect-web.mjs` prints `"noTestsFound": true` (no framework found), or
- the user says they have no tests, or just wants to try the grid.

Say what you found and offer it in one question:

```text
I found no Selenium, Playwright, Cypress or WebdriverIO tests in this folder.
Want to try an official TestMu AI sample first? It runs one test on one cloud browser.
  1. Java   2. Python   3. JavaScript   4. No, I'll point you at my tests
```

Match the language the user already uses. Selenium is the default for every language; offer Playwright when the user asks for it or already uses it.

## The walkthrough (on yes)

1. **Pick the entry.** `lt-web.mjs samples --lang <lang> --framework selenium` (or `playwright`). Tell the user its id and repo in one line.
2. **Credentials.** Step 0 (`lt-web.mjs check`) must pass: the samples read `LT_USERNAME` and `LT_ACCESS_KEY` from the environment.
3. **Tools.** Check each item in `requires` (`git --version`, `java -version`, `mvn -v`, `python3 --version`, `node --version`). If one is missing or the wrong version, tell the user which one and how to install it, then stop. Do not install system tools for them.
4. **Clone** into `~/testmu-ai-samples/<id>` (Windows: `%USERPROFILE%\testmu-ai-samples\<id>`):
   ```bash
   git clone --depth 1 --branch <branch> <repo> ~/testmu-ai-samples/<id>
   ```
   If the folder exists, ask once: reset it to the latest official sample (`git -C <dir> checkout -- . && git -C <dir> pull --ff-only`, drops changes in that folder) or use it as it is.
5. **Apply the fixups** (skip when the entry has none). Only the listed ones, through the script, which changes nothing unless every find string matches exactly once:
   ```bash
   node "<skill dir>/scripts/lt-web.mjs" samples --id <id> --apply ~/testmu-ai-samples/<id>
   ```
   If it fails with "expected ... once", the sample changed upstream: stop and tell the user. Do not guess a new edit.
6. **Install** with the entry's `install` command, run from the clone (plus `subdir` if the entry has one).
7. **Run card, one yes** (the Step 5 smoke card): the sample id and framework, the one test, the browser and OS the sample sets, tunnel off, the build name, the command. Wait for the yes.
8. **Run** the entry's `run` command with a long shell timeout.
9. **Read the result from the API, not the exit code.** Several samples catch errors and exit 0. Find the build by its name with `lt-web.mjs builds`, then `lt-web.mjs sessions --build <build_id>` for the session status (one line per row; `--json` for the raw response). A build can still show "running" right after its sessions finish: judge pass or fail from the session status, and re-check after about 30 seconds if a session itself is still running. A failed session: triage it as in Step 7.
10. **Result card**, then the next step:

```text
TestMu AI browser grid: sample selenium-python
  Result:   1 passed (browser and OS as shown in the session)
  Build:    "Selenium 4 Example"  https://automation.lambdatest.com/build
Next: point me at your own tests, or write tests with selenium-skill?
```

Skip Step 6 (full run): the sample has one test.

## Why the fixups

Every fixup has a `why` in `scripts/samples-web.mjs`. In short:

- Selenium Python: the hub URL uses `http://` with the credentials in it; it becomes `https://`.
- Playwright JavaScript and Java: they compare the exact DuckDuckGo results title, which changes with DuckDuckGo wording, so the check becomes "the title names the search term". The JavaScript sample also reads the title before the results load, so it waits 2 seconds first, like the Python and Java samples. The Java sample URL-encodes the capabilities and then sends the raw JSON; it sends the encoded value.
- Selenium Java needs `-Dsuite=single.xml`: its README says `mvn test`, but `pom.xml` takes the suite file from `${suite}` with no default.

These edits are the one exception to "never rewrite test logic": they touch only a sample clone, never the user's own code. The Playwright samples search DuckDuckGo, a third-party site; a bot check there fails the test without any setup problem.
