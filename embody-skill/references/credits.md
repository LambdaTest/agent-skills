# Credits and paying

A lease is charged for each minute from ready to its end; the charge is taken every 5 minutes. Setup is free; idle
time is charged: release when done.

- `lease_create` and `lease_extend` fail INSUFFICIENT_CREDITS at 0 credits or fewer. BILLING_UNAVAILABLE: retry
  in a few seconds.
- When credits run out, the lease ends at once (`credits_exhausted`) and machine calls on it (look, act, exec…)
  fail INSUFFICIENT_CREDITS. Add credits, then lease_create with a new idempotency_key (or none).
- `billing_unavailable` ends a lease before ready, not charged. Lease again in a few seconds; if it ends that way
  again, try another template or tell the person.

- `credits_balance {}`: credits left, and `can_buy`.
- `buy_credits {quantity}`: buys credits for the signed-in account. It spends the user's real money: buy only
  what the job needs and stay inside the limit the user gave the wallet.

How buying works (Machine Payments Protocol):
1. The first `buy_credits` call answers JSON-RPC error -32042 "payment required" with the price, the currency and
   an expiry (30 minutes, the time a wallet gives its owner to approve). Nothing has been charged.
2. A payment-capable MCP client asks the wallet to approve exactly that price for LambdaTest, and repeats the same
   call with the approval attached. A client that cannot (the error then shows as text): ask the person to approve a
   one-time `shared_payment_token` for the `network_id` and amount the message names, then call
   `buy_credits {quantity, shared_payment_token, amount, currency}`; the same call again never charges twice.
3. The answer is `credited`, `payment_id` and a receipt. Then `lease_create` again if a machine was taken back.

- The price and the allowed quantities come from billing, never from your request. A refused quantity says why.
- An approval pays once, for that price only. Sending the same one again returns the purchase already made (`already_paid: true`) and adds nothing. PAYMENT_REFUSED means start again from step 1.
- An unclaimed trial account cannot buy (CLAIM_REQUIRED): show the person the claim link you got when the trial
  started. After they sign up, connect signed in as them and buy.
- UNAVAILABLE from a credit tool: read the message. "Not known whether the payment went through" means call
  `credits_balance`; if the credits did not arrive, send the same approval again (it never charges twice) and do not
  pay with a new one. Otherwise nothing was charged.
- Never put a card number, wallet key or payment credential in a tool argument or on a leased machine; the one
  exception is the recurring payment token `subscribe_plan` takes, which is never logged.

TestMu Embody plans (monthly credits and parallel sessions) and billing details: guide {topic: plans}.
