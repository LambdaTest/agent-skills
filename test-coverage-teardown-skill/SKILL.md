---
name: test-coverage-teardown-skill
description: >
  Run a Test Coverage Teardown of a web app with Kane CLI. Paste a URL: Kane CLI
  writes the test plan, runs every safe case in a real browser, and
  failures are run again so Kane's own verdict can separate a site issue from
  a test problem and a flaky test. The agent shows Kane's plan within two
  minutes, posts each result as it lands, and hands over a scored report
  (score out of 100, site issues, coverage by scenario) built from Kane's
  results. It adds no findings of its own. Needs a free TestMu AI account
  (1,000 free credits for 7 days, no card); the agent asks the user to sign in when it
  starts. Works in agents that can run commands: Claude Code, Cursor, Codex,
  Gemini CLI. Use when the user gives a URL and asks for a test coverage
  teardown, a QA audit, "what's broken on this site", "audit my app", "test
  this site", or wants to see what Kane finds on a site.
license: MIT
metadata:
  author: TestMu AI
  version: "0.1"
  languages: Any
  category: e2e-testing
---

# Test Coverage Teardown

Give this skill one URL. You read the page, and Kane CLI writes the test plan and runs the flows the user picks in a real browser. Failures are run a second time, and Kane's own verdict says whether the site or the test is at fault, or the test is flaky. Every plan line, verdict and link comes from Kane.

**You are the operator, not the auditor.** You collect what the page shows, pass it to Kane, start the runs and relay Kane's verdicts. You do not write test cases, judge the site, explain failures in your own words, or add findings.

**The user is never left looking at a blank screen.** Kane's plan reaches them within two minutes, and every run posts its result as it lands.

## What it needs

- **An agent that can run commands:** Claude Code, Cursor, Codex CLI, Gemini CLI or similar. It does not run in a chat app with no terminal; say so and stop if you have none.
- **A TestMu AI account.** It is free to create at https://www.testmuai.com/register/, with 1,000 free credits, valid for 7 days, and no card. The credits are shared across KaneAI, Kane CLI, Agent Testing and Agent Assurance. You ask the user to sign in when you start, and the sign-in happens in their browser.

Measured on two public sites (20 cases planned and 16 run on each): the plan 52 to 141 credits, saving it 72 to 152, each run 14 to 60 credits (about 26 on average) and 1 to 3 minutes. A complete teardown used roughly 730 to 1,200 credits, so a larger site can need more than a new account's 1,000 credits. Always let `kane-cli balance` decide, not these numbers.

## Opening message: explain, then ask twice

Your first message has three parts, in one message.

1. What is doing the work, in one line with its link. Many users will not know it:
   - **Kane CLI** (https://www.testmuai.com/kane-cli/): TestMu AI's end-to-end testing agent for developers and coding agents. It plans tests from plain language, runs them in a real browser, and returns pass or fail with evidence.

2. What will happen, in one line: you read the page, Kane writes the plan in about two minutes, the user picks what to run, and results arrive one by one.

3. The sign-in and one question:

   > **Sign in.** This runs on your TestMu AI account. It is free to create (https://www.testmuai.com/register/), with 1,000 free credits, valid for 7 days, and no card. I'll open the sign-in in your browser now.
   >
   > **The site.** (a) A public site. (b) My own app. (c) My own app, and the flows need a login.
   >
   > Say "go" and I'll treat it as a public site.

Rules:

- Run `kane-cli whoami` before you ask. If the user is already signed in, skip the sign-in line and say which account you will use.
- If they are not signed in, start `kane-cli login --oauth` and wait for the user to finish in the browser. A new user creates the account on that same page. Never ask for a password or an access key in chat.
- Do not start a no-account trial. If the user will not sign in, stop and say the teardown needs the free account.
- Offer (c) only for the user's own app. Set the login up as `reference/app-login.md` describes.
- Ask nothing else before Kane writes the plan.

## Credits

Read `kane-cli balance` before saving the plan and before each batch of runs. If the balance does not cover what the user picked, say how many cases fit, run those in plan order, and point to plans: https://www.testmuai.com/pricing/. Never interrupt a run in progress to say this.

## What to say about Kane, and when

The user is watching an agent work. Tell them what Kane is doing at the moment it does it, so they learn the product while they wait. One line each, once, in plain words. Do not stack them, and add no claim that is not in this section.

At fixed moments:

| Moment | Line |
|---|---|
| Before the plan | "**Coverage:** Kane turns what is on your pages into test scenarios and cases, positive, negative and edge, so you can see what a full suite for this site would cover." |
| Before the first run | "**Real browser:** you write one sentence, Kane CLI plans the steps, performs each one in a real Chrome, checks the result and returns pass or fail. Each run comes with an evidence pack: steps, screenshots and logs." |
| After the first result | "**No selectors:** these tests are plain English. Kane finds the elements itself, so there is no locator code to write or fix." |
| Before the re-check | "**Flaky, or a real issue:** a second run tells them apart, and for every failure Kane says whether the site or the test is at fault." |
| When handing over the test files | "**Maintenance:** the tests are `_test.md` files you keep in your repo. Unchanged steps replay from cache with no LLM cost, and when the page changes Kane re-authors the broken step and records the change for review." |
| At the end | "**Where it runs next:** the same files run in CI (GitHub Actions, GitLab, Jenkins), and any recorded flow exports as Playwright code." |

While runs are in progress, when a wait passes one minute, post one of these instead of a bare "still running". Use each once, in this order, and stop when they run out:

1. "**How Kane reads a page:** for every step it takes a snapshot of the page (the DOM, the accessibility tree and a screenshot), acts, then asserts. It checks the DOM first and falls back to vision."
2. "**Why a separate testing agent:** a coding agent that tests its own change is grading its own homework. Kane CLI is the co-agent that runs the flow on the real app and hands back a verdict with evidence the next person can check."
3. "**How it works with your coding agent:** Claude Code, Cursor, Codex and Gemini CLI call Kane CLI the way I am doing now. The agent writes the objective, Kane CLI runs it and returns a result the agent can read and act on."
4. "**Beyond the browser:** the same plain-English tests cover web, API and database checks, and mobile on emulators, simulators and real devices."
5. "**From spec to proof:** Kane can also read a spec from Jira, Confluence or Linear, design one test per requirement, and show which requirements a real run has proven."

More on each: https://www.testmuai.com/kane-cli/

## Set up

Do these yourself. Stop and tell the user if one fails.

- `kane-cli --version` is 0.10.19 or later. If Kane CLI is missing or older, ask before running `npm install -g @testmuai/kane-cli@latest`.
- **Sign-in:** offer to open the sign-in page, then run `kane-cli login --oauth` and wait for the user to finish in the browser. With no browser on the machine, ask the user to run `kane-cli login` in their own terminal. A new account is free: https://www.testmuai.com/register/
- `kane-cli balance`, and tell the user the credits they start with.
- The site loads: `curl -sIL -m 20 <url>`. If it does not, say it is unreachable from this machine and stop.

Every credential stays out of the chat. If the user pastes a password or access key into the chat, do not repeat it or write it to a file; tell them to change it and to use their terminal instead.

## Ground rules

1. **Do not write data to a site that is not the user's.** Never run a case that completes a sign-up, places an order, sends a message or changes an account on a public site. List such cases as "not run: would write data" and move on. Also leave out a case that needs an existing account or other real test data the user has not given you (a "valid login" case, for example): list it as "not run: needs test data". On the user's own app, ask before running them.
2. **Kane's plan is the plan.** Show every scenario and case Kane returns, in Kane's words and order. Do not add, drop, reword or rank cases.
3. **Kane's verdict is the verdict.** Report passed or failed as Kane reports it, with Kane's own reason. Do not explain a failure yourself, and do not read the site's source or call its APIs to chase a cause.
4. **Never start a step the balance cannot cover.** Check `kane-cli balance` before saving the plan and before each batch of runs, and compare it with the costs above.
5. **One site, the whole plan.** On an account the default is every safe case in the plan. Up to 3 in parallel, never more. A bigger plan (more scenarios, more pages) only when the user asks for it.
6. If you must add something Kane did not say, put it last under the heading "Agent note", in one or two lines.

## Step 1: Read the page (minute 0 to 1)

Tell the user "Reading <host>", then fetch the page and write `.teardown/<host>/site-notes.md` with only these sections:

- **Page:** the address, the title, and the main heading.
- **What a visitor can do:** each visible action, one per line (links in the main navigation, buttons, calls to action).
- **Forms:** each form, with its fields, which are required if the page says so, and the label of its submit button.
- **Linked pages read:** for up to five same-site pages that look like sign-up, login, search, pricing, cart or contact, the same three sections in short.
- **Not seen:** anything you could not read, such as content behind a login or loaded only by script.

Notes are facts, not opinions. Do not write what you think is broken or what should be tested.

Post two lines: how many pages you read, and how many forms and actions you noted.

## Step 2: Kane writes the plan (minute 1 to 2)

```bash
kane-cli generate "Test plan for <url>. Cover the flows a new visitor depends on. Use the attached notes on what the pages contain." \
  --files .teardown/<host>/site-notes.md \
  --scenario-limit 5 --per-scenario-limit 4 --agent
```

Keep the **request id**. Save it, with everything else you learn in this teardown, in `.teardown/<host>/state.json`.

If the turn ends with a question from Kane instead of a plan, pass it to the user in Kane's words and send the answer back with `kane-cli generate "<answer>" --refine --req <request id> --agent`.

Show the whole plan in one message, unchanged: a first line with Kane's totals ("<N> scenarios, <M> test cases, <X> credits used"), then one heading per scenario with a two-column table, the case and its type (Positive, Negative or Edge).

Say the Coverage line before you start the plan.

## Step 3: The user picks what to run

Save the plan as test files, then ask one question.

```bash
kane-cli generate --save --req <request id> --agent    # writes _test.md files under .testmuai/tests/
```

Saving writes the functional cases only (performance cases get no file), and it uses credits (about 54 when measured). Say how many files were written, and which cases have no file.

Check each saved file's frontmatter for a `url:` line. If it is missing, add the page the case starts on, taken from Kane's plan, and say in an agent note that you did.

Work out the run list first: every case with a test file, minus the ones ground rule 1 rules out. Then ask:

> Kane planned <M> cases. <R> can be run: <W> would write data to a site that is not yours and <P> have no test file, so I leave those out.
> - **Complete teardown (default):** all <R>, three at a time. About <R × 27> credits and <R ÷ 2, rounded up> minutes. You have <balance> credits.
> - **Quick pass:** one case per scenario, about <scenarios × 27> credits.
> - Or name the cases you want, or say "change the plan" and tell me what to add or drop.

If the user said to use the default, or does not answer a second time, run the complete teardown. If the balance does not cover it, say how many cases fit, run those in plan order,.

- "Change the plan" goes back to Kane: `kane-cli generate "<their words>" --refine --req <request id> --agent`, then show the plan and ask again.
- Apply ground rule 1 to the chosen cases before you run anything, and tell the user which you are leaving out and why. If a scenario has no Positive case that is safe to run, take its first safe Negative or Edge case, or skip the scenario and say so.
- Only cases with a saved test file can be run.

## Step 4: Run, and post each result as it lands

Run the chosen tests in a real headless browser. Order the list so Positive cases run first, then Negative, then Edge. One test:

```bash
kane-cli testmd run <path to the _test.md> --headless --agent
```

Several tests, at most three at a time. Pass each file by its path, not the folder:

```bash
kane-cli testrun run <file 1> <file 2> <file 3> --parallel 3 --agent
```

Read the Kane CLI skill's `references/testrun.md` and `references/parallel.md` first if it is installed; where they differ from this file, they win. Never start several `kane-cli testmd run` commands at once yourself.

Before the first run, say the Real browser line, what is running and how long it should take. After the first result, say the No selectors line. Then **post one line as each test finishes**, in this shape, and nothing longer:

> 2 of 13 · Search for a product · **failed** · Kane: "<Kane's one-line reason>" · 58 credits · <evidence link>

Use the link Kane returns for the run. If more than two minutes pass with no result, post a one-line "still running: <case>, minute <n>", or the next line from "What to say about Kane, and when".

## Step 5: Re-check the failures

Say the Flaky line, then run each failed test once more, the same way, and post its second result as it lands.

A failed test is not a broken site. Kane says which it is: every failed run carries a verdict with a `family` and a `confirmed` flag. Label each case from Kane's two runs by this rule alone:

| Kane's two runs | Label |
|---|---|
| Passed the first time (do not re-run) | **passed** |
| Failed, then passed | **flaky** |
| Failed twice, and both verdicts say the test is at fault (`family` is `automation_bug`) | **test problem** |
| Failed twice, and Kane confirms an application issue both times (`family` is `application_issue`, `confirmed` is true) | **site issue** |
| Failed twice, and Kane's two verdicts disagree | **unclear: Kane's runs disagree** |

These are the only labels you add. Never call a case "broken" and never count a test problem as a problem with the site. Give Kane's bug title and one-line reason next to the label, in Kane's words.

If the balance cannot cover the re-check, skip it, say so, and label first-run failures "failed once, not re-checked".

## Step 6: Build the report and hand it over

The user gets a report, not raw output. A script in this skill builds it, so the score and layout are the same every time and nothing in it is your opinion.

1. Write `.teardown/<host>/results.json` with every planned case, in plan order:

   ```json
   {
     "url": "<the URL>",
     "date": "<YYYY-MM-DD>",
     "credits": { "plan": 0, "save": 0, "runs": 0 },
     "cases": [
       {
         "scenario": "<Kane's scenario name>",
         "title": "<the case, as Kane wrote it>",
         "type": "Positive | Negative | Edge",
         "label": "passed | flaky | site issue | test problem | unclear | not run",
         "reason": "<Kane's one-line reason, for anything that failed at least once>",
         "bug_title": "<Kane's bug title, if it gave one>",
         "fix": "<Kane's suggested fix, for a site issue>",
         "proof": "<the evidence lines Kane recorded, for a site issue>",
         "evidence": "<Kane's share link, or the local evidence file path>",
         "not_run_reason": "<would write data | needs test data | no test file | not chosen>"
       }
     ]
   }
   ```

   Copy Kane's words. Do not reword a reason, a bug title or a fix. For `credits`, add up what Kane reports for the plan, the save and each run. Do not use the drop in the account balance: a team account is shared, so the balance also moves for other people's work.

2. Build the report:

   ```bash
   node <this skill's folder>/scripts/report.mjs .teardown/<host>/results.json
   ```

   It writes `report.md` and `report.html` next to the results file and prints the summary. If the script is missing (the skill was read from a URL and not installed), fetch it from https://raw.githubusercontent.com/LambdaTest/agent-skills/main/test-coverage-teardown-skill/scripts/report.mjs first.

3. Send one message, built from the script's output and nothing else:

   - **The score:** "<score> / 100, grade <grade>", then the script's headline sentence.
   - **How it adds up:** the three point lines (flow health, coverage, site issues).
   - **Site issues**, if any: Kane's bug title, Kane's reason, and the evidence link for each. These are the finding.
   - **Flaky flows**, one line each.
   - **Counts:** passed, not run, and Kane's tests that need repair, in one line.
   - **The report files:** the paths of `report.html` and `report.md`, and offer to open the HTML one.
   - Where the test files are (`.testmuai/tests/...`), with the Maintenance line.

   Do not paste the full case table into the chat; it is in the report.

How the score works, so you can answer questions about it:

- Flow health, 70 points: of the cases where Kane gave a clear verdict on the site, a pass counts 1, a flaky flow counts half, a site issue counts 0.
- Coverage, 30 points: cases with a clear verdict, over cases planned. Cases not run and Kane's own test problems lower this part.
- Minus 5 for each site issue Kane confirmed, at most 20.
- Grades: A is 90 and up, B 80 to 89, C 70 to 79, D 60 to 69, F below 60.

The score covers the flows Kane planned from the pages that were read. Never present it as a score for the whole site, and never change a number the script printed.

## Step 7: One next step

Say the Where it runs next line, then ask once and act:

1. **Run what is left.** Any cases not run yet (after a quick pass, or cases the balance did not cover). Check the balance first.
2. **Go wider.** Kane plans more of the site: give more pages or a feature to cover, and the new cases are saved and run the same way.
3. **Fix the test problems.** Kane refines the cases it marked as test problems, and you run them again.
4. **Change the plan.** The user says what to add or drop, Kane refines it, and the new cases can be saved and run.
5. **Put these tests in CI.** Point to the CI guide: https://github.com/LambdaTest/kane-cli/blob/main/docs/user-guide/cicd.md
6. **Stop here.**

## Setting up Kane CLI

```bash
npm install -g @testmuai/kane-cli@latest   # Node 18 or later
kane-cli login --oauth                     # sign in, or create the free account, in the browser
kane-cli whoami
npx @testmuai/kane-cli-skill               # optional: the Kane CLI skill, for Claude Code, Codex CLI and Gemini CLI
```

References:

- Kane CLI skill: https://github.com/LambdaTest/kane-cli/tree/main/.agents/skills/kane-cli
- Generating test cases: https://github.com/LambdaTest/kane-cli/blob/main/docs/user-guide/generate-test-cases/overview.md
- CI guide: https://github.com/LambdaTest/kane-cli/blob/main/docs/user-guide/cicd.md
- Agent guide: https://www.testmuai.com/kane-cli/agents.md
