---
name: rook-skill
license: MIT
compatibility: Live testing requires Rook CLI 0.2.0 or newer, network access and a TestMu AI account or a free trial; CI examples require bash and jq.
description: Use rook to test, evaluate, red-team or regression-check an AI agent the user owns, to scan its files for security problems, or to interpret saved Rook results. Does not apply to ordinary unit tests, browser automation or web UI checks without an AI agent under test.
---

# Test agents with Rook

Use Rook to derive scenarios, invoke the target and grade the evidence. Respect
requests to use another tool. For saved-result requests, read the supplied files
without starting setup, a new run or paid analysis.

## Your role

You are the orchestrator: you choose and run Rook commands, and Rook does the
testing work. Discovery is `rook explore`, test design is `rook generate`, and
invocation and grading are `rook run` and `rook report`. When the user asks to
explore, understand, plan tests for or test an agent, run the matching command.
Do not read the target's code to describe the agent, or write your own test
plan or verdicts, in its place. Answer from Rook's agents, scenarios and
verdicts. Read the target's source only for a step Rook needs from you, such as
a profile's transport and command, or to explain a Rook result. If credits or
authorization block the next command, name it and what it needs; manual
analysis is not a substitute.

## Setup and execution

This skill is written for Rook 0.2.0 or newer. Run `rook --version` before any
other rook command:

- Missing: stop. Point the person to the
  [installation instructions](https://github.com/LambdaTest/rook#install); they
  install Rook themselves.
- Below 0.2.0 (compare major, minor and patch as numbers): stop. Tell the person
  this skill needs Rook 0.2.0 or newer and that they update it themselves, as
  the [installation instructions](https://github.com/LambdaTest/rook#install)
  describe. Do not install or update Rook yourself. When they say it is done,
  run `rook --version` again, and continue only on 0.2.0 or newer. If they
  decline, say this skill cannot guide that version, and stop.
- A refusal with `remedy: update` means the service no longer accepts this
  version. Take the same step.

After an update from below 0.1.30, convert the scenario files once (see below).
A profile that came with a clone, or that an older rook wrote, runs its hook
scripts only after `rook profile approve` on this machine (see
[Authorization and credits](#authorization-and-credits)).

Use `rook help <command>` for the installed CLI's options. If a command or
output differs from this skill, consult its help and release notes before
adapting that step. Keep completion and evidence checks intact; do not guess
missing fields or retry paid work to probe compatibility. The person installs
and updates Rook themselves.

Run through your shell, rook (0.1.27+) sends its operational events and error
messages to TestMu AI from the first run and says so once, on stderr. Pass that
notice on to the user; if they want the data kept on the machine, set
`ROOK_TELEMETRY=off` on every rook command.

```bash
rook doctor
rook status --json
rook plan --json
```

Use the next command needed by the current state:

| Need | Command |
| --- | --- |
| Sign in | `rook whoami` first. If it says `not signed in`, ask whether the person has a TestMu AI account: with one, they run `rook login`; in CI, export `LT_USERNAME` and `LT_ACCESS_KEY` (no login step) |
| No account | Only when `rook whoami` says `not signed in` and the person has no account: ask first, then follow the [free trial](references/trial.md) |
| Proof check | The triage sample, one scenario, as in [free trial](references/trial.md) step 4: the person sets the sample up, then about 30 credits, so announce it first |
| Select a project | `rook project use <id>` or `rook project create <name>` |
| Discover agents | `rook explore . --json` |
| Select an agent | `rook agent use <id>` |
| Generate scenarios | `rook generate --total <n> --json`; without a terminal `--total` is required (0.1.30+), except with `--from-scan`, which spends without it |
| Convert old scenario files | `rook migrate --json` previews for free; the user runs `rook migrate` in their own terminal to convert. `--recheck` asks generate's checker first and spends credits |
| Create/test a profile | `rook profile add <name> --from <file>` or `--command '<argv>'`; then `rook profile test --goal "<reply-only goal>"` |
| Approve hook scripts | `rook profile approve <id>` once you have read the files the refusal or `rook profile show <id>` lists, and with the person's yes. Once per machine, and again after the profile or its `scripts/` change |
| Run | `rook sync` before `rook run --json`, or `rook run --local --json` for a local result |
| Read results | `rook report <run-id> --json` |
| Check the project's files for security problems | `rook scan . --json` (0.3.0+): runs nothing and uses no credits. See [scan](references/scan.md) |

Choose the profile's transport and command from the target's source or the
user's invocation details; ask when unknown. See [profiles](references/profiles.md).
Use `rook help <command>` for flags and [scenarios](references/scenarios.md) to
scope a run with `--only`, classes, categories or tags. When an agent has more
than one profile, check the active profile with `rook profile` or pass
`rook run --profile <id>` to select the intended target.

Since 0.1.30 rook reads only `rook.scenario.v1` scenario files. When `run`,
`sync`, `generate` or `scenarios` stops and says to run `rook migrate`, show the
user the free preview (`rook migrate --json`); the user converts by running
`rook migrate` in their own terminal. Conversion is one-way: do it once, on one
machine, and commit the converted files in the same change that moves CI to
0.1.30 or later. See [scenarios](references/scenarios.md).

A scenario file that is not valid YAML stops `run`, `sync`, `generate` and
`scenarios`: the error names the file and line and says to fix it by hand.
Show it to the user. Rook no longer skips such a file.

## Authorization and credits

Before `profile add`, `profile fix`, `profile test` or `run`, inspect the target's
`agent.yaml` for `calls[]` entries with `write: true`. Those commands can reach
the real agent. Use staging and obtain any missing authorization for its effects;
Rook cannot undo them; do not rely on a per-target headless confirmation.
Verify effects through read-only interfaces; inspect available read tools before
concluding that an effect is unverifiable. Keep secrets as `${VAR}` references through
`rook env set`, outside profiles and transcripts.

Rook runs a profile's hook scripts only once they are approved on this
machine. Until then `run`, `profile test` and `profile fix` refuse with
`hooks_not_approved` (exit 1; nothing ran or was charged), and the refusal
names the files to read and the `rook profile approve <id>` command. The same
happens after the profile's hook settings or any file in the agent's `scripts/`
folder change. Those scripts run on this machine and reach the agent: read
them, tell the person what they do, and approve only with their yes. `profile
add` approves the files it writes itself. See [profiles](references/profiles.md).

Announce spending before `explore`, `generate`, `run`, `profile add|fix`, `ask`,
`migrate --recheck` and `report --rca`. `profile test` invokes the target
without Rook model credits.
Since 0.1.20 `run` includes paid RCA by default: it explains failed and
compromised results, and `--rca` adds Unable to Verify ones. Use paid RCA only
with user authorization: otherwise pass `--no-rca` to `run`, and explain a run
later with `report <run-id> --rca` once the user agrees. Track the user's budget across
commands; do not assume the CLI enforces an aggregate task cap. Check its help
for available limits. A null balance means unknown.
Rook checks the organisation's Agent Assurance plan before any model call or
credit spend, whatever the balance. A `plan_required` or `upgrade_plan` refusal
means the plan does not cover that step; nothing ran or was charged. Tell the
user what their plan does not include and do not retry. Do not pass on the
billing, upgrade or trial link the refusal names, or start a purchase (a free
trial's own claim link, and a plan the person asks for during a trial, are
different: see [free trial](references/trial.md)); for plan
options, point to [TestMu AI pricing](https://www.testmuai.com/pricing/). A plan
without Rook cloud runs locally: when sync or cloud status is refused, use
`rook run --local` for a local result. See
[troubleshooting](references/troubleshooting.md).
Rook asks before each tool call it makes. Run through your shell it is headless
and cannot ask: a call no rule covers is refused, and the refusal names the rule
that would cover it, `--allow '<tool>(<subject>)'`. Show that rule to the user
and pass it only once they approve. Never pass `--yes`, which approves every
tool call, and never grant a wildcard on a program that can run others (a shell,
interpreter, package runner, network tool, `git` or `make`).
Headless, a localhost or private-network link that the profile's `collect` hook
returns is not saved as evidence unless a rule names its address, such as
`--allow 'fetch_url(http://127.0.0.1:3000/*)'`. The run lists the links it did
not save and the rule for each. A criterion that needed one can end Unable to
Verify. Pass such a rule only once the user approves it.
See [headless contracts](references/headless-contract.md) for output, grants and
credit accounting.

## Report the evidence

Check the exit status and `discarded`/`halted` fields before claiming completion.
A finished run exits 2 when any scenario failed (0 before rook 0.1.26). Since
0.1.31 a halted run exits 1, 3 or 4 (0 before, or 2 after a failed scenario),
but a run stopped by Ctrl-C or a cancelled job can still exit 0 or 2 with
`halted: true`. `ok: true` can also describe a refused run. Parse JSON only
when a document exists, otherwise use stderr. When the profile's hook reports
the agent's HTTP status, a 5xx that the agent answered is Unable to Verify
(`agent_server_error`), not a halt, so a run against a failing agent can exit
0: read the counts, not only the exit status.
Read the report by this invocation's run ID, not an old default report.

Follow [verdicts](references/verdicts.md): show **Pass**, **Fail** and **Unable to
Verify** separately, quote criterion evidence, identify gaps and compare prior
runs only when their evidence is available. Preserve incomplete results and
unknown metadata; do not invent evidence or replace Rook's verdict with your
own reading of the agent reply.

## References

- [CI](references/ci.md): complete pipeline and verdict gating.
- [MCP](references/mcp.md): server discovery, approval and configuration.
- [Scan](references/scan.md): checking the project's files, reading findings, and testing them with attacks.
- [Troubleshooting](references/troubleshooting.md): setup failures and version-specific verification limitations.
- [Free trial](references/trial.md): no account: when to ask, starting a trial, signing in, the claim link, a sample run that fits, the trial's end, buying a plan if the person asks, and errors.
- [Headless contracts](references/headless-contract.md): JSON shapes and saved-file locations.

Project evidence lives under `.testmuai/rook/`. Credentials and session state
live under `~/.testmuai/rook/`; do not commit that home directory.
