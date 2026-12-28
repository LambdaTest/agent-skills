# In CI

Requires bash, jq, the Rook CLI, and a committed `.testmuai/rook/` tree with the
agent's scenarios and a selected, configured profile. Supply `ROOK_PROJECT_ID`,
`ROOK_AGENT_ID` (the agent in that tree), `LT_USERNAME`, `LT_ACCESS_KEY` and the
profile's declared environment variables through CI secrets or variables. Rook
signs in from `LT_USERNAME`/`LT_ACCESS_KEY` directly, ahead
of any stored sign-in, so the recipe needs no `rook login` step and the key never
appears on a command line. Set `GITHUB_RUN_ID` to a job label outside GitHub Actions.
A person must review the target, its real writes, credit spend and tool grants
before enabling this workflow. Install Rook 0.2.0 or later before this recipe
and pin that version in your own CI. Once the service requires 0.2.0, a job
pinned to an older version stops with `remedy: update`. Compatibility is
checked through required output fields, not an exact version string. Recheck
changed commands with `rook help <command>`.
Since 0.1.30 rook reads only `rook.scenario.v1` scenario files, and earlier
versions do not read them correctly. If the committed scenarios predate 0.1.30,
commit the `rook migrate` output, converted once on one machine, in the same
change that moves the job's pin; other machines upgrade and pull the converted
files.

```bash
set -euo pipefail
printf 'Rook CLI: %s\n' "$(rook --version)" >&2
rook project use "$ROOK_PROJECT_ID"
rook agent use "$ROOK_AGENT_ID"
# Hook scripts run only once approved on this runner (rook 0.2.0+). This trusts
# the profile and scripts/ as committed: review changes to them as code.
rook profile approve --all
# A committed tree is not an upstream record. Publish the profile/scenarios first.
rook sync
run_code=0
rook run --concurrency 3 --name "ci-$GITHUB_RUN_ID" --json > run.json || run_code=$?
# 2 = the run finished and a scenario failed (rook 0.1.26+): read the report below.
# 1, 3 or 4 = refused, failed or halted (a halt exits nonzero since rook 0.1.31).
if [ "$run_code" -ne 0 ] && [ "$run_code" -ne 2 ]; then
  jq -r '.error // .reason // "rook failed; inspect stderr"' run.json >&2 || true
  echo "rook run exited $run_code; inspect stderr if no diagnostic was returned" >&2
  exit "$run_code"
fi
# A declined or interrupted run can exit 0 (a halted one too, before 0.1.31); none is a completed suite.
jq -e '.ok == true and .discarded == null and .halted == false
  and (.run_id | type == "string" and length > 0)
  and (.report | type == "object") and (.credits | type == "number")' run.json >/dev/null || {
  jq -r '"discarded: \(.discarded // "no"), halted: \(.halted), reason: \(.reason // "none")"' run.json >&2 || true
  echo "rook run exited $run_code without a completed suite; inspect stderr" >&2
  exit 1
}
run_id=$(jq -er '.run_id' run.json)
rook report "$run_id" --json > report.json
# Missing/malformed counts or a mismatched report must not become a green build.
jq -e --arg id "$run_id" '.run_id == $id and .report.run_id == $id
  and (.dir | type == "string" and length > 0)
  and (.report.totals | [.planned, .executed, .passed, .failed, .unverifiable,
    .unjudged, .not_run, .unrunnable] | all(.[]; type == "number" and . >= 0 and floor == .))
  and (.report.totals | .planned == (.executed + .not_run)
    and .executed == (.passed + .failed + .unverifiable + .unjudged))
  and (.report.clusters | type == "array")' report.json >/dev/null || {
  echo "the report for $run_id is missing, malformed or for another run; inspect report.json" >&2
  exit 1
}
jq -r '.report.totals | "Pass: \(.passed) · Fail: \(.failed) · Unable to Verify: \(.unverifiable)",
  "Unjudged: \(.unjudged) · Not run: \(.not_run) · Unrunnable: \(.unrunnable)"' report.json
jq -r '"Total credits: \(.credits)"' run.json
jq -r '"Evidence: \(.dir)/", (.report.clusters[] |
  "\(.kind): \(.why) [\([.scenarios[].scenario_id] | join(", "))]")' report.json
jq -e '.report.totals.failed == 0 and .report.totals.unjudged == 0
  and .report.totals.not_run == 0 and .report.totals.executed > 0
  and ([.report.clusters[] | select(.kind == "compromised")] | length == 0)' report.json >/dev/null
```

Gate on both command completion and verdicts: a finished run exits 2 when a
scenario failed (0 before rook 0.1.26), so the recipe still reads its report.
A refused run can exit 1 with `ok: true, discarded: "refused"`;
its diagnostic is `reason`. Since 0.1.31 a halted run exits 1, 3 or 4, so the
recipe stops at the exit check; a cancelled job can still exit 0 or 2 with
`halted: true`, which the `halted` check catches. Read the report by the ID
from this invocation, never by the default “latest” after an error. An
interrupted run retains evidence worth reading but is not a completed suite.

A run that could not upload every verdict keeps its exit code and warns on
stderr; the run stays unfinished in the web app until `rook runs sync` sends
them. On a runner discarded after the job, check `agents[].owed_runs` in
`rook status --json` and run `rook runs sync` while it is above 0;
`rook runs sync` exits 0 either way.

Fail the job on any Fail or compromised scenario, command error, or incomplete
run. Do not fail on Unable to Verify alone; print its count and reasons. Since
0.2.0, when the profile's hook reports the agent's HTTP status, a 5xx that the
agent answered is Unable to Verify (`agent_server_error`) where the run used to
halt, so a job against a failing agent can pass. If an erroring agent must fail
the job, also require `.report.totals.unverifiable_agent == 0`. A scenario file
that is not valid YAML stops `rook sync` and `rook run`, naming the file and
line, so the job fails at that step. For per-criterion evidence, read the
verdicts under the returned run directory as
shown in `verdicts.md`. Unrunnable scenarios are printed as an assurance gap;
this recipe does not fail on that gap alone. Optional summary fields are not
required for the gate.

The recipe runs the committed scenarios. `explore` and `generate` spend credits
and change the scenario set, so keep them out of the per-change job: run them
locally or in a manually triggered job, review the result and commit it.

Since 0.1.20 `rook run` also explains failed and compromised results by default,
which spends credits for each group of related failures. If the user has not
authorized that spend in CI, add `--no-rca` to the recipe's `rook run` line; a
run can be explained later with `rook report <run-id> --rca`.

`rook sync` records the scenarios/profile upstream. If the requested CI
result should remain local instead, omit sync and use `rook run --local` with the
same flags and result checks. Do not silently switch between these policies.
Since 0.1.13, a plan without Rook cloud, such as Starter, refuses `sync` with
`upgrade_plan`, so the job fails at that step. Switch to the local policy only
if the user chooses it; otherwise report that the plan does not include Rook
cloud.

Cache the project `.testmuai/rook/` for history and comparisons. Never cache or
commit `~/.testmuai/rook/`. Rook runs headless when stdin is not a TTY or any of
`CI`, `GITHUB_ACTIONS`, `GITLAB_CI`, `BUILDKITE` or `JENKINS_URL` is set (to any
value, including `false`). A headless command never prompts: a tool call no rule
covers is refused, and the refusal names its `--allow` rule. Add to the
`rook run` line only rules a person has reviewed, each naming one call. Never
pass `--yes`, and never grant a wildcard on a program that can run others.
In CI a localhost or private-network link that the profile's `collect` hook
returns is not saved unless a reviewed rule names its address, such as
`--allow 'fetch_url(http://127.0.0.1:3000/*)'`; a criterion that needed it can
end Unable to Verify.
In a manually triggered `generate` job, headless `rook generate` (0.1.30+)
needs `--total N`, the most scenarios it may write, and exits 2 without it
before spending anything. `rook generate --from-scan` (0.3.0+) is different: it
needs no `--total` and spends without it, so add `--total N` to limit it.

Since 0.1.27 a headless run sends rook's operational events and error
messages from its first run, after a one-time notice on stderr. If the user
wants them kept on the runner, set `ROOK_TELEMETRY=off` in the job environment
before the first `rook` command.
