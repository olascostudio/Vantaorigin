// Your own journey, as drawn.
//
// Six screens, and the thread through them is that every order passes
// through your hands while this is small: you send it to a printer, you
// watch it ship, you settle a claim when one comes, and you pay everybody.
// None of that is automated yet, and a prototype that pretended otherwise
// would be selling you a system you do not have.
import { useState } from "react";
import { AdminFrame, A_CARD, A_TH, A_TD, A_BTN, A_BTN_QUIET, FIELD, LABEL } from "../Chrome.jsx";
import { Clock, Tick, Truck, Warn } from "../Glyphs.jsx";

const NUM = "text-right tabular-nums";

function Figure({ label, value, note }) {
  return (
    <div className={`${A_CARD} p-[18px]`}>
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
  const rows = [
    ["VO-1039", "Urokojin, Vol. 1", "6.625 × 10.25in", "Ikeja, Lagos", "₦11,000", "2 days", "Send to a printer", true],
    ["VO-1043", "Urokojin, Vol. 1", "6.625 × 10.25in", "Yaba, Lagos", "₦11,000", "4 hours", "Send to a printer"],
    ["VO-1042", "Atlas Veyron", "6 × 9in", "Abuja", "₦12,400", "1 day", "With the courier"],
    ["VO-1038", "Atlas Veyron", "6 × 9in", "Leeds, UK", "£14.20", "6 hours", "Settle the claim", true],
  ];

  return (
    <AdminFrame
      goTo={goTo}
      here="Fulfilment queue"
      title="Fulfilment queue"
      lead="Everything waiting on somebody. Oldest at the top."
    >
      <section aria-label="Counts" className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Figure label="Needs a printer" value="2" note="Nothing moves until you assign one" />
        <Figure label="In production" value="4" />
        <Figure label="With the courier" value="3" />
        <Figure label="Claims open" value="1" note="A reader is waiting on you" />
      </section>

      <section aria-label="Orders needing work" className={`${A_CARD} mt-5 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse">
            <thead>
              <tr>
                {["Order", "Book & format", "Deliver to", "Paid", "Waiting", "Next step"].map(
                  (head, at) => (
                    <th key={head} scope="col" className={`${A_TH} ${at === 3 ? NUM : ""}`}>
                      {head}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map(([ref, book, format, to, paid, waited, next, urgent]) => (
                <tr key={ref}>
                  <td className={`${A_TD} tabular-nums`}>{ref}</td>
                  <td className={A_TD}>
                    <span className="font-medium text-office-ink">{book}</span>
                    <span className="block font-ui text-xs text-office-muted">{format}</span>
                  </td>
                  <td className={A_TD}>{to}</td>
                  <td className={`${A_TD} ${NUM}`}>{paid}</td>
                  <td className={A_TD}>
                    {urgent ? <State tone="warn">{waited}</State> : waited}
                  </td>
                  <td className={A_TD}>
                    <span className={urgent ? A_BTN : A_BTN_QUIET}>{next}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-4 font-ui text-[13px] text-office-muted">
        Nothing assigns itself yet. An order sits here until you put a printer on it, which is
        deliberate while there are few enough to read.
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
          <section className={`${A_CARD} p-5`} aria-label="Send it to print">
            <h2 className="font-ui text-base font-semibold text-office-ink">Send it to print</h2>
            <p className="mb-4 mt-1 font-ui text-[13px] text-office-muted">
              The shop you pick gets the files and the address, and nothing about the money.
            </p>
            <div className="max-w-[320px]">
              <label className={LABEL} htmlFor="printer">
                Printer
              </label>
              <div className={`${FIELD} flex items-center`}>Printfactory, Anthony</div>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={next} className={A_BTN}>Make a link</button>
              <button type="button" onClick={next} className={A_BTN_QUIET}>Mark as in production</button>
            </div>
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
export function Printers({ next, back, goTo, demo, set }) {
  // Capacity and paused are the shop's own settings, shown here because
  // a quiet press and a full one look identical from this side otherwise,
  // and only one of them is a problem.
  const shops = [
    ["Printfactory, Anthony", "Lagos, NG", "32 jobs", "4 of 12 this week", "Taking jobs", "good"],
    ["Lagos Press Co", "Lagos, NG", "18 jobs", "Paused until Monday", "Paused", "muted"],
    ["Leeds Print Co", "Leeds, UK", "41 jobs", "9 of 20 this week", "2 claims, both binding", "warn"],
    ["iPrints", "Yaba, NG", "No jobs yet", "Cap of 12", "Waiting on your review", "brand"],
  ];

  return (
    <AdminFrame goTo={goTo} here="Printers" title="Printers" lead="Who prints for us, and how it is going.">
      <section aria-label="Printers" className={`${A_CARD} mt-6 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse">
            <thead>
              <tr>
                {["Printer", "Where", "Prints", "Taking now", "Where things stand", "Action"].map(
                  (head) => (
                    <th key={head} scope="col" className={A_TH}>
                      {head}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {shops.map(([name, where, jobs, capacity, standing, tone]) => (
                <tr key={name}>
                  <td className={`${A_TD} font-medium text-office-ink`}>{name}</td>
                  <td className={A_TD}>{where}</td>
                  <td className={`${A_TD} tabular-nums`}>{jobs}</td>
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

      <section className={`${A_CARD} mt-5 p-5`} aria-label="Invite a printer">
        <h2 className="font-ui text-base font-semibold text-office-ink">Invite a printer</h2>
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
                {["Who", "For", "Pay into", "Amount", "State", "Action"].map((head, at) => (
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
    </AdminFrame>
  );
}


// 6. What shops charge.
//
// This used to be where you typed each press's per copy price in by hand,
// with a column marking whether the figure was a real quote or a guess.
// Printers set their own prices now, in their own flow, so this screen
// cannot also be the source of that truth: two screens claiming the same
// number is how they end up disagreeing.
//
// So the shops' side is read only, and what stays editable is what is
// genuinely ours: our share, and what a courier charges us.
export function Rates({ next, back, goTo, demo, set }) {
  const [share, setShare] = useState(demo.share ?? 10);

  const quoted = [
    ["Printfactory", "Lagos, NG", "₦18", "₦55", "₦400 / ₦900", "₦250", "2 days ago"],
    ["Lagos Press Co", "Lagos, NG", "₦16", "₦48", "₦350 / ₦850", "₦300", "6 days ago"],
    ["Ikeja Print Hub", "Lagos, NG", "₦21", "₦62", "₦420 / ₦980", "₦200", "Three weeks ago"],
    ["Leeds Print Co", "Leeds, UK", "£0.04", "£0.11", "£0.90 / £1.80", "£0.40", "Yesterday"],
  ];

  return (
    <AdminFrame
      goTo={goTo}
      here="Costs and rates"
      title="Costs and rates"
      lead="What the shops charge us, and the two numbers that are still ours."
    >
      <div
        role="note"
        className="mt-6 flex items-start gap-3 rounded-[10px] border border-office-line bg-white px-4 py-3.5"
      >
        <Tick size={18} />
        <p className="font-ui text-[13px] leading-relaxed text-office-body">
          <strong className="text-office-ink">Shops set their own prices now.</strong> You can see
          them and compare them, and you cannot type over them. If a figure looks wrong, ring the
          shop: changing it here would make this screen disagree with what they think they charge.
        </p>
      </div>

      <section className={`${A_CARD} mt-5 overflow-hidden`} aria-label="What shops charge">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-office-line px-4 py-3.5">
          <h2 className="font-ui text-base font-semibold text-office-ink">What shops charge</h2>
          <button type="button" className={A_BTN_QUIET} onClick={() => goTo("Printers")}>
            All printers
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] border-collapse">
            <thead>
              <tr>
                {["Shop", "Where", "Mono / page", "Colour / page", "Saddle / perfect", "Packing", "Last changed"].map(
                  (head, at) => (
                    <th key={head} scope="col" className={`${A_TH} ${at > 1 && at < 6 ? NUM : ""}`}>
                      {head}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {quoted.map((row) => (
                <tr key={row[0]}>
                  <td className={`${A_TD} font-medium text-office-ink`}>{row[0]}</td>
                  <td className={A_TD}>{row[1]}</td>
                  <td className={`${A_TD} ${NUM}`}>{row[2]}</td>
                  <td className={`${A_TD} ${NUM}`}>{row[3]}</td>
                  <td className={`${A_TD} ${NUM}`}>{row[4]}</td>
                  <td className={`${A_TD} ${NUM}`}>{row[5]}</td>
                  <td className={`${A_TD} text-office-muted`}>{row[6]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-start gap-5">
        <section
          className={`${A_CARD} min-w-0 flex-[999_1_380px] p-5`}
          aria-label="Delivery rates"
        >
          <h2 className="font-ui text-base font-semibold text-office-ink">Delivery</h2>
          <p className="mb-3.5 mt-1 font-ui text-[13px] text-office-muted">
            What the courier charges us, per parcel. Ours to type, because we book them.
          </p>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {["Where", "Per parcel", "Each extra", "Days"].map((head, at) => (
                  <th key={head} scope="col" className={`${A_TH} ${at ? NUM : ""}`}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ["Lagos", "1,500", "400", "2 to 4"],
                ["Rest of Nigeria", "3,500", "600", "3 to 7"],
                ["United Kingdom", "2.90", "0.80", "3 to 5"],
              ].map((row) => (
                <tr key={row[0]}>
                  <td className={A_TD}>{row[0]}</td>
                  <td className={`${A_TD} ${NUM}`}>
                    <input
                      aria-label={`Per parcel to ${row[0]}`}
                      className={`${FIELD} w-[96px] text-right tabular-nums`}
                      defaultValue={row[1]}
                    />
                  </td>
                  <td className={`${A_TD} ${NUM}`}>
                    <input
                      aria-label={`Each extra copy to ${row[0]}`}
                      className={`${FIELD} w-[88px] text-right tabular-nums`}
                      defaultValue={row[2]}
                    />
                  </td>
                  <td className={`${A_TD} tabular-nums`}>{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className={`${A_BTN} mt-4`} onClick={next}>
            Save delivery rates
          </button>
        </section>

        <section className={`${A_CARD} min-w-0 flex-[1_1_280px] p-5`} aria-label="Our share">
          <h2 className="font-ui text-base font-semibold text-office-ink">Our share</h2>
          <p className="mb-3.5 mt-1 font-ui text-[13px] leading-relaxed text-office-muted">
            A share of what the creator keeps, not of the whole order. A shop charging more does
            not earn us more.
          </p>
          <label className={LABEL} htmlFor="share">
            Share of the creator&rsquo;s take
          </label>
          <div className="flex items-center gap-2">
            <input
              id="share"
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
            on that copy. For comparison, Gumroad takes 10% of the whole sale.
          </p>
        </section>
      </div>
    </AdminFrame>
  );
}

// 7. The other side of the printer's "with us for review".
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
      here="Printers"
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
              onClick={() => goTo("Printers")}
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
