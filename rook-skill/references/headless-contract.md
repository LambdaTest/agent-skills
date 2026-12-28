# Headless output contracts

Use `rook help <command>` for installed command flags. The shapes below describe
the outputs used by this workflow. Validate required fields in actual responses;
if they differ, consult the installed CLI's documentation before adapting the
parser. Extra fields need not block a run; missing completion or verdict fields
must not be treated as success.

## Completion and output

Exit 0 means command completion. A finished `rook run` exits 2 when a scenario
failed, including a compromised attack (0 before rook 0.1.26). Since 0.1.31 a
`rook run` that halted before it finished exits 1, 3 or 4 instead of 0 (or 2,
after a failed scenario), and a halt outranks failing scenarios; a run stopped
by Ctrl-C or a cancelled job (SIGTERM) still exits 0 or 2 with `halted: true`,
and a second signal exits 130 with no JSON. A run whose scenarios all ran
without a Fail but whose failure explanation stopped also exits 1, 3 or 4, with
`halted: false`, and stderr reads `rook: <why> — run stopped, exit N`.
`rook report --rca` that halts while explaining also exits 1, 3 or 4 (0.1.31+).
Since 0.2.0 a run whose only problem is a failed scenario (exit 2) prints no
`Diagnostic ID … Log …` footer.

Since 0.1.30 `rook generate` exits 0 when it finished, when there was nothing
to do, or when the plan was declined. It exits 2 when it refused the request (a
bad flag value, no active agent, `total_required`) or could not finish it: a
failed writer, a scenario check that did not answer, a busy workspace, an
interrupt, an unexpected error, or (0.1.31+) a `--replace` id that was not
replaced. When a lost sign-in or credits stopped it, it exits 3 or 4 instead.
`rook scenarios` exits 2 on scenario files in the old format and, since
0.2.0, on a scenario file that is not valid YAML.

Exit 3 means sign-in is needed (`auth status` and `whoami` report it with
exit 1), exit 4 means the account is out of Agent Assurance credits, and exit
1 covers every other failure, including `rook migrate` with files left to fix
by hand (its preview too) and a flag the parser rejects.
Check run verdicts as well as command status.

Commands that emit JSON write one document to stdout and prose to stderr.
`--verbose` writes text events to stderr, not a machine-readable event stream.

| Command with `--json` | Output |
| --- | --- |
| `plan` | `{ username, user_id, org_name, org_id, subscription, credits }`; null credits means the balance could not be read |
| `run` | `{ ok, error?, run_id?, halted, reason?, discarded?, code?, unrunnable?, flag_problems?, credits, report? }`; a refusal's `code` names it, such as `hooks_not_approved` |
| `profile approve` (0.2.0) | `{ ok, profiles: [{ profile, files, loads_from_outside }] }` |
| `report` | `{ run_id, name?, dir, report }`; `dir` is the evidence folder |
| `scenarios list` | `{ agent_id, profile_id, total, runnable, scenarios: [{ scenario_id, title, feature_id, class, category?, state, excluded, excluded_reason?, capped, unrunnable, multi_turn, criteria }] }`; since 0.1.30 rows carry no `metadata_version` and there is no `notice` list |
| `generate` (0.1.30+) | one object on every path but a parser error: `{ ok, written, replaced, counts, planned_total, written_total, skipped, declined, gaps, dropped, credits, summaries, plan_id?, credits_estimate?, discarded?, code?, reason? }`; each item of `skipped`, `declined`, `gaps` and `dropped` is `{ code, reason }`, not a string |
| `migrate` | `{ applied, left_to_fix, agents: [{ agent_id, applied, backup?, files }] }`; each file is `{ file, action, scenario_id?, reason?, command?, changes?, held_reason?, recheck?, recheck_reason? }`, and since 0.2.0 `action` can be `unrule` and `held_reason` names a scenario generate held back; `rook migrate --json` is a preview and writes nothing; a refusal is `{ ok: false, error }` with exit 1, and its error says what was already converted |
| `scenarios exclude/include/delete` | `{ ok: true, verb, ... }` |
| `status` | `{ project_id, offline, agents: [{ local_id, name, tree, offline, features, scenarios, profiles, unfinished_runs, owed_runs }], runs? }` |
| `mcp list` | `{ errors, servers: [{ name, origin, transport, state, source, changed_since_approval, shadowed_by }] }` |
| Other `mcp` operations | `{ ok, lines: string[] }`, with configuration inside `lines` |
| `ask` | `{ answer, command?, blocked_by?, summary? }`; the suggested command is not executed |
| `update auto` | `{ ok, pinned }`; changes the update-notice preference |
| `doctor` (0.1.12+) | `{ version, diagnostic_session, diagnostic_log, upstream_session, session_logs, registration, log_level, node, os, workspace, environment, controller, api, identity, auth, project, mode, tty, env }`; `os` is `{ name, version, arch }`, `controller` and `api` are `{ url, status }`, `env` holds the terminal facts, and unreadable parts are null |

`status.agents[].tree` is `unsynced`, `clean`, `ahead`, `diverged`, `behind` or
`unknown`. Unknown means offline, not clean.

Some releases emit text despite accepting `--json` on `explore`, `sync`,
`profile add/fix/test`, `report --rca` and `update` without `auto`. Since
0.1.30 `rook generate --json` prints exactly one result object on stdout, on
every path but a flag the parser rejects, and its progress on stderr.
Check for a JSON document before parsing; otherwise inspect exit status and
saved files. After authorized RCA, use `rook report <run-id> --json` to read the result.
`rook update` may replace the CLI; check its version afterward. Since 0.1.12 a
Homebrew install runs `brew upgrade` itself and exits 1 when Homebrew installs
nothing new, for example while the tap trails a new npm release.

## Errors and partial runs

An error document can contain `{ "ok": false, "error": "...", "remedy": "..." }`.
Use `error`, or `reason` when present. Translate remedy tokens with
[troubleshooting](troubleshooting.md).

- `discarded: "refused"` can accompany `ok: true` and exit 1. Nothing ran.
  Since 0.2.0 `code: "hooks_not_approved"` means the profile's hook scripts are
  not approved on this machine; `reason` names the files and the
  `rook profile approve` command (see [profiles](profiles.md)).
- `discarded: "declined"` can exit 0 without a run.
- `halted: true` can retain a report. Since 0.1.31 a halted run exits 1 (the
  agent never answered, rook's service could not be reached or is older than
  the CLI, or the runner failed), 3 (sign-in lost) or 4 (credits ran out), and
  stderr reads `rook: <why> — run halted, exit N (run <id>; rook report <id>
  for details)`. Before 0.1.31 it exited 0 (2 after a failed scenario), and
  Ctrl-C or a cancelled job still can. The JSON keeps `ok: true`,
  `halted: true` and `reason`: `agent_unreachable`, `runner_error`,
  `unreachable` or `outdated` (exit 1), `unauthorized` (3), `budget` (4),
  `interrupted`, or a sentence when the run could not start or finish (exit 1).
  Present it as incomplete.
- Gate refusals on `report`, `status` and `ask`, and parser errors, may leave
  stdout empty. Use the stderr diagnostic rather than inventing an error object.
- A command that calls the model controller or opens an upstream job refuses
  before anything runs or is charged when its session could not be registered.
  Report it as no run and no spend, using the diagnostic it returns.
- Since 0.1.12, `sync` exits 1 when the service leaves any agent it was sent
  unanswered, even after recording others; the summary adds `N not returned` or
  `N malformed`. Those agents keep their previous local state. Sync again
  before a run that depends on them.
- A `run` whose evidence uploads to the project failed keeps its exit code and
  JSON; stderr adds `N evidence upload(s) failed — see <log path>`. Report the
  project's copy of that evidence as incomplete. Since 0.1.31 a saved verdict
  whose evidence files did not upload is not sent without them: it stays owed,
  the run is not closed in the web app, and `rook runs sync` warns and tries
  again. `rook runs sync` exits 0 even while verdicts stay owed; read
  `agents[].owed_runs` in `rook status --json` to see whether any remain.
  A file whose name the web app cannot store is left out, named in a warning
  and kept on the machine.

## Grants and accounting

`--allow 'bash(npm test)'` grants exactly that call: a rule without `*` matches
only its own subject. Repeat the flag for more grants, or add `@<phase>` to
scope one to a phase, as in `'bash(git status)@explore'`. A headless refusal
names the rule that would cover the call; pass it only after the user approves
it. Do not pass `--yes`, which approves every tool call for the command, and do
not grant a wildcard on a program that can run others. Existing deny policy
still applies. Stored grants in `~/.testmuai/rook/settings.json` can authorize
calls even when no flag is present; omitting flags is not a read-only guarantee.

A link that the profile's `collect` hook returns is saved as evidence only
after rook checks where it leads (0.2.0). In an interactive run, a localhost or
private-network link asks first, and a yes keeps that address for the run.
Headless, or with `--yes`, it is skipped unless a rule names the host:
`--allow 'fetch_url(http://127.0.0.1:3000/*)'` or `download(...)`. The run ends
by listing the links it did not save, with the rule for each. The cloud
metadata address, redirects to localhost, https-to-http redirects and more than
five redirects are always skipped.

Record reported spend when available. `profile add` may print no total. A change
in `rook plan --json` balance reflects the whole account, possibly including
other activity. Keep it distinct from a command receipt, and retain both figures
when they differ without inventing a billing explanation. A free command can
still use the network, change state or invoke the target.

## On disk

Since 0.1.6, `.testmuai/rook/settings.json` keeps a project selection per
environment in `selections[environment]`. After a switch, rook
uses the new environment's selection, which may be empty even when another
environment has one. Run `rook doctor` to see the active environment and
`rook status --json` to read its `project_id`; if it is missing or wrong, run
`rook project use <id>`.

New project directories usually use
`.testmuai/rook/projects/<project-slug>--<project-id>/`; existing `<project-id>`
directories are reused. Find the directory by its project ID rather than
assuming either form. Under its `agents/<agent-id>/` directory:

| Path | Contents |
| --- | --- |
| `agent.yaml`, `features/`, `findings.yaml` | Agent specification, capabilities and findings |
| `profiles/`, `scenarios/` | Invocation profiles, generated profile READMEs and current scenarios (`rook.scenario.v1` since 0.1.30) |
| `scenarios/.migrate-backup/<UTC time>/` | Originals of the files `rook migrate` changed or deleted |
| `generate-record.json`, `coverage-gaps.yaml`, `mcp-tools.json` | What `generate` wrote (0.1.30+), open coverage gaps, and tool schemas kept by `rook mcp tools` |
| `runs/<run-id>/run.yaml` | Run manifest and pinned profile revision |
| `runs/<run-id>/` | Snapshots: `agent.yaml`, `features.yaml`, `profile.yaml` |
| `runs/<run-id>/report.yaml` | Report returned by `report --json` |
| `runs/<run-id>/scenarios/<scenario-id>/` | `snapshot.yaml`, `request.json`, `response.json`, artifacts and `verdict.yaml`; since 0.1.29, the judge's tool-call answers in `evidence/answers/` (kept on the machine) |

Home state at `~/.testmuai/rook/` includes credentials, grants, hook-script
approvals (0.2.0) and session transcripts. Each session's `transcript.jsonl`
records the input and output of every role call, including refused, failed and interrupted calls. Since 0.1.12
it also records tool calls, each message sent to the target and its reply,
jobs, per-agent sync results, run phases and scenario outcomes, so a killed run
keeps the turns it exchanged. Lines carry `v: 2`: object keys starting with `$`
gain one extra `$`, and strings of 4 KiB or more move to a `blobs/` folder
beside the transcript, replaced by `{"$blob": "sha256:<hex>", "bytes": n}`.
Check `v` on each line; a resumed session can mix v1 and v2 lines. Credential
masking is best effort and older transcripts are unmasked, so keep transcripts
outside commits and shared evidence.
