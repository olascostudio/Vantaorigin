# Payments research brief

What to find out before we wire a payment provider into VantaOrigin, and why
each answer changes the code.

Part 1 is written to be pasted whole into a research tool, or read out to a
Paystack rep or an accountant. Parts 2 to 6 are for you.

---

## Part 1: paste this

> I run VantaOrigin, a platform where writers sell printed copies of their
> own books to their own audience. I am in Nigeria. I need to understand my
> options for collecting and distributing money.
>
> How it works: a writer uploads a book and sets a price. They get a link
> they put in front of their own readers. A reader opens the link, picks a
> quantity and a delivery address, and pays. We then send the book's files to
> a print shop that has signed up with us, which prints it and ships it to
> the reader directly. We never touch the physical book.
>
> One reader payment has to end up split three ways:
>
> 1. the print shop, for printing and shipping
> 2. the writer, as their share
> 3. us, as a platform fee
>
> The reader pays one amount, to us. We then owe the other two. Today the
> split is calculated the moment the order is placed: delivery cost plus
> printing cost plus the estimated gateway fee plus a platform fee, and the
> writer takes whatever is left of the price they set.
>
> Both the print shops and the writers are mostly in Nigeria, but some
> writers will be abroad and some readers will buy from abroad.
>
> What I need to know:
>
> - Whether collecting one payment and then paying out to two other parties
>   makes me a money transmitter under Nigerian law, or whether it is
>   ordinary marketplace trading, and what licence or registration, if any,
>   that requires.
> - Whether a payment provider can do the split itself, at the moment of
>   payment, so the money never sits with me.
> - What I need to register, and what documents, to accept card payments and
>   bank transfers from Nigerian readers.
> - What it costs per transaction, and who should bear that cost.
> - How and when money reaches my bank account, and how I pay out to print
>   shops and writers.
> - What happens when a reader wants a refund after the print shop has
>   already printed the book.

---

## Part 2: the three money movements

This is what the code already models, so these are not hypotheticals.

**Movement 1: reader to us.** One charge, the full retail price, including
delivery. Happens at checkout. Does not exist yet in any form: there is no
payment provider in the codebase at all.

**Movement 2: us to the print shop.** Printing plus delivery, for the band
the buyer's region fell into. Owed as soon as the shop has shipped.

**Movement 3: us to the writer.** Whatever is left after printing,
delivery, the gateway fee and our platform fee. Owed after the book arrives.

The split is already written. [api/src/distribution/pricing.js:249](api/src/distribution/pricing.js:249):

```
creator = total - delivery - printing - gateway - platform
```

The writer absorbs the remainder deliberately, so that rounding never
produces a split that does not add back up to the price the reader paid.

### The gateway fee is already in the model

[api/src/distribution/pricing.js:37](api/src/distribution/pricing.js:37) carries
a fee table per provider, and the Paystack row is already right as of today:

| | rate | flat | flat waived under | cap |
|---|---|---|---|---|
| Paystack | 1.50% | NGN 100 | NGN 2,500 | NGN 2,000 |

Confirmed against Paystack's own support pages today. The Stripe row in that
table is a placeholder marked `confirmed: false`, and a quote built on it
says so out loud. That is now moot, see Part 5.

So a quote already prices in the gateway fee before the reader sees a number.
Nothing needs changing in the pricing model when we pick Paystack. That is
the one part of this that is finished.

---

## Part 3: the question that matters most

**Does collecting one payment and paying out to two other people make us a
money transmitter?**

Everything else here is a detail. This one decides the shape of the product.

Two shapes:

**Shape A, we collect, then we pay out.** The reader's money lands in our
Paystack balance, settles to our bank account, and we send money onward to
the shop and the writer. Simple to build. We are holding other people's
money for days or weeks, which is the thing regulators care about, and if
our account is frozen, everybody's money is frozen with it.

**Shape B, the provider splits it.** The charge is created with a split
instruction, and the provider settles each party's share directly to their
own bank account. We never hold the writer's share or the shop's share.
Harder to build, and it requires every shop and every writer to be
onboarded to the provider as a subaccount, which means their own BVN and
their own bank details.

Paystack has a feature for shape B. Find out exactly what it is called,
what it can do, and what it cannot:

1. What is the product called? (Look for "Transaction Splits", "Split
   Payments", "Subaccounts", "Multi-split".)
2. Can one transaction split three ways, or only two?
3. Can the split percentages differ per transaction, or are they fixed per
   subaccount? **Ours differ on every single order**, because printing cost
   depends on page count and delivery depends on region. If splits must be
   fixed per subaccount, shape B is out and we need shape A.
4. Can a split be a flat amount rather than a percentage? Ours are flat
   amounts in kobo.
5. What does a subaccount need to exist? Does each print shop and each
   writer need their own BVN and bank account verified?
6. Who pays the gateway fee in a split, and can that be chosen?
7. What happens to a split when the transaction is refunded?

If the answer to 3 is "fixed per subaccount", stop reading that branch. We
need shape A plus whatever registration shape A requires.

---

## Part 4: registration and documents

What I already found, from Paystack's own support pages:

**Starter, unregistered, in your own name:**
a government ID (NIN, driver's licence, voter's card or passport), your BVN,
and a personal bank account. Every name has to match.

**Registered company:**
RC number, Certificate of Incorporation, Memorandum and Articles of
Association, a Tax Identification Number, and a CAC Status Report. Directors
consent to BVN validation through NIBSS iGree.

Still to confirm:

8. Can a starter account accept payments and settle at all, or is it test
   mode only?
9. Is there a ceiling on what a starter account can take, per transaction,
   per day or in total?
10. Does a platform that pays out to third parties have to be a registered
    company rather than a starter, regardless of volume?
11. How long does verification actually take, from submitting documents to
    being able to take a live payment?
12. Does what we do fall under SCUML? Their list names hotels, car dealers,
    betting and jewellers, so probably not, but confirm it.

Worth knowing: Paystack support pages loaded for me but paystack.com itself
refused my fetcher, so the fee figures above come from their support site
rather than their pricing page. Check them yourself on a normal browser
before you build a business plan on them.

---

## Part 5: Stripe is not the question

You asked about Stripe. You cannot open a Stripe account in Nigeria.

Stripe's own [global availability page](https://stripe.com/global) lists
Nigeria under "Extended network", and the link next to it does not go to a
Stripe signup. It goes to a Paystack page. Stripe bought Paystack in 2020,
so Paystack is Stripe's Nigeria answer. Registering with Paystack **is**
registering with the Stripe group.

The `stripe` row stays in our fee table for the day a creator sells in
pounds and we need a second provider for non-Nigerian cards. Not now.

13. Worth one search anyway: can a Nigerian business accept international
    cards through Paystack, at the 3.9% international rate, or does that
    need a separate arrangement? Some of our readers will be abroad.

---

## Part 6: the rest of it

**Settlement and payouts**

14. Settlement to a Nigerian bank account: next business day is what I
    found. Confirm it, and confirm whether a new account is held longer at
    first. One third-party guide claimed seven days for new accounts and I
    could not confirm that anywhere official.
15. How do we pay out to print shops and writers? Is there an API for
    sending money to a bank account (look for "Transfers" or "Transfer
    Recipients"), what does it cost per transfer, and does it need separate
    approval to switch on?
16. Is there a minimum payout? I found NGN 100 for settlement.
17. Can transfers be initiated from code, or does somebody have to approve
    each one in a dashboard? This decides whether creator payouts can ever
    be automatic.

**Bank transfer, not just cards**

A lot of Nigerian buyers will want to transfer rather than use a card.

18. What is Paystack's "Pay with Transfer" at checkout, and does each
    payment get its own account number and reference so it reconciles
    automatically?
19. Separately, "Dedicated Virtual Accounts" are 1% capped at NGN 300. I
    read that these are assigned per customer rather than per order. Is
    that right? Per customer is close to useless for us, since most buyers
    buy once.
20. If neither reconciles automatically, we fall back to a buyer typing a
    reference and you confirming it by hand. That screen already exists and
    is already live, see the note at the end.

**Refunds and disputes**

21. How are refunds done, API or dashboard only, and is the gateway fee
    refunded with them?
22. How long after a payment can it be charged back?
23. What is the dispute process and who decides?

This one is not really a Paystack question, it is ours: a printed book that
has already been printed and shipped cannot be unprinted. Decide what the
refund rule is before anybody can buy anything. My suggestion: full refund
until the shop marks it in production, nothing after that except at our
discretion, said plainly on the order page before the reader pays.

**Currency**

24. Can one Paystack account charge in both NGN and other currencies, or
    does each currency need its own setup?
25. If a writer abroad sells in pounds, what currency does the reader pay
    in and what currency does the writer get paid in, and who carries the
    conversion?

**Testing**

26. Do test keys come with any account immediately, including an
    unverified one? This decides whether I can build and test the whole
    integration before your documents clear.

---

## What you decide, not Paystack

Three things no provider can answer, and the code is waiting on all three.

**Who confirms a book arrived.** Nothing in the system can mark an order
delivered today. The printer's route stops at shipped. Until somebody can
confirm delivery, every writer's share stays held and no writer can ever be
paid. Buyer confirms, printer confirms, or it auto-confirms some number of
days after shipping. Pick one.

**How long after delivery before a share can be withdrawn.** The window
where a complaint can still claw it back.

**Whether print shops withdraw on the same terms as writers**, or get paid
on a different schedule.

---

## Where this leaves the code

Already done and live: the admin screen where you record a payment by hand,
against an order, with a reference. If you take bank transfers before
Paystack clears, that screen is the whole payment flow and it works today.
It needs one thing from you: the account number and bank name to print on
the order page, so the reader knows where to send money.

Not done: any provider integration, and every email about an order. The
emails I am writing now, because they are needed whichever way this goes.

---
