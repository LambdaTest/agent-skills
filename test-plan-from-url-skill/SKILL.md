---
name: test-plan-from-url-skill
description: >
  Paste a URL and get a test plan from KaneAI, with no sign-in needed. The
  agent reads the page, hands plain notes to Kane CLI, and Kane generates the
  test scenarios and test cases (positive, negative and edge). Works with no
  account on the free one-hour Kane CLI trial (100 credits) or with a TestMu
  AI account (10,000 free credits). The plan is Kane's; the agent shows it
  unchanged, saves it as a test-plan file, then offers to refine it or run a
  test in a real browser. Runs in agents that can run commands: Claude Code,
  Cursor, Codex, Gemini CLI. Use when the user gives a URL and asks for a test
  plan, test cases, test scenarios, "what should I test on this site", "write
  tests for this page", or a QA checklist for a web app.
license: MIT
metadata:
  author: TestMu AI
  version: "0.1"
  languages: Any
  category: e2e-testing
---

# Test Plan From a URL

Give this skill one URL. You read the page and write down what is on it. KaneAI turns those notes into test scenarios and test cases through Kane CLI, with no browser run and in about a minute. You show the user Kane's plan and offer the next step.

**You are the operator, not the author.** You collect what the page shows and pass it to Kane. Kane writes the plan. You do not add, remove, reword or rank test cases. If the user wants a change, you pass their words to Kane as a refinement.

## Two ways to run it

| | Free trial (no account) | TestMu AI account |
|---|---|---|
| What it costs the user | Nothing, no sign-up | Nothing, a free sign-up |
| Credits | 100, for one hour | 10,000 on a new account |
| What fits | The plan, and usually one test run after it | The plan, changes to it, test files and browser runs |
| Keeping the work | The user registers and claims the trial | Saved to the user's account |

Measured on two public sites: a plan of 5 scenarios and 20 cases cost 50 credits on one and 141 on the other, saving a plan as test files 54 to 152, one test run 14 to 60 (about 26 on average). So a plan fits the trial on a simple site and can pass 100 credits on a larger one. On a trial, ask for a smaller plan (see Step 2): 4 scenarios and 16 cases cost 40 credits when measured, which leaves 60 for a change to the plan or one or two test runs. Let `kane-cli balance` decide every step after it.

Call the no-account path "the free trial" and nothing else.

## Opening message: explain, then ask twice

Your first message has three parts, in one message.

1. What is doing the work, two lines, with links:
   - **KaneAI** (https://www.testmuai.com/kane-ai/): TestMu AI's end-to-end testing agent. It plans, writes, runs and maintains tests from plain language, on web and mobile. Here it writes the plan.
   - **Kane CLI** (https://www.testmuai.com/kane-cli/): KaneAI in your terminal, built for developers and coding agents. It sends the request to Kane and can run the tests it saves in a real browser.

2. What will happen, in one line: you read the page, Kane writes the plan in about a minute, then the user chooses what to do with it.

3. Two questions, each with a default, so the user can answer in a few words or just say "go":

   > **1. Do you have a TestMu AI account, or do you want to start with the free trial?**
   > (a) **Start the free trial.** No sign-up, 100 credits, one hour. Enough for Kane's test plan.
   > (b) **I have an account, or I'll create one.** Free at https://www.testmuai.com/register/, with 10,000 free credits. The plan is saved to your account and you can run it.
   >
   > **2. Focus.** Is there a part of the site the plan should lean on, such as sign-up, search or checkout? Leave it blank and Kane covers what a new visitor depends on.
   >
   > Say "go" for the defaults: <the account you are signed in to | the free trial>, with no special focus.

Rules for the answers:

- Run `kane-cli whoami` before you ask. If the user is already signed in, name that account in (b) and make it the default. If they are not, the default is the free trial.
- If the user says they already have a TestMu AI account, use it. A trial's work is not moved into an account that already exists.
- Wait for the answer. Ask nothing else before Kane generates the plan.

## Set up

Do these yourself. Stop and tell the user if one fails.

- `kane-cli --version` is 0.10.19 or later. If Kane CLI is missing or older, ask before running `npm install -g @testmuai/kane-cli@latest`.
- **Free trial (1a):** run `kane-cli --help --free-onboarding --agent` and follow the steps it prints. Keep `claim_url`, `claim_expires_at` and the trial's `expires_at`. Send the proof-of-work `nonce` as a string, not a number. Pass the access token to `kane-cli login --token-stdin --identity test-plan` on stdin. Never print the token, write it to a file or put it in the chat.
- **Account (1b):** offer to open the sign-in page, then run `kane-cli login --oauth` and wait for the user to finish in the browser. With no browser on the machine, ask the user to run `kane-cli login` in their own terminal. A new account is free: https://www.testmuai.com/register/
- `kane-cli balance`, and tell the user the credits they start with.

Every credential stays out of the chat. If the user pastes a password or access key into the chat, do not repeat it or write it to a file; tell them to change it and to use their terminal instead.

## Ground rules

1. **Only read the page.** Fetch the URL the user gave and, at most, five pages it links to on the same site. Do not submit forms, sign in, or call the site's APIs.
2. **Notes are facts, not opinions.** Write what is on the page. Do not write what you think is broken or what should be tested; that is Kane's job.
3. **Kane's plan is the plan.** Show every scenario and case Kane returns, in Kane's words and order. If you must add something Kane did not say, put it last under the heading "Agent note", in one or two lines.
4. **A plan is not a result.** Never say a flow works or is broken. Nothing has been run until the user asks for a run.

## Step 1: Read the page (about a minute)

Tell the user "Reading <host>", then fetch the page and write `.test-plan/<host>/site-notes.md` with only these sections:

- **Page:** the address, the title, and the main heading.
- **What a visitor can do:** each visible action, one per line (links in the main navigation, buttons, calls to action).
- **Forms:** each form, with its fields, which are required if the page says so, and the label of its submit button.
- **Linked pages read:** for up to five same-site pages that look like sign-up, login, search, pricing, cart or contact, the same three sections in short.
- **Not seen:** anything you could not read, such as content behind a login or loaded only by script.

Then post two lines to the user: how many pages you read and how many forms and actions you noted. This is the first thing they see, within a minute.

## Step 2: Kane writes the plan

```bash
kane-cli generate "Test plan for <url>. Cover the flows a new visitor depends on<, with extra depth on FOCUS>. Use the attached notes on what the pages contain." \
  --files .test-plan/<host>/site-notes.md \
  --scenario-limit 5 --per-scenario-limit 5 --agent
```

On a trial, use `--scenario-limit 4 --per-scenario-limit 4` so the plan stays inside the 100 credits.

Keep the **request id** from the output; every later command needs it. Save it in `.test-plan/<host>/request.json`.

If the turn ends with a question from Kane instead of a plan, that is normal. Pass the question to the user in Kane's words, then send their answer back:

```bash
kane-cli generate "<the user's answer>" --refine --req <request id> --agent
```

## Step 3: Show Kane's plan

Show the whole plan in one message, unchanged:

- a first line with Kane's totals: "<N> scenarios, <M> test cases, <X> credits used";
- one heading per scenario, in Kane's order;
- under each, a table with two columns, the case and its type (Positive, Negative or Edge), in Kane's words.

Do not merge, drop, reorder or reword cases, and do not add priorities or estimates.

Then save the same plan as `.test-plan/<host>/test-plan.md`: a title line with the site and date, Kane's totals, the scenarios and their case tables, and a last line "Planned by KaneAI through Kane CLI. Nothing has been run yet." Tell the user the file path. This is the document they keep or share.

## Step 4: One next step

Ask once, then act on the answer. On a trial, offer only choices 1 (once), 3 and 5, and check `kane-cli balance` before each:

1. **Change the plan.** The user says what to add, drop or focus on, in their own words. Pass it on with `kane-cli generate "<their words>" --refine --req <request id> --agent`, show the new plan as in Step 3, and update the saved file. On an account this can repeat.
2. **Save it as test files.** `kane-cli generate --save --req <request id> --agent` writes the functional cases as `_test.md` files under `.testmuai/tests/`. Say how many files were written and where. Saving costs about as much as the plan did, so it needs an account.
3. **Run one test now.** The user picks a case; do not run one that would write data to a site that is not theirs.
   - On an account, save first, then `kane-cli testmd run <path to the chosen _test.md> --headless --agent`.
   - On a trial, do not save. If the balance is 28 or more, write one test file yourself with Kane's wording unchanged and run that:

     ```markdown
     ---
     url: <the page this case starts on>
     mode: testing
     max_steps: 30
     timeout: 300
     variables: {}
     ---

     # <case title, as Kane wrote it>

     ## Step 1
     <case title and its expected result, as Kane wrote them>
     ```

   Wait for the final event and the exit code. Give Kane's verdict, Kane's reason, the credits used and the evidence link, or the `kane-cli evidence serve <path>` command if Kane returned only a local file.
4. **Run the whole plan and get a scored report.** Hand over to the Test Coverage Teardown skill (`test-coverage-teardown-skill`). This needs a TestMu AI account.
5. **Stop here.**

## Checkpoints on a trial

Send each of these at most once, with the numbers filled in. Give `claim_url` exactly as the trial returned it.

- **Plan delivered:** right after the plan. "This plan lives in a trial workspace for the next <minutes left> minutes. Register free to keep it, and you get 10,000 credits to run it: <claim_url>"
- **Credits low or used up:** when `kane-cli balance` cannot cover the next step. "You have <balance> credits left and the next step needs about <cost>. Register and claim your trial to keep your data and get 10,000 free credits: <claim_url>" Stop starting new steps.
- **Wrap-up:** the last message. The claim link once more, with the time it stops working (`claim_expires_at`).

If the user already has a TestMu AI account, do not send the claim link: a trial's work is not moved into an existing account. Offer to continue on their account. After a claim, the user signs in with `kane-cli login`.

The trial is saved to its own `trial` profile: if the user was signed in to their own account before, switch the CLI back to it before you finish, and say that you did.

## What to say about Kane

One line each, once, at the moment it applies:

- Before the plan: "**Coverage:** Kane turns what is on your pages into test scenarios and cases, positive, negative and edge, so you can see what a full suite for this site would cover."
- When offering to save: "**Maintenance:** the tests are saved as `_test.md` files you keep in your repo. Later runs replay the saved steps, which is faster and uses far fewer credits, and Kane repairs a replayed step itself when the page has changed."
- When offering a run: "**Real browser:** Kane CLI drives a real Chrome, checks what is on screen against the expected result, and decides pass or fail, with evidence for each run."

## Agents without a terminal

Kane CLI needs a terminal, so this skill runs in agents that can run commands, such as Claude Code, Codex, Gemini CLI and Cursor. In a chat app with no terminal you cannot reach Kane. Say so in one line, then offer a draft: write the plan yourself in the same shape as Step 3, put "Draft by the assistant, not generated by KaneAI" as its first line, and close with how to get Kane's own plan: install Kane CLI and paste the same request into a coding agent.

## Setting up Kane CLI

```bash
npm install -g @testmuai/kane-cli@latest   # Node 18 or later
kane-cli --help --free-onboarding          # no account: how the free one-hour trial starts
kane-cli login --oauth                     # with an account: sign in through the browser
kane-cli whoami
```

References:

- Generating test cases: https://github.com/LambdaTest/kane-cli/blob/main/docs/user-guide/generate-test-cases/overview.md
- Kane CLI skill: https://github.com/LambdaTest/kane-cli/tree/main/.agents/skills/kane-cli
- Agent guide: https://www.testmuai.com/kane-cli/agents.md
