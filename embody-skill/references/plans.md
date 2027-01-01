# TestMu Embody plans and billing details

An TestMu Embody plan (such as Starter, Builder or Team) gives monthly credits and a set number of parallel sessions, paid
with a recurring payment token the person approves in their wallet. It spends real money each period: subscribe only
when the person asked for it.
1. `subscribe_plan {}` lists the plans: price, credits a month.
2. `subscribe_plan {price_id}` answers the first invoice total and the approval to ask for: a
   `shared_payment_token` for the given `network_id`, recurring on the plan's interval, with a limit above the total (a tax or
   price change on a renewal must still fit). Nothing is charged.
3. `subscribe_plan {price_id, shared_payment_token, amount, currency}` with `amount` and `currency` from
   the quote subscribes and pays the first month. The same call again returns the subscription already made
   (`already_paid: true`) and charges nothing. A plan is bought one at a time (`quantity` 1, the default).
- An account holds one TestMu Embody plan at a time, bought by card or by an agent: with one, the list offers no plan and
  subscribe_plan answers PLANS_NOT_ALLOWED. A person moves between plans on the TestMu.AI billing page.
- `plan_status {}`: the plan, its status and next charge. Call it at least once each period. When it says the
  renewal is unpaid (`renewal_needed`), ask the person for a new recurring approval for the same plan
  and send it with `subscribe_plan`: it pays the open renewal. A warning means the stored token will not pay the next
  renewal: get the new approval ready.
- `cancel_plan {}` ends the plan at the period end (`{subscription_id}` picks one where an account still holds two
  from before); the plan and its credits stay until then.
- PLANS_NOT_ALLOWED (an TestMu Embody plan already held, a card plan on the same interval, a sales plan, an overdue payment, a
  sub-org, an account billed in INR) and PLAN_MOVED_TO_CARD: a person manages plans on the TestMu.AI billing page. The
  approval must recur on the plan's interval.

## Billing details

BILLING_DETAILS_REQUIRED (a new account whose payment token carries no address): ask the person for the account's
billing name, email and address, call `set_billing_details` with them, then ask for a fresh price (tax may now
apply) and pay. Never invent details. It only fills missing details (BILLING_DETAILS_SET otherwise: a person changes
them on the billing page).
