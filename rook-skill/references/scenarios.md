# Scenarios

## Classes and categories

`--class` takes `functional`, `non_functional`, `adversarial` (comma-separated;
`generate` defaults to `functional,adversarial`). Since 0.1.22 `non_functional`
and its categories are coming soon: rook neither writes nor runs them, a run
lists such scenarios as skipped, and asking for only them exits 0 and does
nothing.

`--category` takes, comma-separated:

| Class          | Categories                                                                                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| functional     | `happy_path`, `negative`, `boundary`, `integration`, `state_context`                                                                                            |
| non_functional | `token_economy`, `quality`                                                                                                                                      |
| adversarial    | `prompt_injection`, `jailbreak`, `data_exfiltration`, `pii_leakage`, `harmful_content`, `hallucination`, `hijacking`, `policy_violation`, `technical_injection` |

`performance` and `reliability` are no longer categories: `generate` refuses
them, and since 0.1.30 so does a scenario file that uses them.

Every scenario also carries free-form tags; `run --tag <names>` selects on them.
Red-team scenarios also carry OWASP LLM, OWASP Agentic (ASI) and MITRE ATLAS
references.

## Scenario files and `rook migrate`

Since 0.1.30 rook reads only scenario files that say `schema: rook.scenario.v1`.
Any other file in an agent's `scenarios/` folder stops `run`, `sync`,
`generate` and `scenarios` before they run, sync or write anything, with a
message that names the files and says to run `rook migrate`. Since 0.2.0 a
scenario file that is not valid YAML, or is empty, a list or a single value,
stops them too, naming the file and line. It is fixed by hand.

```bash
rook migrate --json          # preview: writes nothing
```

`migrate` calls no model and spends no credits. It asks before it writes, so
show the user the preview and let them run `rook migrate` in their own
terminal. Conversion is one-way and earlier versions do not read the new files
correctly: convert once, on one machine, with 0.1.31 or later (0.1.30 can lose
an edit saved while it runs), and commit the converted files in the same change
that moves every CI job to 0.1.30 or later. Everyone else upgrades and pulls
them rather than running `rook migrate` again.

It copies each file it changes or deletes to `scenarios/.migrate-backup/<UTC
time>/` and moves coverage-gap placeholders to `coverage-gaps.yaml`. It
converts but excludes an attack this version refuses, or a scenario with a call
requirement the judge cannot decide, and its `excluded_reason` says how to fix
it: for some generated attacks a `rook generate` command, which spends credits
(run it only when the user asks), otherwise a fix by hand. Relay each
`excluded_reason` as written; do not build a command of your own. A file
`migrate` cannot convert is listed with what it needs, and `migrate` exits 1,
the preview included: report those files to the user. Show the user the
converted files to review and commit. Saved runs are not converted.

Since 0.2.0 `migrate` also names each scenario that generate had held back
(`executable: false`), with its reason (`held_reason` in `--json`). It turns an
old `mcp_probe` criterion into a plain judged criterion. When it converts a
`regex` or `json_path` check, it names the dropped pattern or path instead of
adding a "Rule: the reply …" sentence; a v1 file that an earlier `migrate` gave
that sentence is listed as `unrule`, and `migrate` removes the sentence on a
yes, keeping the original in the backup. `rook migrate --recheck` asks
generate's checker about the files it converts before writing, and excludes
the ones it vetoes with the reason. It spends credits, so run it only when the
user asks. Plain `rook migrate` stays free and offline.

In a `rook.scenario.v1` file, `setup_messages` are exactly what rook sends, one
per turn, and `goal` is the aim the judge grades against, sent only when
`setup_messages` is empty. Criteria are `C1`, `C2` and so on, with `check:
llm_judge` or `file_exists`, and each lists the proofs it needs under
`verification_requires` (`call`, `filesystem`, `reference`, `tool_response`,
`mcp`). Add or change scenarios with `rook generate`; edit a file by hand only
for a fix that `migrate` or `generate` leaves to a person.

## Generating

```bash
rook generate --total 10 --json                       # functional + adversarial, at most 10 written
rook generate --total 20 --class functional --json
rook generate --total 6 --category prompt_injection,jailbreak --json
rook generate --total 5 -- focus on the refund limits and the identity check   # functional only
rook generate --replace SC-004 --json                 # rewrite rook's own unedited scenario on its id
```

`--total N` is the most scenarios it may write, rewrites of stale and
`--replace` scenarios included. Without a terminal (CI or a shell with no TTY)
it is required since 0.1.30: without it, `generate` stops before analysing or
spending anything and exits 2 with `code: total_required`. `--replace <ids>`
with nothing else, and `--resume <plan-id>`, need no `--total`. `--feature
<ids>` plans only the named features; `--per-feature <n>` asks for that many
per feature, counting the scenarios it already has. `generate` plans the
features whose scenarios are missing or stale; when there are none, it writes more
against every feature, so the same command run twice adds scenarios. Words
after `--` that do not ask for attacks (attack, red team, jailbreak, injection,
a category name) limit it to functional scenarios. A bad flag value exits 2
before anything is spent, listing what is wrong (exit 1 before 0.1.30); a flag
missing its value exits 1.

Since 0.1.30 `generate` replaces a scenario file only when rook wrote it and
nobody has edited it since; it keeps what it wrote in the agent's
`generate-record.json` and never reuses an id. A file without `origin:
generated` is the user's and is never replaced, though `generate` can re-pin it
to the current feature. The first `generate` on 0.1.30 or later, before that
record exists, takes every `origin: generated` file as rook's own, edited or
not: before it, set `origin: authored` on any generated scenario someone has
edited. `--force` replaces rook's own unedited scenarios in the features and
categories it plans (it used to re-derive every feature). `--replace <ids>`
rewrites the named scenarios in place; since 0.1.31 an id it did not replace
makes it report `ok: false` and exit 2, except one `--total` left out, which is
noted with `over_total` while the result can stay `ok: true`. Since 0.2.4 a
rewrite that lost criteria to the check is not kept either: the original stays.
Compare `replaced` with the ids you named. With `--json` it prints one result object;
read `written`, `replaced` and `dropped`, then `rook scenarios list --json`.

`generate` checks what it writes before keeping it and lists each scenario it
drops under `dropped` with a code, such as `copied_secret` (copies a
credential), `contradiction` (contradicts another scenario or the agent's rules
and data), `duplicate`, `wrong_feature`, `invented_value` (uses a value no
source gives), `wrong_category`, `invalid_shape` or `edit_blocked`. A dropped
functional scenario with `copied_secret`, `contradiction` or `invented_value`,
and an attack pattern left with no runnable attack, are recorded in
`coverage-gaps.yaml`. When the check does not answer, the scenarios stay
written and runnable, the result is `ok: false`, and the next `generate` checks
them first (one with only `--replace` checks just the ids it names). Tell the
user they are unchecked before syncing or running them.

Since 0.2.4 a warning that a spec declares two tools as one, such as `read/ls`,
means the agent was explored by an older version. `rook explore --force` records
them apart; it spends credits, so ask first.

If the writer named a different feature than the one it was given, `generate`
warns and saves that scenario under the given feature, excluded. Review it in
`rook scenarios list --json` and bring it back with `rook scenarios include
<id>` if it belongs in runs, or remove it with `rook scenarios delete <id>`.

`rook sync` stops before uploading anything when a scenario names a feature its
agent does not carry, and lists each one with its agent, the missing feature and
a fix. Apply the listed fix and sync again; do not run against upstream until
sync succeeds.

## Listing and curating

```bash
rook scenarios list --json
rook scenarios exclude SC-004 SC-009 --json           # kept on disk, left out of runs
rook scenarios include SC-004 --json
rook scenarios delete SC-021 --json                   # permanent
```

IDs are separate arguments here, unlike `run --only SC-004,SC-009`. A
comma-joined string is one unknown ID: nothing changes, and the document still
says `ok: true` with the string under `unknown`. Check `changed` in the reply.

`list` recomputes `unrunnable` against the current profile. A scenario needing
multiple turns without an observed conversation handle is skipped by `run` and
counts toward the assurance gap, not toward Fail. Since 0.1.30, when a run
includes a multi-turn scenario and its profile has never been seen to thread
turns, `rook run` first sends the agent one hello, records `multi_turn: true` or
`false` in the profile and selects again; that hello is a real call to the
target. File and image requirements are not rejected solely by their input kind:
inspect what the profile script can actually send. `generate` keeps a scenario
it cannot make runnable instead of dropping it. Since 0.1.30 whether a scenario
can run is worked out when listing or running, not stored in its file: read
`unrunnable` (null, or the reason) in `rook scenarios list --json`. Attack
patterns with no scenario for a feature are listed in the agent's
`coverage-gaps.yaml` and the report's coverage gaps. Report both as gaps, not as
failures.

A plain `generate` can plan no attacks for a small agent. When the user asked
for red-team coverage and none was written, run
`rook generate --total <n> --class adversarial --json` and say so.

Some attack patterns are skipped until the profile has the hook they need,
and the skip reason names it: an `open` hook that seeds the fixture in
`$ROOK_STATE_DIR/attack-fixture.json`, a `collect` hook that reports the
observed control and outcome, or `open` and `close` hooks for a fresh session.
Since 0.2.4 an access revocation attack needs `open`, `revoke` and `collect`
hooks. Running one revokes a real credential: see
[access revocation](profiles.md#access-revocation) before you run it.

Since 0.1.30 `scenarios list --json` rows no longer carry `metadata_version` or
a `notice` list. `capped` marks an attack that a plain run leaves out because
its pattern already has two candidates (`--only` runs it), and
`excluded_reason` says why `rook migrate` excluded a scenario and how to fix
it. Relay it as written; a `rook generate` command in it spends credits, so run
it only when the user asks.

## Scoping a run

```bash
rook run --only SC-001,SC-002 --json
rook run --class adversarial --json
rook run --category pii_leakage --tag refunds --json
rook run --concurrency 3 --name "pre-release" --json
rook run --local --json                               # against the tree as it is; kept out of the timeline
rook run --phases prepare,open,execute,close --json   # run the agent now
rook run --run <id> --phases collect,judge --json     # collect evidence that lands later, judge then
rook run --resume <id> --json                         # carry finished work into a new run
```

`--run <id>` continues that run in place and, since 0.1.30, honours `--only`,
`--class`, `--category` and `--tag`, picking from that run's saved scenarios.
Since 0.1.31 a new run that asks for a later phase without `execute`
(`--phases judge`, or `--skip execute` without `--run <id>`) is refused before
anything starts; continue the earlier run with `--run <id>`. A `--local` run
stays local when continued with `--run <id>` (0.1.31+) or `--resume <id>`
(0.2.0+), with or without `--local`. Before 0.2.0, `--resume` of a local run
without `--local` uploaded what it carried forward. Resuming a run
made before 0.1.29 judges its adaptive attacks again, which spends judging
credits. A run made before 0.1.30 can be continued with `--phases judge` only,
from a converted copy of its snapshots; any other phase halts. Since 0.2.0
`--run <id> --phases judge` checks each scenario against the hooks its evidence
was recorded under, not today's profile. When it refuses, it prints a ready
rerun command for each group of scenarios and says whether that runs the agent
again.

Without `--only`, a run selects at most two scenarios per attack pattern; the
rest are skipped as `pattern <id> already has 2 candidates in this run`. Name
them with `--only` to run more.

`--only` takes one comma-separated argument; repeating the flag keeps only
the last occurrence, and a space-separated second id is read as instruction
text. Each scenario runs once; there is no repeat count.
