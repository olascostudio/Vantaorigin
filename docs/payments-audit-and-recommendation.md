# Payments: codebase audit and provider recommendation

Answering the brief. Nothing implemented, as asked.

Two parts. The audit first, because it changes what you need from a provider.
Then the provider findings, with what is verified separated from what is not.

---

## Part 1: audit of what already exists

### The headline

**You already have the provider-independent architecture the brief asks for.**
The money model is not in the gateway. It is in the database, computed and
frozen at checkout, and the gateway was never going to be the thing holding
it. That means no provider decision forces a rewrite, and it means switching
or adding a provider later is a small job rather than a migration.

Three things make that true, and they were built before this question came up.

### The ledger exists

[api/src/db/schema.js:880](api/src/db/schema.js:880), `ledger_entries`:

| column | what it holds |
|---|---|
| `orderId` | which order it belongs to |
| `party` | printer, courier, platform, creator |
| `partyUserId` / `partyPrinterId` | which creator, which shop |
| `kind` | earning, and room for others |
| `amountMinor` | may be negative, because a chargeback is an entry against the order rather than an edit to the one it reverses |
| `currency` | per entry |
| `status` | `held` by default, then `settled` |
| `settledAt`, `settlementNote` | when, and why |

[checkout.js:299](api/src/routes/checkout.js:299) writes four rows on every
order: printer, courier, platform, creator. The split is done at the moment
of ordering, from the tables as they stood that day, and never recomputed.

This is the answer to "identify existing ledger structures". There is one,
it is per-party and per-order, and it already has the held-then-settled
shape that milestone payouts need.

### The split is already frozen on the order too

[api/src/db/schema.js](api/src/db/schema.js), `orders`:

```
retailMinor  deliveryMinor  gatewayFeeMinor  platformFeeMinor
printerCostMinor  totalMinor  currency  paymentProvider  providerReference
```

`gatewayFeeMinor` is the important one. The fee a provider will charge is
priced into the quote **before the buyer ever sees a number**, from a table
at [pricing.js:37](api/src/distribution/pricing.js:37) keyed by provider:

```js
GATEWAY_FEES = {
  paystack: { rateBps: 150, fixedMinor: 10000, waiveFixedUnderMinor: 250000,
              capMinor: 200000, confirmed: true },
  stripe:   { rateBps: 150, fixedMinor: 20, capMinor: null, confirmed: false },
}
```

Adding Flutterwave is one object in that table. A quote built on an
unconfirmed row says so out loud, which is why the Stripe row is marked
`confirmed: false` and is already behaving correctly.

`paymentProvider` and `providerReference` are already columns on the order.
Multi-provider was anticipated.

### Currency is handled per order, not globally

Every money column is integer minor units, `currency` is per order and per
ledger entry, and [creator-sales.js:115](api/src/routes/creator-sales.js:115)
deliberately sums per currency rather than adding them together, with the
comment that adding naira to pounds "produces a number that is true of
nothing". Books are priced per country. A GBP sale and an NGN sale already
coexist without a shared base currency.

### What confirms a payment today

One route: `POST /admin/orders/:publicId/payment`
([orders-admin.js:150](api/src/routes/orders-admin.js:150)). An admin types a
reference, the order is claimed from `pending_payment` to `paid` with a
conditional update, an event is written, and now the assigned print shop is
emailed. That is the manual flow, it is live, and it is the fallback any
provider integration should keep rather than replace.

**There is no payment provider code anywhere.** No SDK in either
`package.json`. The strings "paystack" and "stripe" appear only as enum
values and in the fee table.

### How shipping and delivery are tracked

This is where the real gap is, and it is not a provider question.

```
checkout  ->  pending_payment
admin     ->  paid
printer   ->  in_production, then shipped
```

Three writers, and that is all of them. **Nothing in the system can mark an
order delivered.** `orders.deliveredAt` exists and is never written.
`SETTLED = new Set(["delivered", "cancelled"])` in
[creator-sales.js:39](api/src/routes/creator-sales.js:39) means every
creator's ledger entry stays `held` for ever.

So the brief's payout milestones map onto the code like this:

| milestone | status needed | exists? |
|---|---|---|
| print partner paid after shipping | `shipped` | **yes**, the printer sets it |
| writer paid after delivery | `delivered` | **no. Nothing writes it** |
| platform keeps its fee | `platform` ledger row | yes, written at checkout |

There is also no cancel and no refund route anywhere.

### What a provider layer actually has to add

Given the above, surprisingly little:

1. **Money in.** A route that creates a charge, and a webhook that moves one
   order from `pending_payment` to `paid`. That is the same state change the
   admin screen already makes, so it should call the same code.
2. **Money out.** A route that settles ledger entries: marks them `settled`,
   stamps `settledAt`, and sends the transfer. Needs `payout_accounts`,
   which already exists with `countryCode`, `bankCode`, `nin`, `rcNumber`
   and `tin` columns, built for exactly this.
3. **One interface, two implementations.** `charge()`, `verify()`,
   `webhook()`, `transfer()`. The business logic stays where it is.

The brief says "avoid duplicating business logic between Stripe and
Flutterwave". It already is not duplicated, because it is not in either of
them.

---

## Part 2: the providers

### Stripe, and the thing you need to know

**A UK company can open a Stripe account and take international cards. It
cannot pay out to Nigeria or Ghana.** I verified this on Stripe's own pages
rather than taking it second hand.

[docs.stripe.com/connect/cross-border-payouts](https://docs.stripe.com/connect/cross-border-payouts),
read today, says in full:

> Platforms based in the US, UK, EEA, Canada, or Switzerland can transfer
> funds to connected accounts in any of those regions

and then, plainly, that Stripe does not support self-serve cross-border
payouts outside those regions. Nigeria and Ghana are outside them.

Its suggested alternative is Global Payouts. So I read the whole supported
recipient country table at
[docs.stripe.com/global-payouts/recipient-countries](https://docs.stripe.com/global-payouts/recipient-countries).
It covers a great deal of Africa: Kenya, Rwanda, Tanzania, South Africa,
Senegal, Côte d'Ivoire, Benin, Gambia, Ethiopia, Botswana, Namibia,
Mozambique, Madagascar, Mauritius, Morocco, Egypt, Algeria, Tunisia.

**Nigeria is not on it. Ghana is not on it.** Your first market and your
second, and only those two.

### The contradiction worth taking to Stripe

Stripe's own changelog dated 2026-05-27, "Adds 20 new bank account types for
cross-border payouts in Global Payouts", lists **both Nigeria
(`ng_bank_account`) and Ghana**. I opened it and confirmed both entries.

So the plumbing is defined and the countries are not on the published list.
Either the list is stale, or the capability is in a preview that needs
asking for. The recipient-countries page does have a "request access"
mechanism for private preview currencies.

**This is the single question to put to Stripe sales in writing**, quoting
both URLs: can a UK platform send Global Payouts to Nigerian and Ghanaian
bank accounts today, and if not, when? Do not accept a verbal yes. The whole
Stripe branch of your plan rests on it.

### What Stripe is still good for

Taking money from international buyers. UK pricing, from
[stripe.com/gb/pricing](https://stripe.com/gb/pricing):

| | rate |
|---|---|
| UK cards | 1.5% + 20p |
| EEA cards | 2.5% + 20p |
| International cards | 3.15% + 20p |
| Currency conversion | +2% |

Connect adds £2 per monthly active connected account and 0.25% + 10p per
payout.

Also worth knowing: Stripe cannot present NGN except through a Nigerian
merchant-of-record arrangement that a UK-located business cannot use
([docs.stripe.com/payments/countries/nigeria](https://docs.stripe.com/payments/countries/nigeria)).
On that page, Nigerian disputes cannot be challenged at all.

### Flutterwave

**It can do the variable flat split, which is the capability Paystack's
model made awkward and which your pricing formula requires.**

From [developer.flutterwave.com/docs/split-payments](https://developer.flutterwave.com/docs/split-payments):
a `subaccounts` array, with `transaction_charge_type: "flat_subaccount"` and
a `transaction_charge` per item, set per transaction. That is precisely your
case, where printing depends on page count and delivery on destination so no
two orders split alike.

Two caveats on it, both unconfirmed: the maximum number of subaccounts per
transaction is not stated, and the docs do not say how a remainder is
handled. One thing that is stated: if a flat share exceeds the settlement
amount, the whole amount goes to the main account.

Coverage: Nigeria NGN cards, bank transfer, USSD. Ghana GHS mobile money
across MTN, AirtelTigo and Telecel. Ghana Pay With Bank Transfer is open to
non-Ghanaian merchants only on request, with a 48-hour decision.

Published fees, where sources agreed:

| | rate |
|---|---|
| Nigeria local | 2% (1.4% + 0.6%, plus 7.5% VAT on the fee), from 11 Apr 2025 |
| Nigeria international cards | 4.8% |
| Nigeria transfers out | NGN 10 / 25 / 50 by band |
| Ghana mobile money in | 1.85% to 2.2% by network |
| Ghana mobile money out | 1.5%, or GHS 2 to 12 tiered |

Ghana card rates were quoted differently on two Flutterwave pages, 2.3% and
2.6%. Check the live page before you model anything.

### The two Flutterwave problems

**First, no documented hold.** Nothing on the split page describes deferring
a subaccount's settlement, holding, or escrow. It says funds settle "based
on your settlement cycle" and does not define it. If that is right, splitting
at the gateway settles everybody immediately, which **breaks both your payout
milestones**: the printer would be paid before shipping and the writer before
delivery.

If that is confirmed, the split feature is no use to you and the design falls
back to: collect the whole amount, hold it, and pay out through the Transfers
API when each milestone is reached. Which is, note, exactly what your ledger
already models.

**Second, the public record.** Taking this from the brief's own instruction
to distinguish fact from assumption, and reported without editorialising:

- Feb and Mar 2023: reported unauthorised transfers, figures of NGN 2.9bn and
  NGN 550m across 107 accounts, reported by TechCrunch and others.
- Apr 2024: a court order obtained to recover USD 24m lost to unauthorised
  POS transactions.
- May 2024: a security incident on a platform used by a small number of
  customers; TechCabal and Techpoint reported roughly NGN 11bn. Flutterwave
  said it informed the CBN and that customer funds and data were not
  compromised.

No regulatory fine was found. I did not open the articles, so treat the
figures as reported rather than established. This matters only because the
no-hold finding above would make Flutterwave the party holding your writers'
and printers' money for days at a time.

### Paystack, which you have moved away from

Worth one correction, because the reason for moving may not hold: Paystack
**does** support multi-split with flat amounts per transaction
([paystack.com/docs/payments/multi-split-payments](https://paystack.com/docs/payments/multi-split-payments/)),
so it is not technically weaker than Flutterwave on the capability that
matters most. Your stated reasons were onboarding, support and operational
reliability, which are experience judgements and not mine to overrule. But
it is also, since 2020, Stripe. If the Stripe question above comes back yes,
Paystack and Stripe are one relationship rather than two.

Paystack's Ghana coverage is unconfirmed and would need checking.

---

## Part 3: recommendation

### The architecture

**Collect centrally. Pay out separately. Do not split at the gateway.**

Not because splitting is unavailable, but because your milestones make it
wrong. You need to hold the printer's money until it ships and the writer's
until it arrives. A gateway split settles at the gateway's convenience, not
at yours. The moment you accept that, the ledger you already have becomes the
system of record and the gateway becomes what it should be: a way money
arrives, and a way money leaves.

This also removes the hardest onboarding problem. Gateway splits require
every print shop and every writer to be onboarded as a subaccount with their
own BVN and bank verification before they can be paid. Paying out from your
own balance needs only the bank details you already collect in
`payout_accounts`.

The cost is that you hold other people's money, which is the regulatory
question in the brief. That one is for a Nigerian lawyer, not for me and not
for a payment provider's sales team. Ask it early, because the answer may
require the Nigerian subsidiary to be a particular kind of registered entity.

### The providers

| | collect | pay out |
|---|---|---|
| Nigeria, Ghana | Flutterwave or Paystack | the same, via Transfers |
| Everywhere else | Stripe, UK entity | Stripe, where it reaches |

One interface, two implementations, which your codebase is already shaped
for. Nigeria first, as you said. Build the interface with two
implementations from the start even if only one is wired, because the second
one is what proves the first did not leak provider assumptions into the
business logic.

### Do these three things before writing code

1. **Ask Stripe, in writing**, whether a UK platform can send Global Payouts
   to Nigerian and Ghanaian bank accounts, quoting the changelog against the
   country table. This decides whether Stripe is one leg of the plan or just
   the international card reader.
2. **Ask Flutterwave, in writing**, whether a subaccount split can be held
   and released later. If no, the split feature is irrelevant to you and the
   collect-then-pay-out design is settled.
3. **Ask a Nigerian lawyer** whether collecting one payment and paying two
   other parties makes the subsidiary a money transmitter, and what that
   requires.

### And one thing that is not a provider question at all

**Nothing in the system can mark an order delivered**, so no writer can ever
be paid, whatever provider you choose. That is a decision about your product:
does the buyer confirm, does the printer confirm, or does it auto-confirm
some number of days after shipping? Every payout path waits on it.

---
