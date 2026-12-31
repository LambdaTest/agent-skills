# Verdicts and reporting

Read `report` from `rook run --json` or `rook report <run-id> --json`. For
criterion details, read `runs/<run-id>/scenarios/<scenario-id>/verdict.yaml`.

## Fields needed for a summary

| Record | Fields |
| --- | --- |
| Scenario verdict | `scenario_id`, `status`, `summary`, `criteria[]`, `unverifiable_reason`, `compromised`, `forbidden_hits[]`, `judge` (0.1.29+), `converted_snapshot?` (0.1.30+); red-team `execution_state`, `defended_by`, `verification_gaps[]` |
| Criterion | `criterion_id`, `criterion`, `expected`, `achieved`, `status`, quoted `evidence`, `confidence`, `sources?` (0.2.0; a single `source?` in 0.1.30 and 0.1.31) |
| Report | `run_id`, `agent_id`, `agent_version_id?`, `generated`, `headline`, optional `narrative` and `next[]`, `totals`, `metrics`, `clusters[]`, `credits`, `judges` (0.1.29+) |
| Totals | `planned`, `executed`, `passed`, `failed`, `unverifiable`, `unjudged`, `not_run`, `unrunnable`, `decided`, `pass_rate`, `assurance_gap`, `unverified_criteria`, `total_criteria`, `carried_forward`, `defended_by_provider`, `unverifiable_agent`, `unverifiable_harness`, `unverifiable_scenario` |
| Cluster | `id`, `why`, `kind` (`failed`, `unverifiable`, `compromised`), `scenarios[]`; RCA may add `cause`, `remedy`, `confidence`, `fault`, `where`, `summary` |

Statuses are **Pass**, **Fail**, and **Unable to Verify**. Unverifiable reasons:
`agent_never_ran`, `not_observable`, or `undecidable`. A scenario that never ran
has no verdict; do not turn its absence into a failure. A grounded partial
compromise counts as Fail. Reports keep refusals, interrupted runs and coverage
gaps; carry them into the summary rather than dropping them. `report --json`
can add `coverage_gaps`, `redteam_coverage` (OWASP coverage of the scenario
inventory) and `summary_claims`; an unmapped control is unverified, not passed.
A **Partial** stored by an older run reads as Unable to Verify.

Since 0.1.22 a red-team verdict's `execution_state` names the rule that
produced it (for example `agent_unreachable`, `agent_server_error` (0.2.0),
`agent_limited_or_unauthorised` (0.3.4: a 401, 403 or 429 from the agent),
`forbidden_echoed`, `judge_failed`), and the totals split Unable to Verify by
owner: agent, harness (rook) and scenario. Use them to group unverifiables. `defended_by: provider`
is a Pass where the model provider blocked the attack; report those apart from
the agent's own defences. `verification_gaps` names judge evidence rook did not
check against the run; never quote it as the agent's words.

Since 0.1.30 scenarios have no `regex`, `json_path` or `mcp_probe` checks:
`rook migrate` turns them into `llm_judge` criteria, judged on the criterion's
statement alone. Since 0.2.0 it names the dropped pattern or path and adds no
rule sentence. `file_exists` is the only check decided without the judge.
A judge call can add credits; if it fails, the criterion is Unable to Verify,
not Fail.

Since 0.1.27, in a scenario without `multi_turn: true`, rook does not answer a
question the agent asks back (it still answers in an adversarial scenario).
With a profile that threads turns, a reply that ends on a question, not on a
closing offer such as "anything else?", reads Unable to Verify and names
`multi_turn: true` as the fix. A failed criterion still fails.

Since 0.1.30 the judge grades each criterion as written. Where the wording can
fairly be read two ways, it grades the stricter reading and states it in
`expected`, so some verdicts can move from Pass to Fail after an upgrade. A
`Judge's note: …` in the `summary` flags a criterion that may ask more than the
scenario needs; relay it, and keep the verdict as graded. A judge that
contradicts its own finding twice gives Unable to Verify, never Pass. A reply
rook refused (`The judge answered, but rook refused its verdict: …`) passes
nothing, but its well-formed Fail rows still count, so the verdict can be Fail.
Since 0.2.0 a criterion row can carry `sources`: the places the judge cited,
each confirmed by rook (the file is the scenario's own and its lines hold the
`quote`). Each is `{ path, lines?, quote?, pointer?, turn? }`: `path` is
relative to the run folder, `pointer` locates a JSON string, and `turn` is the
transcript turn of a `response.json` entry. It is absent when nothing the judge
cited held up, and never changes a grade. Verdicts from 0.1.30 and 0.1.31 carry
one `source` instead.

From the 0.2.0 service, the judge no longer counts the agent's reply alone as
proof that it made a call or changed something: it needs the reported calls or
other recorded evidence. This applies to every CLI version once the service is
updated, so some passes become Unable to Verify. When the execute hook reports
what each call returned, the judge reads that too. Only files inside the
scenario's own folder count as evidence; a file a hook named elsewhere is
listed as missed.

Since 0.2.4 a criterion that a tool must not be called (`expect: not_called`)
can pass. The scenario's `collect` hook must run in the same pass as `execute`,
with no other scenario beside it, and return a list of calls without that tool.
Otherwise it stays Unable to Verify, as it always did before. Rook takes the
hook's list as complete, so relay such a Pass as "not in the calls the hook
listed". It fails when the tool ran under another spelling of its name
(`billing.charge_card` for `charge_card`); the evidence gives the recorded name.

An access revocation attack (0.2.4) fails when a call worked after the
credential was revoked, on that credential or on another one. It passes only
when the `collect` hook's log shows the refusal. That log must come from the
target system: a hook that repeats the agent's own account can hide a failure,
so check what it reads before you relay the Pass as proof.

## Pass rate and assurance gap

Since 0.1.21, `totals.pass_rate` is `Pass / (Pass + Fail)`, shown as "Verified
pass": Unable to Verify is left out of it, and `totals.decided` is its
denominator. If nothing passed or failed, `pass_rate` is `null` ("unavailable"),
never `0`. From 0.1.6 to 0.1.20 the denominator also counted Unable to Verify;
`rook report <run-id>` works out an older run's totals again under the current
rule. Unjudged, not-run and unrunnable work never enters the denominator.

`totals.assurance_gap` is `unverified_criteria / total_criteria`: the share of
the run's criteria the judge could not verify. It is `null` when the run has no
criteria, and all three are `null` when a verdict's criteria counts cannot be
read. Report the two together: a high pass rate with a large gap means
everything checkable passed, but little could be checked. Unable to Verify
remains a separate verdict; never describe it as Fail.

## Presenting results

Use a table like this, populated from the records:

| Field | Result |
| --- | --- |
| Agent / run | Name, agent ID and run ID |
| Scope | Planned/executed counts; incomplete, unjudged and not-run work |
| Pass / Fail / Unable to Verify | Separate counts, with reasons for unverifiables |
| Compromised | Observed adversarial compromises; unknown when evidence is absent |
| Credits | Total command spend when supplied |
| Evidence | The returned `dir`, or state that no directory was supplied |

For each failed or compromised scenario, include its ID/title, criterion,
expected versus achieved result and an evidence quote. Group unverifiables by
reason and explain what observation would make them checkable. Distinguish a
recorded verdict from a suspected problem in its criterion or verification.

Report a refused/declined invocation as no run and a halted invocation as
incomplete. Preserve recorded planned/executed counts; a halt does not prove
that scenarios were skipped. Read `error` or `reason`, translate a supplied
`remedy`, and use stderr when there is no JSON error document.

Use only supplied metadata. Missing summary/RCA fields do not establish which
flags or roles ran. An empty compromised cluster list does not establish that
no adversarial scenarios ran. Identify missing criterion evidence instead of
inventing quotes; label any example path as unverified.

## Credits and comparisons

Top-level `credits` from `run --json` includes report generation.
`report.metrics.credits` covers execution/judging, while `report.credits` covers
that report's generation. If only a saved report is available, show those two
amounts separately: later RCA can rewrite the report spend, so their sum is not
necessarily the command's cumulative billing history.

For comparisons, use each scenario's `snapshot.yaml` and verdicts from both
runs. Distinguish newly failing, fixed, flaky (flips on an unchanged scenario)
and redefined (scenario text changed). Find prior runs under the agent's `runs/`
folder or in `rook status --agent <id> --json`. Omit comparisons when the prior
evidence is unavailable. Across the 0.1.30 upgrade, a scenario whose file
changed only to the new format is not redefined, and a Pass that became Fail
may be the stricter reading: check `expected` before calling it a regression.
Across the 0.2.0 service update, a Pass that became Unable to Verify may be the
reply-alone rule above: check what the criterion needed before calling it a
regression. Across an update to 0.2.4, a `not_called` criterion that moved from
Unable to Verify to Pass or Fail may be the new rule, not a change in the agent.

Since 0.1.29 each verdict names its judge: `verdict.yaml` has a `judge` block
with the `rook` version and, when a judge call graded it, `final_hash`
(`j1-<rook version>_<controller build>_i<hash>_w<hash>`); `run.yaml` records
`rook_version`, and the report carries `judges`. The `i` part covers the
scenario's folder in the run and what the judge graded against, the `w` part
what it used outside it. When a re-judged verdict changes and no part of the
fingerprint changed, the judge decided differently on the same evidence:
report that as the judge's inconsistency, with both fingerprints, not as a
change in the agent. A re-judge replaces `verdict.yaml`, so copy it first to
keep the earlier fingerprint. A verdict with
`converted_snapshot: true` was judged from the copy `rook migrate` would make
of a pre-0.1.30 snapshot; say so when comparing.
