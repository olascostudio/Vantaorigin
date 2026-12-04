// Your own journey, as drawn.
//
// Six screens, and the thread through them is that every order passes
// through your hands while this is small: you send it to a printer, you
// watch it ship, you settle a claim when one comes, and you pay everybody.
// None of that is automated yet, and a prototype that pretended otherwise
// would be selling you a system you do not have.
import { useState } from "react";
import { AdminFrame, A_CARD, A_TH, A_TD, A_BTN, A_BTN_QUIET, FIELD, LABEL } from "../Chrome.jsx";
import { Clock, Tick, Truck, Warn, Shield, Box } from "../Glyphs.jsx";
import { quote, nairaExact } from "../payout.js";

const NUM = "text-right tabular-nums";

function Figure({ label, value, note, urgent }) {
  return (
    <div className={`${A_CARD} p-[18px] ${urgent ? "border-studio-note-line bg-studio-note-soft" : ""}`}>
      <p className="font-ui text-xs font-semibold text-office-muted">{label}</p>
      <p className="mt-2.5 font-ui text-[26px] font-semibold leading-none tabular-nums text-office-ink">
        {value}
      </p>
      {note && <p className="mt-1.5 font-ui text-xs text-office-muted">{note}</p>}
    </div>
  );
}

function State({ tone, children }) {
  const colour =
    tone === "good"
      ? "text-studio-good"
      : tone === "bad"
        ? "text-studio-bad"
        : tone === "info"
          ? "text-studio-info"
          : tone === "brand"
            ? "text-studio-brand"
            : "text-studio-warn";
  const Mark = tone === "good" ? Tick : tone === "info" ? Truck : tone === "bad" ? Warn : Clock;
  return (
    <span className={`inline-flex items-center gap-1.5 font-ui text-[13px] font-medium ${colour}`}>
      <Mark size={14} tone="currentColor" />
      {children}
    </span>
  );
}

// 1. Everything waiting on somebody, with what the next move is.
export function Queue({ next, back, goTo, demo, set }) {
  // Nothing here is an order waiting to be assigned, because none ever
  // is: the reader picks the press at checkout and that press is emailed
  // the moment the order is placed. This screen used to offer "send to a
  // printer", which was left over from before readers chose, and it made
  // a job that no longer exists look like your job.
  //
  // So these are exceptions. An order reaches this list when a press
  // handed it back, sat on it too long, or a reader raised a claim.
  const rows = [
    [
      "VO-1039",
      "Urokojin, Vol. 1",
      "6.625 × 10.25in",
      "Ikeja, Lagos",
      "Printfactory handed it back",
      "The interior will not open",
      "2 days",
      "Find another press",
      true,
    ],
    [
      "VO-1043",
      "Urokojin, Vol. 1",
      "6.625 × 10.25in",
      "Yaba, Lagos",
      "Lagos Press Co have not started",
      "They paused the day after taking it",
      "4 hours",
      "Find another press",
      true,
    ],
    [
      "VO-1038",
      "Atlas Veyron",
      "6 × 9in",
      "Leeds, UK",
      "A reader reported damage",
      "Leeds Print Co, binding",
      "6 hours",
      "Settle the claim",
      true,
    ],
  ];

  return (
    <AdminFrame
      goTo={goTo}
      here="Fulfilment queue"
      title="Orders that went wrong"
      lead="Everything else is running without you. These three are not."
    >
      <section aria-label="Counts" className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Figure label="Running fine" value="7" note="Printing or with a courier" />
        <Figure label="Handed back" value="1" note="A press could not do it" urgent />
        <Figure label="Nobody has started" value="1" note="Taken, then paused" urgent />
        <Figure label="Claims open" value="1" note="A reader is waiting on you" urgent />
      </section>

      <section aria-label="Orders needing work" className={`${A_CARD} mt-5 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse">
            <thead>
              <tr>
                {["Order", "Book & format", "Deliver to", "What happened", "Waiting", "Next step"].map(
                  (head) => (
                    <th key={head} scope="col" className={A_TH}>
                      {head}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map(([ref, book, format, to, what, why, waited, nextStep, urgent]) => (
                <tr key={ref}>
                  <td className={`${A_TD} tabular-nums`}>{ref}</td>
                  <td className={A_TD}>
                    <span className="font-medium text-office-ink">{book}</span>
                    <span className="block font-ui text-xs text-office-muted">{format}</span>
                  </td>
                  <td className={A_TD}>{to}</td>
                  <td className={A_TD}>
                    <span className="font-medium text-office-ink">{what}</span>
                    <span className="block font-ui text-xs text-office-muted">{why}</span>
                  </td>
                  <td className={A_TD}>{urgent ? <State tone="warn">{waited}</State> : waited}</td>
                  <td className={A_TD}>
                    <button
                      type="button"
                      onClick={nextStep === "Settle the claim" ? () => goTo("A damage claim") : next}
                      className={urgent ? A_BTN : A_BTN_QUIET}
                    >
                      {nextStep}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-4 max-w-[680px] font-ui text-[13px] leading-relaxed text-office-muted">
        An order does not pass through here on its way. The reader picks the press at checkout and
        that press is emailed the moment it is paid for, so most orders are printed and delivered
        without you seeing them. A row appears only when a press hands one back, sits on one, or a
        reader says something arrived damaged.
      </p>
    </AdminFrame>
  );
}

// 2. One order: the two moves you make on it, and where the money sits.
export function Order({ next, back, goTo, demo, set }) {
  // The same order the reader placed in their own walkthrough, and the
  // same arithmetic. The four parties sum to what the reader paid less
  // the gateway's cut, which is the rule the real ledger is written
  // under: the card fee never reaches our account, so it is never a party.
  const money = [
    ["Printfactory", "₦3,200", "Paid monthly against what they printed"],
    ["The courier", "₦1,500", "Booked by us"],
    ["Our share", "₦410", "A tenth of what Ola keeps"],
    ["Ola Oriola", "₦4,100", "Held until the window passes"],
  ];

  return (
    <AdminFrame goTo={goTo} here="Fulfilment queue" title="VO-1039" lead="Urokojin, Vol. 1 · paid 15 November">
      <div className="mt-6 flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-4">
          {/* Not an assignment. The reader chose Printfactory at checkout
              and they were emailed then; this says who has it and offers
              the one thing you might need to do, which is move it after a
              press hands it back or goes quiet. */}
          <section className={`${A_CARD} p-5`} aria-label="Who has it">
            <h2 className="font-ui text-base font-semibold text-office-ink">Who has it</h2>
            <p className="mb-4 mt-1 font-ui text-[13px] leading-relaxed text-office-muted">
              The reader picked Printfactory at checkout and they were emailed straight away. They
              have the files and the address, and nothing about the money.
            </p>
            <div className="flex flex-wrap items-center gap-3 rounded-[10px] border border-office-line bg-office-paper px-4 py-3">
              <div className="min-w-0 flex-[999_1_auto]">
                <p className="font-ui text-sm font-medium text-office-ink">Printfactory</p>
                <p className="mt-0.5 font-ui text-xs text-office-muted">
                  Yaba, Lagos · 4.8 from 92 · accepted 15 Nov, 10:05
                </p>
              </div>
              <State tone="good">Printing</State>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={next} className={A_BTN_QUIET}>
                Move it to another press
              </button>
              <button type="button" onClick={next} className={A_BTN_QUIET}>
                Send them new file links
              </button>
            </div>
            <p className="mt-3 font-ui text-xs leading-relaxed text-office-muted">
              Moving it emails both presses and tells the reader it is taking a little longer.
              Only worth doing if this one has handed it back or gone quiet.
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="Delivery">
            <h2 className="font-ui text-base font-semibold text-office-ink">When it ships</h2>
            <div className="mt-4 flex flex-wrap gap-4">
              <div className="min-w-0 flex-[999_1_200px]">
                <label className={LABEL} htmlFor="courier">
                  Courier
                </label>
                <div className={`${FIELD} flex items-center`}>GIG Logistics</div>
              </div>
              <div className="min-w-0 flex-[999_1_200px]">
                <label className={LABEL} htmlFor="tracking">
                  Tracking number
                </label>
                <input id="tracking" className={FIELD} placeholder="GIG4471902" />
              </div>
            </div>
            <button type="button" onClick={next} className={`${A_BTN_QUIET} mt-4`}>Mark as shipped</button>
            <p className="mt-3 font-ui text-xs text-office-muted">
              The reader is emailed the moment this is set. A shipped order with no tracking number
              is a support email waiting to happen.
            </p>
          </section>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <section className={`${A_CARD} p-5`} aria-label="Buyer">
            <h2 className="mb-2.5 font-ui text-[15px] font-semibold text-office-ink">Deliver to</h2>
            <p className="font-ui text-sm leading-relaxed">
              A. Okonkwo
              <br />
              14 Oduduwa Crescent
              <br />
              Off Allen Avenue, near the GTB
              <br />
              Ikeja, Lagos
              <br />
              <span className="tabular-nums">0801 234 5678</span>
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="The money">
            <h2 className="mb-1 font-ui text-[15px] font-semibold text-office-ink">
              Where the money goes
            </h2>
            <p className="mb-3 font-ui text-xs text-office-muted">
              Written when the order was placed. It cannot change afterwards.
            </p>
            {money.map(([who, amount, note]) => (
              <div key={who} className="border-t border-office-line py-2.5">
                <div className="flex justify-between gap-3 font-ui text-sm">
                  <span>{who}</span>
                  <span className="font-semibold tabular-nums text-office-ink">{amount}</span>
                </div>
                <p className="mt-0.5 font-ui text-xs text-office-muted">{note}</p>
              </div>
            ))}
            <div className="flex justify-between gap-3 border-t border-office-line pt-2.5 font-ui text-sm text-office-muted">
              <span>Paystack&rsquo;s cut</span>
              <span className="tabular-nums">₦141</span>
            </div>
            <div className="mt-1.5 flex justify-between gap-3 border-t-2 border-office-line pt-2.5 font-ui text-sm font-semibold text-office-ink">
              <span>The reader paid</span>
              <span className="tabular-nums">₦9,351</span>
            </div>
            <p className="mt-2 font-ui text-xs leading-relaxed text-office-muted">
              The four above come to ₦9,210, which is the ₦9,351 less Paystack&rsquo;s ₦141. That
              cut never reaches our account, so it is never one of the parties.
            </p>
          </section>
        </div>
      </div>
    </AdminFrame>
  );
}

// 3. The claim. The one screen where somebody is unhappy, so it leads with
// what they said rather than with what you can do about it.
export function Claim({ next, back, goTo, demo, set }) {
  const choices = [
    ["Print it again", "A fresh copy at no charge. The reader keeps the damaged one. Ola's share is untouched."],
    ["Refund part of it", "They keep the book and get something back. You choose how much."],
    ["Refund all of it", "£14.20 back. Ola's share is reversed with it, so tell him why."],
    ["Turn it down", "Only with a reason they can read. They will be told, and they will reply."],
  ];
  const picked = demo.outcome ?? "Print it again";

  return (
    <AdminFrame
      goTo={goTo}
      here="Fulfilment queue"
      title="A damage claim"
      lead="VO-1038 · Atlas Veyron · Leeds, UK · raised 6 hours ago"
    >
      <div className="mt-6 flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-4">
          <section className={`${A_CARD} p-5`} aria-label="What the reader said">
            <h2 className="font-ui text-base font-semibold text-office-ink">What they said</h2>
            <blockquote className="mt-3 border-l-[3px] border-studio-note-line bg-studio-note-soft px-4 py-3 font-ui text-sm leading-relaxed text-studio-note-ink">
              The spine is creased right through and about ten pages have come loose at the
              bottom. It looks like it was dropped before it was wrapped.
            </blockquote>
            <h3 className="mb-2.5 mt-4 font-ui text-[13px] font-semibold text-office-ink">
              Their photographs
            </h3>
            <div className="flex gap-2.5">
              {[0, 1, 2].map((n) => (
                <div
                  key={n}
                  className="h-20 w-24 rounded-lg border border-office-line bg-studio-shelf"
                  aria-hidden="true"
                />
              ))}
            </div>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="Decide">
            <h2 className="font-ui text-base font-semibold text-office-ink">What should happen</h2>
            <div
              role="radiogroup"
              aria-label="What should happen"
              className="mt-3.5 flex flex-col gap-2.5"
            >
              {choices.map(([name, note]) => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={name === picked}
                  onClick={() => set({ outcome: name })}
                  className={`w-full rounded-[10px] border px-4 py-3 text-left transition-colors ${
                    name === picked
                      ? "border-studio-brand bg-night-picked outline outline-1 outline-studio-brand"
                      : "border-studio-edge bg-white hover:bg-office-paper"
                  }`}
                >
                  <p className="font-ui text-sm font-medium text-office-ink">{name}</p>
                  <p className="mt-0.5 font-ui text-xs leading-relaxed text-office-muted">{note}</p>
                </button>
              ))}
            </div>

            <div className="mt-4">
              <label className={LABEL} htmlFor="note">
                A note for the reader
              </label>
              <textarea
                id="note"
                rows={3}
                className={`${FIELD} resize-y py-3`}
                defaultValue="Sorry about that. A new copy is being printed today and will be with you by Friday. Keep the damaged one."
              />
            </div>

            <button type="button" onClick={next} className={`${A_BTN} mt-4`}>Settle this claim</button>
          </section>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <section className={`${A_CARD} p-5`} aria-label="Held">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">What is on hold</h2>
            <p className="mt-2 font-ui text-sm leading-relaxed">
              Ola&rsquo;s <strong className="tabular-nums text-office-ink">£5.30</strong> share is
              frozen until this is settled, and the printer&rsquo;s payment with it.
            </p>
            <p className="mt-2.5 font-ui text-xs text-office-muted">
              Nobody is paid out of a disputed order, which is the point of the 48 hours.
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="The order">
            <h2 className="mb-2.5 font-ui text-[15px] font-semibold text-office-ink">The order</h2>
            <p className="font-ui text-sm leading-relaxed">
              Atlas Veyron · 6 × 9in · 180 pages
              <br />
              Delivered 14 November
              <br />
              <span className="tabular-nums">£14.20</span> paid
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="This printer">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">
              This printer&rsquo;s record
            </h2>
            <p className="mt-2 font-ui text-sm leading-relaxed">
              Leeds Print Co: 41 jobs, 2 claims. Both were binding.
            </p>
            <p className="mt-2.5 font-ui text-xs text-office-muted">
              Two in forty is worth a conversation, not a removal.
            </p>
          </section>
        </div>
      </div>
    </AdminFrame>
  );
}

// 4.
export function Presses({ next, back, goTo, demo, set }) {
  // Capacity and paused are the shop's own settings, shown here because
  // a quiet press and a full one look identical from this side otherwise,
  // and only one of them is a problem.
  const shops = [
    ["Printfactory, Anthony", "Lagos, NG", "32 jobs", "4.8 from 92", "4 of 12 this week", "Taking jobs", "good"],
    ["Lagos Press Co", "Lagos, NG", "18 jobs", "4.3 from 41", "Paused until Monday", "Paused", "muted"],
    ["Leeds Print Co", "Leeds, UK", "41 jobs", "3.9 from 55", "Paused since Friday", "Paused, a press is being repaired", "muted"],
    ["iPrints", "Yaba, NG", "No jobs yet", "No ratings yet", "Cap of 12", "Waiting on your review", "brand"],
  ];

  return (
    <AdminFrame goTo={goTo} here="Presses" title="Presses" lead="Who prints for us, how busy they are, and what readers make of them.">
      <section aria-label="Printers" className={`${A_CARD} mt-6 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] border-collapse">
            <thead>
              <tr>
                {["Printer", "Where", "Prints", "Readers", "Taking now", "Where things stand", "Action"].map(
                  (head) => (
                    <th key={head} scope="col" className={A_TH}>
                      {head}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {shops.map(([name, where, jobs, stars, capacity, standing, tone]) => (
                <tr key={name}>
                  <td className={`${A_TD} font-medium text-office-ink`}>{name}</td>
                  <td className={A_TD}>{where}</td>
                  <td className={`${A_TD} tabular-nums`}>{jobs}</td>
                  <td className={`${A_TD} tabular-nums`}>{stars}</td>
                  <td className={`${A_TD} tabular-nums text-office-muted`}>{capacity}</td>
                  <td className={A_TD}>
                    {tone === "muted" ? standing : <State tone={tone}>{standing}</State>}
                  </td>
                  <td className={A_TD}>
                    <button
                      type="button"
                      onClick={tone === "brand" ? () => goTo("Shops waiting on you") : next}
                      className={tone === "brand" ? A_BTN : A_BTN_QUIET}
                    >
                      {tone === "brand" ? "Review them" : tone === "muted" ? "Leave them" : "Nudge"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${A_CARD} mt-5 p-5`} aria-label="Invite a press">
        <h2 className="font-ui text-base font-semibold text-office-ink">Invite a press</h2>
        <p className="mb-4 mt-1 font-ui text-[13px] text-office-muted">
          The only way a printer account is made. The link works once and lasts 14 days.
        </p>

        <div className="flex flex-wrap gap-4">
          <div className="min-w-0 flex-[999_1_200px]">
            <label className={LABEL} htmlFor="p-name">
              Their name
            </label>
            <input id="p-name" className={FIELD} defaultValue="iPrints" />
          </div>
          <div className="min-w-0 flex-[999_1_200px]">
            <label className={LABEL} htmlFor="p-email">
              Their email
            </label>
            <input id="p-email" className={FIELD} defaultValue="print@iprints.example" />
          </div>
          <div className="min-w-0 flex-[1_1_140px]">
            <label className={LABEL} htmlFor="p-country">
              Country
            </label>
            <div className={`${FIELD} flex items-center`}>Nigeria</div>
          </div>
        </div>

        <p className="mt-4 font-ui text-[13px] text-office-muted">
          The link, shown once and kept only as a hash:
        </p>
        <code className="mt-2 block break-all rounded-[10px] border border-office-line bg-office-paper px-3.5 py-3 font-code text-[13px] text-office-body">
          vantaorigin.com/printers/join/inv_7f3a21c9
        </code>
        <button type="button" onClick={next} className={`${A_BTN} mt-4`}>Email it to them</button>
      </section>
    </AdminFrame>
  );
}

// 5.
export function Payouts({ next, back, goTo, demo, set }) {
  const rows = [
    ["Ola Oriola", "Creator · 7 orders", "GTBank ····4471", "₦28,700", "Due now", "good"],
    ["Printfactory", "Printer · 11 jobs", "Zenith ····8820", "₦38,200", "Due now", "good"],
    ["Leeds Print Co", "Printer · 9 jobs", "Monzo ····2210", "£96.40", "Claim open", "warn"],
    ["Ada Nwosu", "Creator · 2 orders", "Not set", "₦8,200", "No account yet", "bad"],
  ];

  return (
    <AdminFrame
      goTo={goTo}
      here="Payouts"
      title="Payouts"
      lead="Who is owed what, and whether you can actually pay them."
    >
      <section aria-label="Totals" className="mt-6 grid gap-4 sm:grid-cols-3">
        <Figure label="Due now" value="₦66,900" note="Window passed, no claim open" />
        <Figure label="Held" value="₦74,200" note="Orders still in their 48 hours" />
        <Figure label="Blocked" value="₦8,200" note="No bank account on file" />
      </section>

      <section aria-label="Due now" className={`${A_CARD} mt-5 overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-office-line px-4 py-3.5">
          <h2 className="font-ui text-base font-semibold text-office-ink">Due now</h2>
          <button type="button" onClick={next} className={A_BTN_QUIET}>Download as CSV</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr>
                {["Who", "For", "Pay into", "Owed", "State", "Action"].map((head, at) => (
                  <th key={head} scope="col" className={`${A_TH} ${at === 3 ? NUM : ""}`}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([who, what, bank, amount, state, tone]) => (
                <tr key={who}>
                  <td className={`${A_TD} font-medium text-office-ink`}>{who}</td>
                  <td className={A_TD}>{what}</td>
                  <td className={`${A_TD} tabular-nums`}>{bank}</td>
                  <td className={`${A_TD} ${NUM} font-semibold text-office-ink`}>{amount}</td>
                  <td className={A_TD}>
                    <State tone={tone}>{state}</State>
                  </td>
                  <td className={A_TD}>
                    <span className={tone === "good" ? A_BTN : A_BTN_QUIET}>
                      {tone === "bad" ? "Ask them for it" : "Mark as paid"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-4 font-ui text-[13px] leading-relaxed text-office-muted">
        Payouts are made by hand and marked here. That is honest while the numbers are small, and
        it is the first thing to automate when they are not.
      </p>
      <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-muted">
        These are gross, the whole of what each one is owed. Somebody who asks to withdraw gets it
        less the 1 percent and the stamp duty, so the figure you transfer is the one on their
        request and never the total here.
      </p>
    </AdminFrame>
  );
}


// 6. The other side of the printer's "with us for review".
//
// A shop we have never met is about to hold strangers' home addresses and
// be paid money, so somebody looks first. The checks that matter are the
// ones a form cannot do: does the certificate say what they typed, and is
// the bank account in the company's name rather than somebody's own.
export function Review({ next, back, goTo, demo, set }) {
  const decided = demo.reviewed;

  const checks = [
    ["Agreement accepted", "v2, 29 November, 14:02", true],
    ["Registered name matches the certificate", "iPrints Nigeria Limited", true],
    ["Registration number reads clearly", "RC 1234567", true],
    ["TIN given", "01234567-0001", true],
    [
      "Bank account is in the company name",
      "Zenith ····8820, iPrints Nigeria Limited",
      true,
    ],
    ["Someone here has looked", decided ? "You, just now" : "Not yet", Boolean(decided)],
  ];

  return (
    <AdminFrame
      goTo={goTo}
      here="Shops waiting on you"
      title="Shops waiting on you"
      lead="Two have sent everything. Nothing is offered to a reader until you say so."
    >
      <div className="mt-6 flex flex-wrap items-start gap-5">
        <section
          className={`${A_CARD} min-w-0 flex-[999_1_420px] p-5`}
          aria-label="The shop under review"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-ui text-[17px] font-semibold text-office-ink">iPrints</h2>
              <p className="mt-1 font-ui text-[13px] text-office-muted">
                Yaba, Lagos · sent 2 days ago · invited by you
              </p>
            </div>
            {decided ? (
              <State tone="good">Approved</State>
            ) : (
              <State tone="warn">Waiting 2 days</State>
            )}
          </div>

          <div className="mt-4 border-t border-office-line pt-4">
            <h3 className="mb-3 font-ui text-sm font-semibold text-office-ink">The checks</h3>
            {checks.map(([name, detail, ok]) => (
              <div key={name} className="flex items-start gap-3 border-t border-office-line py-3 first:border-t-0 first:pt-0">
                <span
                  className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${
                    ok ? "bg-studio-good" : "border border-studio-edge bg-white"
                  }`}
                >
                  {ok && <Tick tone="#ffffff" size={12} weight={3} />}
                </span>
                <div className="min-w-0">
                  <p className="font-ui text-sm text-office-body">{name}</p>
                  <p className="mt-0.5 font-ui text-xs tabular-nums text-office-muted">{detail}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-office-line pt-4">
            <h3 className="mb-2.5 font-ui text-sm font-semibold text-office-ink">
              Certificate of incorporation
            </h3>
            <div className="flex gap-2.5">
              <div
                className="h-24 w-20 rounded-lg border border-office-line bg-studio-shelf"
                aria-hidden="true"
              />
              <p className="min-w-0 font-ui text-[13px] leading-relaxed text-office-muted">
                Readable. The number and the name both match what they typed, which is the only
                thing this check is for.
              </p>
            </div>
          </div>

          {!decided && (
            <div className="mt-5 flex flex-wrap gap-3 border-t border-office-line pt-4">
              <button type="button" className={A_BTN} onClick={() => set({ reviewed: true })}>
                Approve and go live
              </button>
              <button type="button" className={A_BTN_QUIET}>
                Ask them a question
              </button>
              <button
                type="button"
                className="inline-flex min-h-[40px] items-center rounded-lg px-4 font-ui text-sm font-medium text-office-muted hover:text-studio-bad"
              >
                Turn them down
              </button>
            </div>
          )}
          {decided && (
            <div className="mt-5 border-t border-office-line pt-4">
              <p className="font-ui text-[13px] text-office-body">
                Live. They can be picked by readers in Nigeria from now, up to their own weekly
                cap of 12.
              </p>
              <button type="button" className={`${A_BTN} mt-3`} onClick={next}>
                Next shop
              </button>
            </div>
          )}
        </section>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <section className={`${A_CARD} p-5`} aria-label="What they can print">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">
              What they say they can do
            </h2>
            <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-body">
              Three formats: US comic, trade paperback, A5. Mono and full colour. 8 to 320 pages,
              saddle and perfect. Two days to print one copy, Monday to Saturday.
            </p>
            <p className="mt-2.5 font-ui text-xs leading-relaxed text-office-muted">
              Konica AccurioPress C4070 ×2, Heidelberg SM 52, Horizon stitcher, perfect binder to
              50mm. No foil or spot UV.
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="What they charge">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">What they charge</h2>
            <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-body">
              ₦18 a mono page, ₦55 colour, ₦400 saddle, ₦900 perfect, ₦250 packing.
            </p>
            <p className="mt-2.5 font-ui text-xs leading-relaxed text-office-muted">
              Near the middle of the three Lagos shops. Nothing here needs your approval: a reader
              sees it beside the others and picks.
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="Still waiting">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">Also waiting</h2>
            <button
              type="button"
              onClick={() => goTo("Presses")}
              className="mt-2 w-full rounded-[10px] border border-office-line px-3.5 py-3 text-left transition-colors hover:bg-office-paper"
            >
              <p className="font-ui text-sm font-medium text-office-ink">Kano Press</p>
              <p className="mt-0.5 font-ui text-xs text-office-muted">
                Kano, NG · sent 5 hours ago · no certificate yet
              </p>
            </button>
          </section>
        </div>
      </div>
    </AdminFrame>
  );
}

// ---- Added once the other three flows existed ----
//
// What the admin has to do is decided by what everybody else can now do.
// Presses price themselves, pause themselves and carry ratings; creators
// are paid as people or as companies; readers pick a press and rate it.
// None of that was true when this screen set was first drawn.

// What needs you today, and nothing else. Every row has somebody waiting
// at the end of it.
export function Overview({ goTo }) {
  const needs = [
    ["The UK cannot print anything", "Its only press paused on Friday. 2 orders have come in since.", "Can we actually print?", true],
    ["1 rights complaint is open", "Atlas Veyron, down 2 days, creator has not answered.", "A rights complaint", true],
    ["2 orders have gone wrong", "One handed back, one taken then paused.", "Orders that went wrong", true],
    ["1 press is waiting on review", "iPrints, sent two days ago.", "Shops waiting on you", true],
    ["1 damage claim is open", "A reader in Leeds, six hours.", "A damage claim", true],
    ["2 reviews need a decision", "One is about the writing, not the printing.", "A review that needs you", false],
    ["₦66,900 is due out", "Two payouts past their window.", "Payouts", false],
    ["1 creator has no bank account", "Ada Nwosu, ₦8,200 owed and nowhere to send it.", "Creators selling", false],
  ];

  return (
    <AdminFrame
      goTo={goTo}
      here="Overview"
      title="Distribution"
      lead="What is waiting on you, and what is simply running."
    >
      <section aria-label="Today" className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Figure label="Gone wrong" value="2" note="Handed back, or nobody started" urgent />
        <Figure label="Being printed" value="4" />
        <Figure label="With couriers" value="3" />
        <Figure label="Claims open" value="1" note="A reader is waiting" urgent />
      </section>

      <section aria-label="Waiting" className="mt-4 grid gap-4 sm:grid-cols-3">
        <Figure label="Readers waiting" value="100" note="74 of them in 3 cities we cannot reach" />
        <Figure label="Refunded this month" value="₦26,964" note="Out of your own pocket" urgent />
        <Figure label="Countries at risk" value="1" note="Selling with nobody free to print" urgent />
      </section>

      <section aria-label="Needs you" className={`${A_CARD} mt-5 overflow-hidden`}>
        <div className="border-b border-office-line px-5 py-4">
          <h2 className="font-ui text-base font-semibold text-office-ink">Needs you</h2>
          <p className="mt-1 font-ui text-[13px] text-office-muted">
            In the order somebody has been waiting longest.
          </p>
        </div>
        {needs.map(([what, why, to, urgent]) => (
          <button
            key={what}
            type="button"
            onClick={() => goTo(to)}
            className="flex w-full items-center gap-4 border-b border-office-line px-5 py-4 text-left transition-colors last:border-b-0 hover:bg-office-paper"
          >
            <span
              className={`size-2 shrink-0 rounded-full ${urgent ? "bg-studio-warn" : "bg-office-line"}`}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span className="block font-ui text-sm font-medium text-office-ink">{what}</span>
              <span className="block font-ui text-xs text-office-muted">{why}</span>
            </span>
            <span aria-hidden="true" className="text-office-muted">
              &rarr;
            </span>
          </button>
        ))}
      </section>

      <section aria-label="Running" className="mt-5 grid gap-4 sm:grid-cols-3">
        <Figure label="Presses live" value="3" note="One paused, one in review" />
        <Figure label="Books on sale" value="14" note="Across 6 creators" />
        <Figure label="Sold this month" value="18" note="₦182,400 through the till" />
      </section>
    </AdminFrame>
  );
}

// The two things genuinely yours to set, now that presses price
// themselves: where we sell, and what we suggest they charge there.
export function Countries({ next, goTo, demo, set }) {
  const [share, setShare] = useState(demo.share ?? 10);

  const places = [
    ["Nigeria", "NGN · Paystack", "3 presses", "₦1,500 to Lagos", true],
    ["United Kingdom", "GBP · Stripe", "1 press", "£2.90", true],
    ["Ghana", "GHS · Paystack", "No press yet", "Not set", false],
    ["Kenya", "KES · Paystack", "No press yet", "Not set", false],
  ];

  return (
    <AdminFrame
      goTo={goTo}
      here="Where we sell"
      title="Where we sell"
      lead="A country opens when a press there is live and a courier rate exists."
    >
      <section aria-label="Countries" className={`${A_CARD} mt-6 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr>
                {["Country", "Money", "Presses", "Delivery", "Open"].map((head) => (
                  <th key={head} scope="col" className={A_TH}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {places.map(([name, money, presses, delivery, open]) => (
                <tr key={name}>
                  <td className={`${A_TD} font-medium text-office-ink`}>{name}</td>
                  <td className={A_TD}>{money}</td>
                  <td className={A_TD}>{presses}</td>
                  <td className={`${A_TD} tabular-nums`}>{delivery}</td>
                  <td className={A_TD}>
                    {open ? (
                      <State tone="good">Selling</State>
                    ) : (
                      <span className="font-ui text-[13px] text-office-muted">
                        Readers join a waiting list
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-start gap-5">
        <section className={`${A_CARD} min-w-0 flex-[999_1_400px] p-5`} aria-label="Base prices">
          <h2 className="font-ui text-base font-semibold text-office-ink">
            What we suggest a press charges
          </h2>
          <p className="mb-4 mt-1 font-ui text-[13px] leading-relaxed text-office-muted">
            Filled in for them when they set up, and they type over it freely. A guide, not a
            floor: paper costs differently in Lagos and in Kano, and we would rather have a real
            price than a tidy one.
          </p>
          <div className="flex flex-wrap gap-4">
            {[
              ["b-mono", "Mono, per page", "18"],
              ["b-colour", "Colour, per page", "55"],
              ["b-saddle", "Saddle stitch", "400"],
              ["b-perfect", "Perfect bound", "900"],
            ].map(([id, label, value]) => (
              <div key={id} className="min-w-0 flex-[1_1_160px]">
                <label className={LABEL} htmlFor={id}>
                  {label}
                </label>
                <input id={id} className={`${FIELD} text-right tabular-nums`} defaultValue={value} />
              </div>
            ))}
          </div>
          <p className="mt-3 font-ui text-xs text-office-muted">
            Nigeria. Roughly ₦2,000 for a ten page mono booklet, bound and packed.
          </p>
          <button type="button" className={`${A_BTN} mt-4`} onClick={next}>
            Save the guide
          </button>
        </section>

        <section className={`${A_CARD} min-w-0 flex-[1_1_260px] p-5`} aria-label="Our share">
          <h2 className="font-ui text-base font-semibold text-office-ink">Our share</h2>
          <p className="mb-3.5 mt-1 font-ui text-[13px] leading-relaxed text-office-muted">
            A share of what the creator keeps, not of the whole order. A press charging more does
            not earn us more.
          </p>
          <label className={LABEL} htmlFor="ad-share">
            Share of the creator&rsquo;s take
          </label>
          <div className="flex items-center gap-2">
            <input
              id="ad-share"
              type="number"
              className={`${FIELD} w-24 text-right tabular-nums`}
              value={share}
              onChange={(event) => {
                const value = Number(event.target.value) || 0;
                setShare(value);
                set({ share: value });
              }}
            />
            <span className="font-ui text-sm text-office-muted">%</span>
          </div>
          <p className="mt-3 font-ui text-xs leading-relaxed text-office-muted">
            At {share}%, a creator keeping ₦4,100 earns us{" "}
            <strong className="tabular-nums text-office-ink">
              ₦{Math.round(4100 * (share / 100)).toLocaleString()}
            </strong>{" "}
            a copy.
          </p>
        </section>
      </div>
    </AdminFrame>
  );
}

// Creators, which this screen set never knew about: presses were the
// only party in it, and creators are the ones with the books.
export function Creators({ next, goTo }) {
  const people = [
    ["Ola Oriola", "@Vtgshadowscribe", "3 books", "7 orders", "₦28,700", "Due now", "good"],
    ["Tunde Bakare", "@tundedraws", "2 books", "4 orders", "₦14,400", "Held", "warn"],
    ["Ada Nwosu", "@adanwosu", "1 book", "2 orders", "₦8,200", "No bank account", "bad"],
    ["Chidi Eze", "@chidi", "1 book", "No orders", "None", "Nothing on sale yet", "muted"],
  ];

  return (
    <AdminFrame
      goTo={goTo}
      here="Creators selling"
      title="Creators selling"
      lead="Who has books up, what they have sold, and whether we can actually pay them."
    >
      <section aria-label="Creators" className={`${A_CARD} mt-6 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] border-collapse">
            <thead>
              <tr>
                {["Creator", "Page", "Books", "Sold", "Owed", "State", "Action"].map((head, at) => (
                  <th key={head} scope="col" className={`${A_TH} ${at === 4 ? NUM : ""}`}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {people.map(([name, handle, books, sold, owed, state, tone]) => (
                <tr key={handle}>
                  <td className={`${A_TD} font-medium text-office-ink`}>{name}</td>
                  <td className={`${A_TD} text-office-muted`}>{handle}</td>
                  <td className={A_TD}>{books}</td>
                  <td className={A_TD}>{sold}</td>
                  <td className={`${A_TD} ${NUM} font-semibold text-office-ink`}>{owed}</td>
                  <td className={A_TD}>
                    {tone === "muted" ? (
                      <span className="font-ui text-[13px] text-office-muted">{state}</span>
                    ) : (
                      <State tone={tone}>{state}</State>
                    )}
                  </td>
                  <td className={A_TD}>
                    <button
                      type="button"
                      onClick={tone === "bad" ? () => goTo("Payouts") : next}
                      className={tone === "bad" ? A_BTN : A_BTN_QUIET}
                    >
                      {tone === "bad" ? "Chase it" : "Open"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-start gap-5">
        <section className={`${A_CARD} min-w-0 flex-[999_1_360px] p-5`} aria-label="No approving">
          <h2 className="font-ui text-base font-semibold text-office-ink">
            There is no approving here
          </h2>
          <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-muted">
            Anybody signed up on VantaOrigin opens Creator Studio and lists a book. No invitation,
            no review. What stops a bad listing is the rights warranty they sign and the file
            checks before it can go on sale, not a queue on your desk.
          </p>
          <p className="mt-2.5 font-ui text-[13px] leading-relaxed text-office-muted">
            Presses are the other way round, because they handle strangers&rsquo; addresses and
            our money.
          </p>
        </section>

        <section className={`${A_CARD} min-w-0 flex-[1_1_280px] p-5`} aria-label="Blocked">
          <h2 className="flex items-center gap-2 font-ui text-base font-semibold text-studio-bad">
            <Warn tone="#b91c1c" size={16} />
            One is unpayable
          </h2>
          <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-body">
            Ada Nwosu has sold two copies and given no bank account. The money is hers and sitting
            here.
          </p>
          <button
            type="button"
            className={`${A_BTN_QUIET} mt-3 w-full`}
            onClick={() => goTo("Payouts")}
          >
            See everything blocked
          </button>
        </section>
      </div>
    </AdminFrame>
  );
}

// ---- Added once the other three flows were real ----
//
// Six screens, and every one of them exists because another flow already
// promised it. The creator warrants the rights, so a complaint has to
// land somewhere. Readers out of range join a waiting list, so somebody
// has to read it. Readers rate presses, so a bad review has to be
// actionable. A press could be let in and never put out.

// 10. A rights complaint. The book is already down: you said down first,
// which is the safer side legally and the harsher one for the creator,
// so the screen has to be honest that it has already acted.
export function Rights({ next, back, goTo, demo, set }) {
  const choices = [
    ["Leave it down", "The listing stays off sale. Tell both of them why, in a line each can read."],
    ["Put it back up", "The complaint does not hold. The claimant is told, and the creator gets the days back."],
    ["Wait for the creator", "Another 7 days. It stays down while you wait, and the claimant is told that too."],
  ];
  const picked = demo.rights ?? "Wait for the creator";

  return (
    <AdminFrame
      goTo={goTo}
      here="Rights complaints"
      title="A rights complaint"
      lead="RC-204 · Atlas Veyron · raised 2 days ago by Marcus Ibe"
    >
      <section
        className={`${A_CARD} mt-6 border-studio-note-line bg-studio-note-soft p-4`}
        aria-label="Already down"
      >
        <p className="flex items-center gap-2 font-ui text-sm font-semibold text-studio-note-ink">
          <Warn tone="currentColor" size={16} />
          This book came off sale the moment the complaint arrived
        </p>
        <p className="mt-1.5 font-ui text-[13px] leading-relaxed text-studio-note-ink">
          Nobody can buy it and the creator has been told why. Two orders placed before it came
          down are still being printed, because the copies are already paid for and on a press.
        </p>
      </section>

      <div className="mt-5 flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-4">
          <section className={`${A_CARD} p-5`} aria-label="The complaint">
            <h2 className="font-ui text-base font-semibold text-office-ink">What they claim</h2>
            <blockquote className="mt-3 border-l-[3px] border-studio-note-line bg-studio-note-soft px-4 py-3 font-ui text-sm leading-relaxed text-studio-note-ink">
              The cover art on this book is mine. I drew it in 2023 and it is on my own page,
              posted a year before this listing went up. I have never licensed it to anybody.
            </blockquote>
            <h3 className="mb-2.5 mt-4 font-ui text-[13px] font-semibold text-office-ink">
              What they sent
            </h3>
            <div className="flex gap-2.5">
              {[0, 1].map((n) => (
                <div
                  key={n}
                  className="h-20 w-24 rounded-lg border border-office-line bg-studio-shelf"
                  aria-hidden="true"
                />
              ))}
            </div>
            <p className="mt-2.5 font-ui text-xs text-office-muted">
              Two dated screenshots. You are not judging who owns it, only whether this is serious
              enough to stay down while they settle it between themselves.
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="What the creator warranted">
            <h2 className="font-ui text-base font-semibold text-office-ink">
              What the creator agreed to
            </h2>
            <p className="mt-2.5 font-ui text-sm leading-relaxed text-office-body">
              On 4 November, listing this book, Ola Oriola ticked:{" "}
              <em className="text-office-ink">
                this work is mine to sell, including the cover, and I will cover any claim against
                it.
              </em>
            </p>
            <p className="mt-2.5 font-ui text-xs leading-relaxed text-office-muted">
              That warranty is why there is no approval queue on listings. It only means anything
              if a complaint actually reaches a person.
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="The creator's answer">
            <h2 className="font-ui text-base font-semibold text-office-ink">
              The creator has not answered yet
            </h2>
            <p className="mt-2 font-ui text-sm leading-relaxed text-office-body">
              Asked 2 days ago, 5 days left. They have opened the message.
            </p>
            <button
              type="button"
              onClick={() => set({ chased: true })}
              disabled={Boolean(demo.chased)}
              className={`${A_BTN_QUIET} mt-3.5`}
            >
              {demo.chased ? "Reminder sent just now" : "Chase them"}
            </button>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="Decide">
            <h2 className="font-ui text-base font-semibold text-office-ink">What happens now</h2>
            <div
              role="radiogroup"
              aria-label="What happens now"
              className="mt-3.5 flex flex-col gap-2.5"
            >
              {choices.map(([name, note]) => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={name === picked}
                  onClick={() => set({ rights: name })}
                  className={`w-full rounded-[10px] border px-4 py-3 text-left transition-colors ${
                    name === picked
                      ? "border-studio-brand bg-night-picked outline outline-1 outline-studio-brand"
                      : "border-studio-edge bg-white hover:bg-office-paper"
                  }`}
                >
                  <p className="font-ui text-sm font-medium text-office-ink">{name}</p>
                  <p className="mt-0.5 font-ui text-xs leading-relaxed text-office-muted">{note}</p>
                </button>
              ))}
            </div>
            <button type="button" onClick={next} className={`${A_BTN} mt-4`}>
              Decide and tell them both
            </button>
          </section>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <section className={`${A_CARD} p-5`} aria-label="The book">
            <h2 className="mb-2.5 font-ui text-[15px] font-semibold text-office-ink">The book</h2>
            <div className="mb-3 h-28 w-20 rounded-lg border border-office-line bg-studio-shelf" aria-hidden="true" />
            <p className="font-ui text-sm leading-relaxed">
              Atlas Veyron · 6 × 9in · 180 pages
              <br />
              On sale since 4 November
              <br />
              <span className="tabular-nums">9 copies</span> sold
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="Money held">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">Earnings held</h2>
            <p className="mt-2 font-ui text-sm leading-relaxed">
              <strong className="tabular-nums text-office-ink">₦36,900</strong> of Ola&rsquo;s is
              frozen until this is settled.
            </p>
            <p className="mt-2.5 font-ui text-xs leading-relaxed text-office-muted">
              The presses are still paid. They printed what they were sent, and whose art it is was
              never their question.
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="This creator">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">
              This creator&rsquo;s record
            </h2>
            <p className="mt-2 font-ui text-sm leading-relaxed">
              Ola Oriola: 3 books, 7 orders, no complaints before this one.
            </p>
            <button
              type="button"
              onClick={() => goTo("Creators selling")}
              className={`${A_BTN_QUIET} mt-3 w-full`}
            >
              Open their account
            </button>
          </section>
        </div>
      </div>
    </AdminFrame>
  );
}

// 11. Money back, outside a claim. The damage claim already had refunds
// in it; this is the order that never printed, the press that went quiet,
// the duplicate charge. You said we absorb it, so the screen's job is to
// show what that actually costs before you press the button.
export function Refund({ next, back, goTo, demo, set }) {
  const reasons = [
    ["The order never printed", "No press took it inside the window and the reader gave up waiting."],
    ["A press went quiet", "Accepted, then nothing. The reader has been waiting 11 days."],
    ["Charged twice", "Two identical orders, one minute apart. One is being printed."],
    ["The reader changed their mind", "Before any press accepted it. Nothing has been spent yet."],
  ];
  const picked = demo.why ?? "A press went quiet";
  // Only one of the four means somebody has already spent money on this
  // order. The other three are refunds before any press touched it, and
  // the gap between them is the whole point of this screen: refunding
  // early costs you the card fee, refunding late costs you nearly all of
  // it, and the figure is the only thing that makes that real.
  const spent = picked === "A press went quiet";

  const parties = spent
    ? [
        ["Printfactory", "₦3,200", "Keeps it. Paper and plates are already bought."],
        ["The courier", "₦1,500", "Keeps it. The label was bought when the job was accepted."],
        ["Ola Oriola", "₦4,100", "Keeps it. Their book was fine and their work is done."],
        ["Our share", "₦410", "Gone, and the rest comes out of us on top."],
      ]
    : [
        ["Printfactory", "Nothing", "No press ever accepted it, so nothing was printed."],
        ["The courier", "Nothing", "No label was bought."],
        ["Ola Oriola", "Nothing yet", "A creator's share is held until the delivery window passes."],
        ["Our share", "₦410", "Gone with the rest of it."],
      ];
  const cost = spent ? "₦8,941" : "₦141";

  return (
    <AdminFrame
      goTo={goTo}
      here="Refunds"
      title="Money back"
      lead="VO-1044 · Atlas Veyron · Ikeja, Lagos · paid 11 days ago"
    >
      <div className="mt-6 flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-4">
          <section className={`${A_CARD} p-5`} aria-label="Why">
            <h2 className="font-ui text-base font-semibold text-office-ink">Why they are owed it</h2>
            <p className="mb-3.5 mt-1 font-ui text-[13px] leading-relaxed text-office-muted">
              A damage claim has its own screen, because there a book exists and the question is
              what to do about it. Here there is no book.
            </p>
            <div role="radiogroup" aria-label="Why they are owed it" className="flex flex-col gap-2.5">
              {reasons.map(([name, note]) => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={name === picked}
                  onClick={() => set({ why: name })}
                  className={`w-full rounded-[10px] border px-4 py-3 text-left transition-colors ${
                    name === picked
                      ? "border-studio-brand bg-night-picked outline outline-1 outline-studio-brand"
                      : "border-studio-edge bg-white hover:bg-office-paper"
                  }`}
                >
                  <p className="font-ui text-sm font-medium text-office-ink">{name}</p>
                  <p className="mt-0.5 font-ui text-xs leading-relaxed text-office-muted">{note}</p>
                </button>
              ))}
            </div>
          </section>

          <section className={`${A_CARD} overflow-hidden`} aria-label="Who keeps what">
            <div className="border-b border-office-line px-5 py-4">
              <h2 className="font-ui text-base font-semibold text-office-ink">Who keeps what</h2>
              <p className="mt-1 font-ui text-[13px] text-office-muted">
                Nobody hands money back. They did the work they were paid for.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse">
                <tbody>
                  {parties.map(([who, amount, note]) => (
                    <tr key={who}>
                      <td className={`${A_TD} font-medium text-office-ink`}>{who}</td>
                      <td className={`${A_TD} ${NUM} font-semibold text-office-ink`}>{amount}</td>
                      <td className={`${A_TD} text-office-muted`}>{note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="Send it">
            <label className={LABEL} htmlFor="refund-note">
              A line for the reader
            </label>
            <textarea
              id="refund-note"
              rows={3}
              className={`${FIELD} resize-y py-3`}
              defaultValue="Sorry. The print shop took your order and then stopped answering, and eleven days is far too long to leave you waiting. Your money is on its way back, in full."
            />
            <button type="button" onClick={next} className={`${A_BTN} mt-4`}>
              Refund ₦9,351 to the reader
            </button>
            <p className="mt-2.5 font-ui text-xs text-office-muted">
              Paystack returns it to the card they paid with. It lands in 3 to 5 working days, and
              there is no undoing it once it goes.
            </p>
          </section>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <section
            className={`${A_CARD} border-studio-note-line bg-studio-note-soft p-5`}
            aria-label="What it costs you"
          >
            <h2 className="font-ui text-[15px] font-semibold text-studio-note-ink">
              What this costs you
            </h2>
            <p className="mt-2.5 font-ui text-[30px] font-semibold leading-none tabular-nums text-office-ink">
              {cost}
            </p>
            {spent ? (
              <>
                <p className="mt-2.5 font-ui text-[13px] leading-relaxed text-studio-note-ink">
                  The reader gets <span className="tabular-nums">₦9,351</span> back. You are
                  holding <span className="tabular-nums">₦410</span> of it. The rest has already
                  gone to the other three and none of it is coming back.
                </p>
                <p className="mt-2.5 font-ui text-xs leading-relaxed text-studio-note-ink">
                  Paystack keeps its <span className="tabular-nums">₦141</span> either way. A
                  refunded order still cost you the fee on taking the money.
                </p>
              </>
            ) : (
              <>
                <p className="mt-2.5 font-ui text-[13px] leading-relaxed text-studio-note-ink">
                  The reader gets <span className="tabular-nums">₦9,351</span> back, and you are
                  still holding <span className="tabular-nums">₦9,210</span> of it. Nobody had been
                  paid yet, so there is nothing to claw back from anybody.
                </p>
                <p className="mt-2.5 font-ui text-xs leading-relaxed text-studio-note-ink">
                  The <span className="tabular-nums">₦141</span> is Paystack&rsquo;s fee on taking
                  the money. They keep it whether or not you give the money back, and it is the
                  whole of what this one costs you.
                </p>
              </>
            )}
          </section>

          <section className={`${A_CARD} p-5`} aria-label="This press">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">
              The press this went to
            </h2>
            <p className="mt-2 font-ui text-sm leading-relaxed">
              Printfactory, Anthony. Third job this month that went quiet.
            </p>
            <button
              type="button"
              onClick={() => goTo("Stopping a press")}
              className={`${A_BTN_QUIET} mt-3 w-full`}
            >
              Look at stopping them
            </button>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="This month">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">Refunds this month</h2>
            <p className="mt-2 font-ui text-sm leading-relaxed">
              4 orders, <strong className="tabular-nums text-office-ink">₦26,964</strong> out of
              your own pocket.
            </p>
            <p className="mt-2.5 font-ui text-xs leading-relaxed text-office-muted">
              Three of the four were one press, and those three are ₦26,823 of it. The fourth was
              caught before anybody started and cost ₦141. That is a pattern, not bad luck.
            </p>
          </section>
        </div>
      </div>
    </AdminFrame>
  );
}

// 12. A review that needs you. You said hide only, never delete, and the
// reader's name stays visible. So the screen never offers a delete, and
// the name is shown on the review itself rather than tucked away.
export function Reviews({ next, back, goTo, demo, set }) {
  const flagged = [
    {
      id: "RV-88",
      who: "Tola A.",
      press: "Printfactory, Anthony",
      record: "4.8 across 92 reviews. 2 hidden this year, both about the writing.",
      stars: 1,
      why: "About the book, not the printing",
      body: "The story goes nowhere and the ending made no sense to me. Would not recommend this one.",
      leave: "It stands. A reader is entitled to think that, and a one star is a one star.",
      hide: "It comes off Printfactory's page and out of their score. They printed the book, they did not write it.",
      advice: "Hide it",
      note: "This rating is about the writing rather than the printing, so it has been hidden from the press's score. Nothing has been deleted.",
    },
    {
      id: "RV-91",
      who: "Chinedu O.",
      press: "Lagos Press Co",
      record: "4.3 across 41 reviews. Paused until Monday.",
      stars: 1,
      why: "Reported by the press",
      body: "Took nine days and the cover came scuffed. They did send a replacement without arguing.",
      leave: "It stands. Nine days and a scuffed cover are about the printing, which is exactly what this score is for.",
      hide: "It comes off their page and out of their score, and they are told why.",
      advice: "Leave it",
      note: "This one stands. Nine days and a scuffed cover are about the printing, and the replacement you sent does not undo the wait. Your reply is underneath it, which is the right answer here.",
    },
  ];
  const picked = demo.review ?? "RV-88";
  const row = flagged.find((r) => r.id === picked) ?? flagged[0];
  // Kept per review, or deciding one would silently decide the other.
  const vkey = `verdict-${row.id}`;
  const outcome = demo[vkey] ?? row.advice;

  return (
    <AdminFrame
      goTo={goTo}
      here="Reviews"
      title="A review that needs you"
      lead="Two of 139 reviews this month. The rest needed nobody."
    >
      <div className="mt-6 flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-4">
          <section className={`${A_CARD} overflow-hidden`} aria-label="Flagged">
            <div className="border-b border-office-line px-5 py-4">
              <h2 className="font-ui text-base font-semibold text-office-ink">Waiting on you</h2>
            </div>
            {flagged.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => set({ review: r.id })}
                className={`flex w-full items-center gap-4 border-b border-office-line px-5 py-4 text-left transition-colors last:border-b-0 ${
                  r.id === picked ? "bg-night-picked" : "hover:bg-office-paper"
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-ui text-sm font-medium text-office-ink">
                    {r.who} on {r.press}
                  </span>
                  <span className="block font-ui text-xs text-office-muted">{r.why}</span>
                </span>
                <State tone="bad">{r.stars} star</State>
              </button>
            ))}
          </section>

          <section className={`${A_CARD} p-5`} aria-label="The review">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-ui text-base font-semibold text-office-ink">
                {row.who} on {row.press}
              </h2>
              <span className="font-ui text-[13px] text-office-muted">{row.id}</span>
            </div>
            <blockquote className="mt-3 border-l-[3px] border-studio-note-line bg-studio-note-soft px-4 py-3 font-ui text-sm leading-relaxed text-studio-note-ink">
              {row.body}
            </blockquote>
            <p className="mt-3 font-ui text-[13px] leading-relaxed text-office-muted">
              Verified: {row.who} ordered from {row.press} on 9 November and the copy was
              delivered. Only a reader who received a book can rate the press that printed it.
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="Decide">
            <h2 className="font-ui text-base font-semibold text-office-ink">What happens to it</h2>
            <div role="radiogroup" aria-label="What happens to it" className="mt-3.5 flex flex-col gap-2.5">
              {[
                ["Leave it", row.leave],
                ["Hide it", `${row.hide} It is not deleted, and both of them are told why.`],
              ].map(([name, note]) => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={name === outcome}
                  onClick={() => set({ [vkey]: name })}
                  className={`w-full rounded-[10px] border px-4 py-3 text-left transition-colors ${
                    name === outcome
                      ? "border-studio-brand bg-night-picked outline outline-1 outline-studio-brand"
                      : "border-studio-edge bg-white hover:bg-office-paper"
                  }`}
                >
                  <p className="font-ui text-sm font-medium text-office-ink">{name}</p>
                  <p className="mt-0.5 font-ui text-xs leading-relaxed text-office-muted">{note}</p>
                </button>
              ))}
            </div>
            <div className="mt-4">
              <label className={LABEL} htmlFor="rv-why">
                Why, for both of them
              </label>
              <textarea
                key={row.id}
                id="rv-why"
                rows={3}
                className={`${FIELD} resize-y py-3`}
                defaultValue={row.note}
              />
            </div>
            <button type="button" onClick={next} className={`${A_BTN} mt-4`}>
              Apply and tell them
            </button>
          </section>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <section className={`${A_CARD} p-5`} aria-label="The rule">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">
              A score about printing
            </h2>
            <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-body">
              A reader rates the paper, the binding and how long it took. Not the book. A creator
              choosing a press should not be reading other people&rsquo;s opinions of the writing,
              and a press should not be marked down for a story they only printed.
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="Nothing is deleted">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">
              Nothing is ever deleted
            </h2>
            <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-body">
              Hiding keeps the record, and the name on it stays. A press can see who said it and
              answer them, which is the thing that keeps both sides honest.
            </p>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="This press">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">
              {row.press}
            </h2>
            <p className="mt-2 font-ui text-sm leading-relaxed">{row.record}</p>
            <button
              type="button"
              onClick={() => goTo("Presses")}
              className={`${A_BTN_QUIET} mt-3 w-full`}
            >
              Open the press
            </button>
          </section>
        </div>
      </div>
    </AdminFrame>
  );
}

// 13. Readers waiting. "Where we sell" has been telling you that readers
// out of range join a waiting list since the day it was drawn, and there
// has never been anywhere to read it. This is that list, sorted by the
// only thing that matters about it, which is where to go next.
export function Waiting({ next, goTo }) {
  const places = [
    ["Abuja", "Nigeria", "34", "6 weeks", "A press 2km away is registered but has not finished setting up", "chase"],
    ["Accra", "Ghana", "28", "9 weeks", "Country is closed. No press, no courier rate.", "open"],
    ["Port Harcourt", "Nigeria", "19", "3 weeks", "In range of Lagos, but delivery is ₦4,200 and they all stopped at the total", "none"],
    ["Nairobi", "Kenya", "12", "11 weeks", "Country is closed. No press, no courier rate.", "open"],
    ["Manchester", "United Kingdom", "7", "2 weeks", "Leeds Print Co covers this. They joined before it did.", "none"],
  ];

  return (
    <AdminFrame
      goTo={goTo}
      here="Readers waiting"
      title="Readers waiting"
      lead="100 people have asked to be told when you reach them. This is where they are."
    >
      <section aria-label="Totals" className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Figure label="Waiting" value="100" note="Across 5 cities" />
        <Figure label="Longest wait" value="11 weeks" note="Nairobi" urgent />
        <Figure label="One press away" value="34" note="Abuja, and it is nearly set up" urgent />
        <Figure label="Joined this week" value="9" />
      </section>

      <section aria-label="Where they are" className={`${A_CARD} mt-5 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse">
            <thead>
              <tr>
                {["City", "Country", "Waiting", "Longest", "Why they cannot buy", "Next"].map((head, at) => (
                  <th key={head} scope="col" className={`${A_TH} ${at === 2 ? NUM : ""}`}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {places.map(([city, country, count, longest, why, action]) => (
                <tr key={city}>
                  <td className={`${A_TD} font-medium text-office-ink`}>{city}</td>
                  <td className={A_TD}>{country}</td>
                  <td className={`${A_TD} ${NUM} font-semibold text-office-ink`}>{count}</td>
                  <td className={A_TD}>{longest}</td>
                  <td className={`${A_TD} text-office-muted`}>{why}</td>
                  <td className={A_TD}>
                    {action === "chase" ? (
                      <button type="button" onClick={() => goTo("Shops waiting on you")} className={A_BTN}>
                        Chase the press
                      </button>
                    ) : action === "open" ? (
                      <button type="button" onClick={() => goTo("Presses")} className={A_BTN_QUIET}>
                        Invite a press
                      </button>
                    ) : (
                      <span className="font-ui text-[13px] text-office-muted">Nothing to do</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-start gap-5">
        <section className={`${A_CARD} min-w-0 flex-[999_1_380px] p-5`} aria-label="What this is for">
          <h2 className="font-ui text-base font-semibold text-office-ink">
            This list is the only honest signal you have
          </h2>
          <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-muted">
            Everywhere else tells you about orders that happened. This tells you about the ones
            that could not. Abuja is 34 people and one press that has not finished its setup,
            which is a single email, not a market to enter.
          </p>
          <p className="mt-2.5 font-ui text-[13px] leading-relaxed text-office-muted">
            Port Harcourt is the awkward one. They can buy. They looked at ₦4,200 of delivery from
            Lagos and stopped, so it is a courier problem wearing a coverage problem&rsquo;s coat.
          </p>
        </section>

        <section className={`${A_CARD} min-w-0 flex-[1_1_280px] p-5`} aria-label="Telling them">
          <h2 className="font-ui text-base font-semibold text-office-ink">When you open a city</h2>
          <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-muted">
            Everybody waiting there is emailed once, with the book they were looking at when they
            joined. One email, not a list they have to go hunting through.
          </p>
          <p className="mt-2.5 font-ui text-[13px] leading-relaxed text-office-muted">
            Nobody is emailed twice, and somebody who joined for a book that has since come off
            sale is left alone rather than sent to a dead page.
          </p>
        </section>
      </div>
    </AdminFrame>
  );
}

// 14. Can we actually print. Presses pause themselves and set their own
// capacity, which is right, and the consequence is that a country can
// quietly end up with nobody able to take a job while the shop front
// carries on selling. Nothing anywhere was watching for that.
export function Coverage({ next, goTo }) {
  const countries = [
    ["United Kingdom", "0", "1", "0", "Nobody can take a job right now", "bad"],
    ["Nigeria", "1", "1", "1", "1 press free, 4 of 12 jobs this week", "warn"],
    ["Ghana", "0", "0", "0", "Closed. Readers join the waiting list.", "muted"],
    ["Kenya", "0", "0", "0", "Closed. Readers join the waiting list.", "muted"],
  ];

  return (
    <AdminFrame
      goTo={goTo}
      here="Coverage"
      title="Can we actually print?"
      lead="Presses pause themselves. This is what that adds up to."
    >
      <section
        className={`${A_CARD} mt-6 border-studio-note-line bg-studio-note-soft p-4`}
        aria-label="At risk"
      >
        <p className="flex items-center gap-2 font-ui text-sm font-semibold text-studio-note-ink">
          <Warn tone="currentColor" size={16} />
          The United Kingdom is selling books nobody can print
        </p>
        <p className="mt-1.5 font-ui text-[13px] leading-relaxed text-studio-note-ink">
          Leeds Print Co paused on Friday for a press repair and they are the only shop there.
          Nothing can route to the UK until they come back or a second shop joins.
        </p>
        <div className="mt-3 flex flex-wrap gap-2.5">
          <button type="button" onClick={() => goTo("Presses")} className={A_BTN}>
            Find a second press in Leeds
          </button>
          <button type="button" onClick={() => goTo("Orders that went wrong")} className={A_BTN_QUIET}>
            Open the fulfilment queue
          </button>
        </div>
      </section>

      <section aria-label="By country" className={`${A_CARD} mt-5 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse">
            <thead>
              <tr>
                {["Country", "Live", "Paused", "In review", "Can we take an order?"].map((head, at) => (
                  <th key={head} scope="col" className={`${A_TH} ${at > 0 && at < 4 ? NUM : ""}`}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {countries.map(([name, live, paused, full, verdict, tone]) => (
                <tr key={name}>
                  <td className={`${A_TD} font-medium text-office-ink`}>{name}</td>
                  <td className={`${A_TD} ${NUM}`}>{live}</td>
                  <td className={`${A_TD} ${NUM}`}>{paused}</td>
                  <td className={`${A_TD} ${NUM}`}>{full}</td>
                  <td className={A_TD}>
                    {tone === "muted" ? (
                      <span className="font-ui text-[13px] text-office-muted">{verdict}</span>
                    ) : (
                      <State tone={tone}>{verdict}</State>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-start gap-5">
        <section className={`${A_CARD} min-w-0 flex-[999_1_380px] p-5`} aria-label="Why one press is thin">
          <h2 className="font-ui text-base font-semibold text-office-ink">
            One press in a country is not coverage
          </h2>
          <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-muted">
            It is a single point of failure that can take itself offline on a Friday afternoon for
            perfectly good reasons. The press did nothing wrong. Pausing is exactly what you want
            a shop to do when a machine breaks, rather than accepting work it cannot finish.
          </p>
          <p className="mt-2.5 font-ui text-[13px] leading-relaxed text-office-muted">
            The thing that is wrong is the shop front carrying on selling as though nothing
            happened, and that is yours to notice, because nobody else can see the whole country.
          </p>
          <button type="button" onClick={() => goTo("Presses")} className={`${A_BTN_QUIET} mt-3.5`}>
            Invite a second press in the UK
          </button>
        </section>

        <section className={`${A_CARD} min-w-0 flex-[1_1_280px] p-5`} aria-label="Nigeria">
          <h2 className="font-ui text-base font-semibold text-office-ink">Nigeria is thinner than it looks</h2>
          <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-muted">
            Three presses, but Lagos Press Co is paused and iPrints is still waiting on your
            review. Everything lands on Printfactory, who have gone quiet on three jobs this month.
          </p>
          <button
            type="button"
            onClick={() => goTo("Stopping a press")}
            className={`${A_BTN_QUIET} mt-3.5 w-full`}
          >
            Look at Printfactory
          </button>
        </section>
      </div>
    </AdminFrame>
  );
}

// 15. Stopping a press. The review screen could let one in and nothing
// could ever put one out, which made approval a decision you only got to
// make once. The hard part is not the decision, it is the four jobs
// sitting in their shop at the moment you make it.
export function Stop({ next, back, goTo, demo, set }) {
  const choices = [
    [
      "Take no new work",
      "They finish the 4 jobs they are holding. Nothing new routes to them. Readers never see them in the picker.",
    ],
    [
      "Stop them now",
      "The 4 jobs move to another press today. Those readers are told it is taking longer, and the clock starts again.",
    ],
    [
      "Give them a week",
      "They are told what is wrong and what has to change. Nothing moves yet. You look again on the 11th.",
    ],
  ];
  const picked = demo.stop ?? "Take no new work";

  const evidence = [
    ["3 jobs went quiet", "Accepted, then no answer. One became a refund: ₦9,351 back to the reader, ₦8,941 of it ours.", "bad"],
    ["2 handed back late", "Both after 4 days, when the promise is 1.", "warn"],
    ["Their rating has not moved", "Still 4.8 from 92. Three bad jobs against ninety-two reviews is noise, which is why a score will not warn you in time.", "warn"],
    ["32 jobs before this month", "No claims, no complaints, on time. They are 4 of 12 this week, so this is not them being overloaded.", "good"],
  ];

  return (
    <AdminFrame
      goTo={goTo}
      here="Presses"
      title="Stopping a press"
      lead="Printfactory, Anthony · Lagos, Nigeria · live since 14 August"
    >
      <div className="mt-6 flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-4">
          <section className={`${A_CARD} overflow-hidden`} aria-label="Why">
            <div className="border-b border-office-line px-5 py-4">
              <h2 className="font-ui text-base font-semibold text-office-ink">What changed</h2>
              <p className="mt-1 font-ui text-[13px] text-office-muted">
                Last 30 days, against the 3 months before it.
              </p>
            </div>
            {evidence.map(([what, detail, tone]) => (
              <div key={what} className="flex items-start gap-4 border-b border-office-line px-5 py-4 last:border-b-0">
                <span className="mt-0.5 shrink-0">
                  <State tone={tone}>{what}</State>
                </span>
                <span className="min-w-0 flex-1 font-ui text-[13px] leading-relaxed text-office-muted">
                  {detail}
                </span>
              </div>
            ))}
          </section>

          <section className={`${A_CARD} p-5`} aria-label="Decide">
            <h2 className="font-ui text-base font-semibold text-office-ink">What to do</h2>
            <div role="radiogroup" aria-label="What to do" className="mt-3.5 flex flex-col gap-2.5">
              {choices.map(([name, note]) => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={name === picked}
                  onClick={() => set({ stop: name })}
                  className={`w-full rounded-[10px] border px-4 py-3 text-left transition-colors ${
                    name === picked
                      ? "border-studio-brand bg-night-picked outline outline-1 outline-studio-brand"
                      : "border-studio-edge bg-white hover:bg-office-paper"
                  }`}
                >
                  <p className="font-ui text-sm font-medium text-office-ink">{name}</p>
                  <p className="mt-0.5 font-ui text-xs leading-relaxed text-office-muted">{note}</p>
                </button>
              ))}
            </div>
            <div className="mt-4">
              <label className={LABEL} htmlFor="stop-why">
                What you are telling them
              </label>
              <textarea
                id="stop-why"
                rows={3}
                className={`${FIELD} resize-y py-3`}
                defaultValue="Three jobs this month were accepted and then went quiet, and one of those readers waited eleven days before we refunded them. No new work will route to you while we sort this out. Finish the four you are holding and call me."
              />
            </div>
            <button type="button" onClick={next} className={`${A_BTN} mt-4`}>
              Apply and tell them
            </button>
            <p className="mt-2.5 font-ui text-xs text-office-muted">
              Reversible. A press you stop can be put back the same way, and their rating and
              record stay exactly as they are.
            </p>
          </section>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <section
            className={`${A_CARD} border-studio-note-line bg-studio-note-soft p-5`}
            aria-label="Jobs in their hands"
          >
            <h2 className="font-ui text-[15px] font-semibold text-studio-note-ink">
              4 jobs are in their shop now
            </h2>
            <p className="mt-2 font-ui text-[13px] leading-relaxed text-studio-note-ink">
              Two are on a press today. If you stop them now, all four move, and four readers who
              have done nothing wrong wait longer.
            </p>
            <button
              type="button"
              onClick={() => goTo("Orders that went wrong")}
              className={`${A_BTN_QUIET} mt-3 w-full`}
            >
              Open the fulfilment queue
            </button>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="What it does to Nigeria">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">
              What it does to Nigeria
            </h2>
            <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-body">
              Lagos Press Co is paused and iPrints is still in review. Stop this one and Nigeria
              has nobody free, which is where the UK already is.
            </p>
            <button
              type="button"
              onClick={() => goTo("Can we actually print?")}
              className={`${A_BTN_QUIET} mt-3 w-full`}
            >
              Check coverage first
            </button>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="Money">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">What they are owed</h2>
            <p className="mt-2 font-ui text-sm leading-relaxed">
              <strong className="tabular-nums text-office-ink">₦19,200</strong> for work already
              printed.
            </p>
            <p className="mt-2.5 font-ui text-xs leading-relaxed text-office-muted">
              Paid either way. Stopping a shop is not a way to avoid paying one, and a shop that
              thinks it might be will never take a risky job again.
            </p>
          </section>
        </div>
      </div>
    </AdminFrame>
  );
}

// 15. Payment requests. Creators and printers ask, you say yes or no.
// The one thing this screen must not do is imply that approving sends
// the money: payouts are still made by hand, and a screen that pretends
// otherwise is how you find out three days later that nobody paid.
export function Requests({ next, goTo, demo, set }) {
  const rows = [
    ["Ola Oriola", "Creator", 1435000, "GTBank ····4471", "Covered by their balance", "good"],
    ["Printfactory", "Printer", 3820000, "Zenith ····8820", "You stopped them on Monday", "bad"],
    ["Tunde Bakare", "Creator", 200000, "Access ····1120", "Covered by their balance", "good"],
  ];
  const done = demo.approved ?? {};

  // The tiles count what is actually left, so deciding one in front of
  // you moves them. A header that still says three after you have
  // approved two is a header nobody reads twice.
  const open = rows.filter(([who]) => !done[who]);
  const asking = open.reduce((sum, row) => sum + row[2], 0);
  const ourFee = open.reduce((sum, row) => sum + quote(row[2]).fee, 0);
  const lead =
    open.length === rows.length
      ? "Three people are asking for their own money. Two are straightforward."
      : open.length === 2
        ? "Two are still waiting on you."
        : open.length === 1
          ? "One is still waiting on you."
          : "All three are decided. The transfers are yours to make.";

  return (
    <AdminFrame goTo={goTo} here="Payment requests" title="Payment requests" lead={lead}>
      <section aria-label="Totals" className="mt-6 grid gap-4 sm:grid-cols-3">
        <Figure
          label="Waiting on you"
          value={String(open.length)}
          note={open.length ? "Oldest is 4 hours" : "Nothing left to decide"}
          urgent={open.length > 0}
        />
        <Figure label="They are asking for" value={nairaExact(asking)} />
        <Figure label="Our fee on it" value={nairaExact(ourFee)} note="1 percent, theirs not yours" />
      </section>

      <section aria-label="Requests" className={`${A_CARD} mt-5 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse">
            <thead>
              <tr>
                {["Who", "Asked for", "Fee", "Duty", "Lands", "Account", "State", "Decide"].map(
                  (h, at) => (
                    <th key={h} scope="col" className={`${A_TH} ${at > 0 && at < 5 ? NUM : ""}`}>
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map(([who, role, asked, account, state, tone]) => {
                const bill = quote(asked);
                const mark = done[who];
                return (
                  <tr key={who}>
                    <td className={`${A_TD} font-medium text-office-ink`}>
                      {who}
                      <span className="block font-ui text-xs text-office-muted">{role}</span>
                    </td>
                    <td className={`${A_TD} ${NUM}`}>{nairaExact(bill.asked)}</td>
                    <td className={`${A_TD} ${NUM} text-office-muted`}>{nairaExact(bill.fee)}</td>
                    <td className={`${A_TD} ${NUM} text-office-muted`}>
                      {bill.duty ? nairaExact(bill.duty) : "None"}
                    </td>
                    <td className={`${A_TD} ${NUM} font-semibold text-office-ink`}>
                      {nairaExact(bill.lands)}
                    </td>
                    <td className={`${A_TD} text-office-muted`}>{account}</td>
                    <td className={A_TD}>
                      <State tone={tone}>{state}</State>
                    </td>
                    <td className={A_TD}>
                      {mark ? (
                        <State tone={mark === "Approved" ? "good" : "bad"}>{mark}</State>
                      ) : tone === "bad" ? (
                        <button type="button" onClick={next} className={A_BTN}>
                          Look at it
                        </button>
                      ) : (
                        <span className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => set({ approved: { ...done, [who]: "Approved" } })}
                            className={A_BTN}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => set({ approved: { ...done, [who]: "Declined" } })}
                            className={A_BTN_QUIET}
                          >
                            Decline
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-2 font-ui text-xs text-office-muted xl:hidden">
        Scroll the table sideways to reach Approve and Decline.
      </p>

      <div className="mt-5 flex flex-wrap items-start gap-5">
        <section
          className={`${A_CARD} min-w-0 flex-[999_1_380px] border-studio-note-line bg-studio-note-soft p-5`}
          aria-label="What approving does"
        >
          <h2 className="flex items-center gap-2 font-ui text-base font-semibold text-studio-note-ink">
            <Warn tone="currentColor" size={16} />
            Approving does not send the money
          </h2>
          <p className="mt-2 font-ui text-[13px] leading-relaxed text-studio-note-ink">
            It tells them yes and takes the amount out of their available balance so they cannot
            ask twice. The row stays here, marked Approved. You still make the transfer yourself,
            for the figure in the Lands column rather than the one they asked for, and that is the
            only number you ever type into a bank.
          </p>
          <button
            type="button"
            onClick={() => goTo("Payouts")}
            className={`${A_BTN_QUIET} mt-3.5`}
          >
            See everything we owe
          </button>
        </section>

        <section className={`${A_CARD} min-w-0 flex-[1_1_280px] p-5`} aria-label="The fee">
          <h2 className="font-ui text-base font-semibold text-office-ink">The 1 percent</h2>
          <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-muted">
            Comes out of what they withdraw, not out of your pocket, and it is the same rate for a
            creator and a printer. Stamp duty on top of it is the bank&rsquo;s, at ₦50 on anything
            from ₦10,000, and it is shown separately so nobody thinks we took ₦50 of it.
          </p>
        </section>
      </div>
    </AdminFrame>
  );
}

// 16. The one that is not a click. A press you stopped on Monday is
// asking for everything they are owed, which they are entitled to, and
// four jobs of theirs are still unfinished.
export function OneRequest({ next, back, goTo, demo, set }) {
  const bill = quote(3820000);
  const choices = [
    [
      "Approve all of it",
      "Everything they are owed, the four jobs in their shop included. Stopping a shop is not a way to avoid paying one.",
      `${nairaExact(bill.lands)} is on its way, the whole of what you asked for. The four jobs you are still holding do not change that, and they were never in question. Call me about the three that went quiet.`,
    ],
    [
      "Approve what is finished",
      "₦19,200 now for the jobs that shipped, the rest as each of the four in their shop is delivered.",
      "₦19,200 is on its way for the jobs that shipped. The rest follows as each of the four you are still holding is delivered, and none of it is in question. Call me about the three that went quiet.",
    ],
    [
      "Decline for now",
      "Only with a reason they can read. They will reply, and they will be right to.",
      "I am holding this request until the four jobs you still have are delivered. The money is not in question and nothing is being taken off you. Call me today and we can go through the three that went quiet.",
    ],
  ];
  const picked = demo.payout ?? "Approve what is finished";
  const saying = (choices.find(([name]) => name === picked) ?? choices[1])[2];

  return (
    <AdminFrame
      goTo={goTo}
      here="Payment requests"
      title="One payment request"
      lead="Printfactory, Anthony · asked 4 hours ago · you stopped them on Monday"
    >
      <div className="mt-6 flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-4">
          <section className={`${A_CARD} px-5 py-1`} aria-label="The request">
            <div className="flex items-baseline justify-between gap-4 border-b border-office-line py-3">
              <span className="font-ui text-sm text-office-body">They asked for</span>
              <span className="font-ui text-sm tabular-nums text-office-body">
                {nairaExact(bill.asked)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-office-line py-3">
              <span className="font-ui text-sm text-office-body">
                Our fee
                <span className="block font-ui text-xs text-office-muted">1% of what they take</span>
              </span>
              <span className="font-ui text-sm tabular-nums text-office-body">
                - {nairaExact(bill.fee)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-office-line py-3">
              <span className="font-ui text-sm text-office-body">
                Stamp duty
                <span className="block font-ui text-xs text-office-muted">The bank&rsquo;s, not ours</span>
              </span>
              <span className="font-ui text-sm tabular-nums text-office-body">
                - {nairaExact(bill.duty)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <span className="font-ui text-sm font-semibold text-office-ink">
                Lands in Zenith ····8820
              </span>
              <span className="font-ui text-[17px] font-semibold tabular-nums text-office-ink">
                {nairaExact(bill.lands)}
              </span>
            </div>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="Decide">
            <h2 className="font-ui text-base font-semibold text-office-ink">What to do</h2>
            <div role="radiogroup" aria-label="What to do" className="mt-3.5 flex flex-col gap-2.5">
              {choices.map(([name, note]) => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  aria-checked={name === picked}
                  onClick={() => set({ payout: name })}
                  className={`w-full rounded-[10px] border px-4 py-3 text-left transition-colors ${
                    name === picked
                      ? "border-studio-brand bg-night-picked outline outline-1 outline-studio-brand"
                      : "border-studio-edge bg-white hover:bg-office-paper"
                  }`}
                >
                  <p className="font-ui text-sm font-medium text-office-ink">{name}</p>
                  <p className="mt-0.5 font-ui text-xs leading-relaxed text-office-muted">{note}</p>
                </button>
              ))}
            </div>
            <div className="mt-4">
              <label className={LABEL} htmlFor="pay-why">
                What you are telling them
              </label>
              {/* Keyed on the choice so picking a different one rewrites the
                  message instead of leaving a part payment announced under a
                  full approval. Still yours to edit once it is there. */}
              <textarea
                key={picked}
                id="pay-why"
                rows={4}
                className={`${FIELD} resize-y py-3`}
                defaultValue={saying}
              />
            </div>
            <button type="button" onClick={next} className={`${A_BTN} mt-4`}>
              Apply and tell them
            </button>
          </section>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <section className={`${A_CARD} p-5`} aria-label="Why this one stopped">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">
              Why this one is not a click
            </h2>
            <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-body">
              You took no new work off them on Monday. They are still holding four jobs, and they
              are asking for everything at once.
            </p>
            <button
              type="button"
              onClick={() => goTo("Stopping a press")}
              className={`${A_BTN_QUIET} mt-3 w-full`}
            >
              See why they were stopped
            </button>
          </section>

          <section className={`${A_CARD} p-5`} aria-label="They are owed it">
            <h2 className="font-ui text-[15px] font-semibold text-office-ink">
              They are owed it either way
            </h2>
            <p className="mt-2 font-ui text-[13px] leading-relaxed text-office-body">
              ₦19,200 of this is for books that are printed and delivered. That part is not a
              judgement call and never was.
            </p>
          </section>
        </div>
      </div>
    </AdminFrame>
  );
}
