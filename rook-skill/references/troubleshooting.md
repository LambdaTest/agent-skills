# Troubleshooting

Start with the environment, it is free and safe:

```bash
rook doctor
rook auth status
rook plan --json
rook status --json
```

`doctor` prints version, node, OS, workspace, environment, controller and api
reachability, identity, auth state, project, mode (`cli`, `tui` or `headless`),
tty and the terminal (shell, privilege, color level, size); a field it cannot
detect reads `unknown`. Since 0.1.12, `rook doctor --json` prints the same
report as one JSON object; see [headless contracts](headless-contract.md).

## Failure documents

Parse stdout only when it contains JSON. A refused run can exit 1 with
`ok: true, discarded: "refused"`: use `reason`, not a missing `error` field.
Gate refusals on `report`, `status` and `ask`, and parser errors, may have no
JSON document; use the stderr diagnostic. Do not infer successful execution
from `ok: true` or from an old report on disk.

| `error` says                | Do                                                                                                                                 |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `remedy: login`             | you are not signed in — `rook login`; in CI, export `LT_USERNAME` and `LT_ACCESS_KEY`                                              |
| `remedy: repair_auth`       | a stored sign-in could not be refreshed or saved — not a sign-out; run `rook login` again and check `~/.testmuai/rook` permissions |
| `remedy: new_session`       | that session has been used up — run the command again                                                                              |
| `remedy: retry`             | could not reach the service — it may be down, or the network; wait and try again, or `rook doctor`                                 |
| `remedy: wait`              | rate-limited — wait the stated time, then retry                                                                                    |
| `remedy: server_error`      | the service answered with an error — retry later; include the status in a bug report                                               |
| `remedy: request_access`    | you do not have access to this project — ask the org admin for access                                                              |
| `remedy: create_project`    | this org has no projects yet — `rook project create <name>`                                                                        |
| `remedy: pick_project`      | no project selected — `rook project use <id>`                                                                                      |
| `remedy: agent_missing`     | the active agent is gone — `rook agent use <id>`                                                                                   |
| `remedy: explore_agents`    | no agents registered — `rook explore`                                                                                              |
| `remedy: pick_agent`        | no agent selected — `rook agent use <id>`                                                                                          |
| `remedy: topup`             | you are out of credits — check `rook plan` and add credits                                                                         |
| `remedy: plan_required`     | the org has no active Agent Assurance plan (none, an ended free trial or an expired subscription), whatever its credit balance — nothing ran or was charged; tell the user the plan does not include Rook, and for plan options point to [TestMu AI pricing](https://www.testmuai.com/pricing/), not to the trial or billing link the refusal names |
| `remedy: upgrade_plan`      | the plan has no Rook cloud (such as Starter) — sync, cloud project status and recording runs on Rook cloud are refused; keep work local with `rook run --local`, or tell the user the plan does not include Rook cloud |
| `remedy: reconcile`         | this agent has diverged from upstream — `rook sync`                                                                                |
| `remedy: update`            | this version is older than the service accepts — take the version step in SKILL.md: the user updates Rook themselves, then check `rook --version` is 0.2.0 or newer |
| `hooks_not_approved`, `its hook scripts are not approved on this machine` or `changed since you approved them` | rook runs a profile's hook scripts only once they are approved on this machine (0.2.0) — read the files it names, tell the user what they do, then `rook profile approve <id>` with their yes; see [profiles](profiles.md) |
| `remedy: report`            | a client bug — file an issue with `rook export logs` attached                                                                      |
| no active agent             | `rook agent use <id>` after `rook explore`                                                                                         |
| no project selected         | `rook project use <id>` or `rook project create <name>`                                                                            |
| could not reach the service | check the network; `doctor` shows both endpoints                                                                                   |

A plan refusal names a billing, upgrade or trial page as the next step. Do not
pass that link on; say what the plan does not include and, for plan options,
point to [TestMu AI pricing](https://www.testmuai.com/pricing/). Do not retry
the refused command until the plan changes.

## Old scenario files, `--total` and halted runs

Since 0.1.30 a message that names scenario files and says to run
`rook migrate` (`rook scenarios` exits 2 on them) means the project's
scenarios predate `rook.scenario.v1`; follow [scenarios](scenarios.md).
`headless generate needs --total N, or --replace with nothing else` (exit 2,
`code: total_required`) means add `--total N`, the most scenarios to write.
`<file> is not valid YAML (line N: …). Fix it by hand, then run this again.`
(0.2.0; `rook scenarios` exits 2) names a scenario file rook cannot read.
Earlier versions skipped such a file. Show the file and line to the user; the
fix is by hand.
Since 0.1.31 a halted run exits 1, 3 or 4 and stderr names why: `3` is a lost
sign-in and `4` is credits; `1` covers an agent that never answered, a runner
failure, rook's service being unreachable or older than the CLI, and a run that
could not finish, such as a run made before 0.1.30 continued with a phase other
than `judge`. Report a service problem as no completed run, not as an agent
failure.

## Discovery succeeds but registers no agents

An exit-zero `explore` with `0 analysed` does not establish that the target is
ready for generation. Check `rook status --json` and the saved agent tree.
Inspect whether the source was indexed and whether it contains the agent or
only a deterministic simulator. When the source supports it and the user's
scope/budget permits, retry once on the relevant file or directory with a
truthful description of the target; `--force` re-derives cached analysis.
Do not claim a simulator has an LLM backend, manufacture a declaration to hide
the discovery gap, or keep repeating paid discovery without new evidence.

## Unable to Verify everywhere

`unverifiable_reason: agent_never_ran` on every scenario means the profile
does not reach the agent. `rook profile test --goal "hello"` shows the raw
exchange; `rook profile fix` repairs it. `not_observable` means the criteria
are about something rook cannot see (a tool call the agent made off-record,
an image); that is a gap to report, not a failure to fix. Since 0.2.0
`agent_server_error` means the agent answered with a 5xx: the agent is failing,
not the profile. Since 0.3.4 `agent_limited_or_unauthorised` means it answered
401, 403 or 429: check the agent's key or its rate limit. When every answer was
an error, the run exits 1 with `reason: "agent_only_errors"`.

## Links not saved

`N links were not saved:` at the end of a run lists links from the `collect`
hook that rook did not open (0.2.0). For a localhost or private-network
address it adds the rule that would save them on the next run, such as
`--allow 'fetch_url(http://127.0.0.1:3000/*)'`. Pass it only once the user
approves it.

Inspect the saved raw response and hook records before concluding that the
target omitted evidence. In 0.1.1, an explicitly empty execute `calls` array
could be omitted from the hook record. It is not established whether later
releases still do this. If the saved raw response contains `calls: []` but the
hook record has no `calls`, report that gap and retain the recorded verdict;
do not invent calls or change scenario criteria just to obtain a pass.

The JSON-string decoding limitation observed in 0.1.1 is fixed in 0.1.6:
deterministic `json_path` checks can traverse valid JSON saved as a string in
`raw_response`. Invalid JSON, a raw string over the 8 MiB decode limit, or a
path that does not resolve yields Unable to Verify; the criterion's `achieved`
field explains why. Report that explanation and retain the recorded verdict;
do not invent evidence to fill the path.

## A verdict you disagree with

Quote the criterion and the evidence it cited, and open an issue with the
repo's "verdict dispute" template. Those are the most useful reports rook
gets.

## Bug reports

```bash
rook export logs --out ./rook-logs
rook export logs --out ./rook-logs.zip --all-sessions
```

Include `rook --version`, the OS, and the scenario and run ids. Never paste a
transcript, a credential, or the contents of `~/.testmuai/rook/`. The bundle
carries session transcripts and their `blobs/` folders. Since 0.1.12 Rook masks
the credentials it holds or recognises before writing a transcript line, best
effort; transcripts from older versions are not masked. Let the user review the
bundle before it is shared.
