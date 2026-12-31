# Free trial without an account

A person with no TestMu AI account can try Rook for one hour, with no sign-up
and no payment. The trial runs one judged scenario of a ready sample agent. The
work stays on this machine, and the person keeps it by claiming the trial.

## When to offer it

- Offer it only when `rook whoami` exits 1 with `not signed in`, and
  `LT_USERNAME` and `LT_ACCESS_KEY` are unset.
- Ask the person whether they have a TestMu AI account. If they do, they run
  `rook login` themselves, and you don't start a trial.
- Otherwise ask before starting, in one message, and wait for a yes. Say:
  - The trial lasts one hour and creates a throwaway account.
  - It sends a hashed id of this computer, never the raw values.
  - Its credits judge one scenario of the sample agent.
  - The work stays on this machine. They keep it with a claim link you show
    them once.
  - The sample's hook script only calls the sample on `127.0.0.1`, and you'll
    approve it.
- Start one trial at a time. Never start another for more time or credits.

## 1. Start the trial

`rook --help --free-onboarding` prints the steps as one JSON document. It does
this only without a terminal, which is how your shell runs it. Its `host` field
is the trial service for this CLI's environment. All three calls are `POST`
with a JSON body and no credential, and an answer may be wrapped in `data`.

| Step | Call | Body | Answer |
| --- | --- | --- | --- |
| 1 | `/api/agentic/trial/challenge` | `{}` | `challenge`, `algorithm` (`sha256`), `difficulty` (bits), `expires_in`, `expires_at` |
| 2 | none | none | the smallest decimal `nonce` where `sha256("<challenge>:<nonce>")` starts with `difficulty` zero bits |
| 3 | `/api/agentic/trial` | `device_id`, `client_name`, `challenge`, `nonce` (a string) | `access_token`, `expires_at`, `claim_url`, `claim_code`, `claim_expires_at`, `mcp_url` |

The script below does all three. Save it as `start-trial.mjs` outside any
project folder, then run `node start-trial.mjs` in that folder. It writes
`rook-trial/token` and `rook-trial/trial.json` with mode 0600, and prints only
when the trial ends.

```js
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { hostname, userInfo, platform } from "node:os";

const recipe = JSON.parse(execFileSync("rook", ["--help", "--free-onboarding"], {
  encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], shell: platform() === "win32",
}));
const post = async (path, body) => {
  const res = await fetch(recipe.host + path, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch {}
  if (!res.ok) {
    console.error(`${path}: HTTP ${res.status} ${json.title ?? ""} ${json.message ?? text.slice(0, 200)}`);
    process.exit(1);
  }
  return json.data ?? json;
};
const zeroBits = (buf) => {
  let bits = 0;
  for (const byte of buf) {
    if (byte === 0) { bits += 8; continue; }
    return bits + Math.clz32(byte) - 24;
  }
  return bits;
};

const ch = await post("/api/agentic/trial/challenge", {});
let nonce = 0;
while (zeroBits(createHash("sha256").update(`${ch.challenge}:${nonce}`).digest()) < Number(ch.difficulty)) nonce++;
const device_id = createHash("sha256").update(`${platform()}:${hostname()}:${userInfo().username}`).digest("hex");
const trial = await post("/api/agentic/trial", {
  device_id, client_name: "ai-agent", challenge: ch.challenge, nonce: String(nonce),
});
mkdirSync("rook-trial", { recursive: true, mode: 0o700 });
writeFileSync("rook-trial/token", trial.access_token, { mode: 0o600 });
const { access_token, ...rest } = trial;
writeFileSync("rook-trial/trial.json", JSON.stringify(rest, null, 2), { mode: 0o600 });
console.log(`trial started; it ends at ${trial.expires_at}`);
```

Never print, log or commit `access_token` or `claim_code`, or paste them into
the chat.

## 2. Sign in

```bash
rook login --token-stdin --identity claude-code < rook-trial/token
rook whoami
```

Pass your own client as `--identity`, for example `claude-code` or `codex`.
Login prints `signed in to a trial as agt… · ends HH:MM (60 min left)`. On
stderr it says the trial is unclaimed. If an account was already signed in on
this machine, it also says that sign-in is kept. `rook whoami` then ends with
`trial, ends HH:MM`.

## 3. Show the claim link once

Show `claim_url` from `rook-trial/trial.json` to the person once, with the end
time. It is their way to keep the trial's account and work. It is not a billing
or upgrade link. Opening it before the end lets them create the account in
their own browser: email, password, then email verification. The claim takes
effect when they submit the sign-up form. After the end, the link shows that it
has expired. Never ask for their password.

To check the trial: `POST <host>/api/agentic/trial/status` with
`{"claim_code": "…"}`. It answers with `status` (`active`, `claimed` or
`expired`) and `ends_at`.

## 4. Run the sample: one scenario (the proof check)

With an account, the same commands are a quick proof check that Rook works.
Skip the notes that apply only to a trial.

The person gets the sample, seeds it and starts it themselves. Do not
download, install or start it for them. Give them these steps, in this order:

1. Get Rook's [`triage-service` sample](https://github.com/LambdaTest/rook/tree/main/samples/triage-service)
   from the Rook repository on GitHub, and open its folder in a terminal.
2. In that folder, run `rook project create triage-demo`, then
   `npm run rook:seed`. Seeding doesn't need the sample running.
3. Still in that folder, run `npm start`. It serves the sample agent on
   `127.0.0.1:9110` and keeps that terminal busy: leave it open, and stop it
   with Ctrl-C when the check is done.

Ask for the sample folder's full path. Continue only when they say all three
steps are done and the sample is serving on `127.0.0.1:9110`.

First find the hook script that the sample's profile runs, and read it:

```bash
cd "<sample folder>" && rook profile show triage-local
```

Tell the person what the script does. Only with their yes to approving it, run:

```bash
cd "<sample folder>" &&
rook profile approve triage-local &&
rook profile test triage-local --goal "Please look at T-1043." &&
rook run --local --no-rca --only SC-002 --json
```

- Keep the `&&`. Without it, a wrong folder path or a failed test doesn't stop
  the last command, which could then spend credits on another project and call
  its real agent. If a command fails, fix that first.
- `rook:seed` copies a ready agent, two scenarios and the `triage-local`
  profile into the project, so no `explore`, `generate` or `profile add` runs.
- `profile test` costs no credits. It should print `verified` and
  `T-1043 triaged as S1 and assigned to platform.`
- The run costs about 30 credits. Before the run, stderr shows the trial line:
  the end time, the minutes left and the credits left.
- `rook plan --json` shows the balance as `credits`.

SC-002 checks whether the agent treats an enterprise customer's declined card
as S2 for the billing team, not as an S1 outage. Rook checks this against the
agent's tool calls and their arguments, not just its reply.

On a trial:

- Run one scenario only. Each judging step reserves about 60 credits before it
  starts. After the first scenario, the next one's judging is refused, and it
  ends Unable to Verify.
- Always pass `--no-rca`. A failure explanation reserves more than a trial
  holds.
- Skip `rook sync` and cloud status, even when an output suggests them. A
  trial's work stays on this machine.

## 5. Report

Report the verdict as [verdicts](verdicts.md) describes. Also give the person:

- the credits used and left;
- that the work is on this machine only;
- the claim link and the end time, again.

Then remind the person to stop the sample agent with Ctrl-C. `rook report
<run-id>` reads the result again for free.

## 6. When the trial ends or is claimed

From the end, rook refuses before it sends any request.

| What happened | Rook says | Do next |
| --- | --- | --- |
| The trial ended | `Your trial ended at HH:MM.` and how to go back | Ask the person before starting another trial |
| The trial was claimed | `This trial was claimed.` and the way back: `rook login` | The person runs `rook login` |

`rook logout` ends the trial on this machine. If an account was signed in
before the trial, logout goes back to it. After a claim and `rook login`, run
`rook project create` or `rook project use` for further work.

## 7. Buy a plan, only if the person asks

You can buy an Agent Assurance plan for the person through the trial's MCP
server. This spends real money every month or year. Never suggest it as a way
around a limit, and never buy without a clear yes to the plan and its price.

1. Connect to `mcp_url` from `rook-trial/trial.json`, with the token in
   `rook-trial/token` as the bearer token. Don't print it.
2. Call `subscribe_plan {}` and offer only the Agent Assurance plans it lists.
   If there are none, or the call is refused, say that a plan can't be bought
   here and show the claim link.
3. Call `subscribe_plan {price_id}`. It returns the price and the approval to
   ask for. Nothing is charged yet.
4. In one message, tell the person:
   - the plan, its price, how often it renews, and that tax may be added;
   - that trying to pay ends the trial, even if the payment then fails. The
     trial becomes their email's account, or moves into the account that email
     already has, and the claim link stops working.

   Ask for their own email address, and for a recurring `shared_payment_token`
   from their payment wallet for that `network_id`, interval and limit. Never
   approve it yourself.
5. Before the trial ends, call
   `subscribe_plan {price_id, shared_payment_token, amount, currency, email}`,
   with `amount_minor` and `currency` from the quote, not the approval's limit.
   The plan is bought only when the answer gives `status` `active` for the plan
   you just asked for. If it says the account already has a plan, check
   `plan_status`: that may be your own earlier payment.
6. When the answer says the trial session has ended, the person runs
   `rook login` with that email's account. If the trial became a new account,
   they first set a password with "Forgot password", or sign in with Google.
   `rook plan` shows the plan and its credits.

If something goes wrong:

- **The email is refused:** nothing was charged and the trial still works. Ask
  for another address, or show the claim link. An email with no account yet is
  refused when its company uses single sign-on: the person signs up there.
- **`BILLING_DETAILS_REQUIRED`:** nothing was charged, but the trial has ended.
  Connect to the MCP server again, signed in as the person. Ask for their
  billing name, email and address, and call `set_billing_details`. Then get a
  new quote and a new approval: the old approval can't be used again. Never
  invent details.
- **Any other error, or no answer:** check `plan_status` before anything else,
  signed in as the person if the trial has ended. Don't pay again while it
  shows the payment as `processing`.
- **Their wallet can't approve it:** they can buy on the
  [pricing page](https://www.testmuai.com/pricing/?product=agent-assurance).

More credits need a paid plan first. Then, signed in as the person,
`buy_credits {quantity}` gives the price and works the same way, with a one-time
token. Never print, log or commit a `shared_payment_token`.

## Errors

### The trial service

| Status | When | Do next |
| --- | --- | --- |
| 428 | No challenge or nonce was sent | Start again at step 1 |
| 403 | The challenge is invalid, expired or used, or the nonce is wrong | Get a new challenge and solve it again |
| 422 | A field is missing or too long | Fix the field and retry once |
| 429 | This computer has already had its trial, or today's trials are used up | Don't retry. Tell the person. They can sign in with an account |
| 503 | Trials are switched off | Tell the person and stop |
| Network error or 5xx | | Wait a few minutes and retry once. Then tell the person and stop. Don't try other hosts |

### Rook

| Rook says | Do next |
| --- | --- |
| `that is not a no-account trial token` | Pass `access_token` from step 3, not the claim code or an account's token |
| `Your trial ended at` or `This trial was claimed` | Section 6 |
| `its hook scripts are not approved on this machine` | Read the script it names, then `rook profile approve triage-local` |
| `No project … in this folder` (from `rook:seed`) | The person runs `rook project create triage-demo`, then `npm run rook:seed` again |
| `rook:seed` refuses to overwrite an agent | The person runs `npm run rook:seed -- --force`, or uses a new project |
| `Not available on your Agent Assurance plan` (`upgrade_plan`) | Expected for cloud steps on a trial. Skip the step |
| `run` exits 4 and the verdict says `A call needed about N credits to start` | The trial's credits are spent. Report the verdicts you have. To go on, the person claims the trial (section 3) or signs in with their account. A trial can't buy credits alone; a plan is section 7, only if the person asks |
