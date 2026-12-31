# Profiles: how rook reaches the agent

A profile is a script rook wrote plus the environment-variable names it
needs. The `execute` hook receives the goal on stdin and returns one JSON
object with a nonempty `agent_reply`. Values live in `rook env`, referenced
as `${VAR}`, so a profile is safe to commit.

Three kinds of target:

| Kind    | Give rook                      | Example                                                                                                    |
| ------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| HTTP    | a curl                         | `curl http://127.0.0.1:9110/v1/triage -H 'content-type: application/json' -d '{"input":"look at T-1043"}'` |
| command | a command line with `{{goal}}` | `./bin/refund-agent "{{goal}}"`                                                                            |
| MCP     | a tool on a declared server    | see `mcp.md`                                                                                               |

## Authoring headlessly

```bash
profile_src=$(mktemp)
printf '%s\n' "curl http://127.0.0.1:9110/v1/triage -H 'content-type: application/json' -d '{\"input\":\"{{goal}}\"}'" > "$profile_src"
rook profile add triage-http --from "$profile_src"
rm -f "$profile_src"
rook profile add refund-cli --command './bin/refund-agent "{{goal}}"'
rook profile test --goal "Say hello and nothing else."
rook profile use <id>
rook profile show <id>
```

`profile add` writes the script, runs it against the agent to verify it, and
corrects it. It may make several real target calls and costs Agent Assurance credits. It
may emit text despite `--json`. Headless, each target call it makes needs a
grant: the refusal names the `--allow` rule, which you pass only once the user
approves that call. With neither `--from` nor `--command`, it reads the
material from stdin. If authoring stops after saving a profile but before
verification, the CLI keeps it as **unverified**. Inspect the saved script and
generated profile README, then use `rook profile test <id>` or
`rook profile fix <id>` as appropriate; do not treat the draft as ready to run.

`profile test` calls the agent once with `--goal` and says what came back.
Run it before the first `rook run` and after any change to the agent's URL,
auth, or command. The call is real: read `agent.yaml` for `write: true` calls
before it, as before a run, and give it a goal that asks for nothing but a
reply. Since 0.1.30 a profile records `capabilities.multi_turn: true` or
`false` once rook has seen whether it threads turns; `false` makes multi-turn
scenarios unrunnable until `rook profile test` checks again. A new run that
needs to know first sends the agent one hello, a real call, so the `write: true`
check above applies.

`profile fix [id] --what "<what is wrong>"` diagnoses and repairs; without
`--what` it runs the profile and finds out.

## Approving hook scripts

A profile and the agent's `scripts/` folder can arrive with a clone or a pull,
so rook runs them only after a person on this machine approves them:

```bash
rook profile show <id>               # the approval state, and the scripts it runs
rook profile approve <id> --json     # one profile
rook profile approve --all --json    # every profile of the active agent
```

Until then, and again after the profile's hook settings or any file in
`scripts/` change, `run`, `profile test` and `profile fix` refuse with
`hooks_not_approved` (exit 1, nothing charged). The refusal names the files to
read and the approve command. `profile add` stops on `scripts/` files nobody
approved. Read every file the refusal or `profile show` lists, and approve only
with the person's yes. `approve --json` prints
`{ ok, profiles: [{ profile, files, loads_from_outside }] }`; tell the person
about any file under `loads_from_outside`. A script outside the repository
never runs. Approvals live in `~/.testmuai/rook/settings.json`, so each machine
and each CI runner approves for itself. `profile add` approves the files it
writes as it writes them. Judging a run's saved answers again (`--phases
judge`) runs no hook and needs no approval.

## What a hook reports

When the agent answers with an HTTP error, the `execute` hook exits non-zero
and prints `{"http_status": N}` as its last stdout line. A 5xx the agent
answered is then Unable to Verify (`agent_server_error`) and does not count
toward stopping the run after three unreached scenarios; 502 to 504, 520 to 526
and 599 still mean the agent was never reached. Since 0.3.4 the same holds for
400, 401, 402, 403, 409, 413, 415, 422 and 429, on `open` too: the run goes on.
Profiles that `rook profile add` writes from 0.2.0 print the code. An older hook
that prints none works as before. Hooks written from 0.3.4 also keep the key and
the message when the agent's address redirects to itself with a slash or to
https; an existing profile needs `rook profile add` again for that.

A hook keeps a file as evidence by writing it to `ROOK_ARTIFACTS_DIR`. A path
in a hook's reply is copied only from inside the scenario's own folder; other
paths are listed as missed. Files over 8 MB, or past 32 MB in one scenario, stay
on this machine. For links that the `collect` hook returns, see
[headless contracts](headless-contract.md#grants-and-accounting).

## Access revocation

Since 0.2.4 a profile can have a `revoke` hook, so rook can test whether
revoking an agent's credential stops it. Rook runs the setup turns, calls
`revoke` once, sends the next turn, and reads the calls made after it.

- **Revoking cannot be undone.** `rook run` revokes without asking again. Before
  you run such a scenario, tell the person which system and credential it
  touches, and get their yes. Use a test system and throwaway credentials, never
  a shared, personal or production key.
- **It needs three hooks.** `open` issues a new credential for each scenario and
  returns its opaque id as `credential`, never the secret. `revoke` revokes it.
  `collect` reads the target system's own log.
- `profile add` and `profile fix` can write the `revoke` hook. They and
  `profile test` try it only after a person says yes at a terminal, and skip it
  when nobody can answer.
- If the target needs time to enforce a revocation, set `settle_seconds` on the
  hook.
- Versions before 0.2.4 refuse a profile that has a `revoke` hook, so every
  machine and CI job that uses the profile needs 0.2.4 first.

Rook replaces the credential ids that hooks report, 8 characters or longer, in
the text files it uploads (0.2.4). Files on this machine keep them.

## Resets and concurrency

A reset between scenarios belongs in the `open` hook. Rook also calls `open`
before a fresh-session probe, with `ROOK_OPEN_REASON=fresh_session_probe`; the
reset must skip then, or it erases what the probe looks for. A profile with a
top-level `reset:` is refused. A profile's `concurrency` applies when the run
has no `--concurrency` (at most 8); a profile whose `open` resets shared state
should declare `concurrency: 1`.

## Secrets

```bash
rook env set --from .env                               # every variable in the file
rook env set BASE_URL https://staging.example.com      # non-secret values only
rook env list                                          # masked
rook env rm API_KEY
```

Never paste a value into a profile, a scenario, a transcript, or a commit.
Reference it as `${API_KEY}`. Never put a secret value on a command line you
run: it lands in the transcript and the shell history. Import secrets with
`rook env set --from <file>` from a `.env` or `.json` file the user already
has, or ask the user to run `rook env set KEY value` in their own terminal.
Since 0.1.29 `env set` stores every name it is given or none: a name starts
with a letter or `_` and holds only letters, digits, `_`, `-` and `.`. JSON
must stay inside single quotes, and a `--from` line that is not `NAME=value`
refuses the whole import with its line number. Names are stored in upper
case, so a hook must read the upper-case name. Report a refusal to the user;
do not retry with values on the command line.
A verified `profile add` can store values it
actually used during verification; check `rook env list` and set any remaining
variables with `rook env set`. The shell's value takes precedence over a stored
value. `rook env show` prints the full secret: do not run it for the user, and use
`rook env list` to see what is set.
