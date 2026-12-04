// The printer's journey, as drawn, and clickable.
//
// Two halves. Getting set up happens once and is mostly us asking
// questions: who are you, are you a real company, what can you actually
// make, what do you charge, where do we pay you. Running the shop happens
// every day and is mostly them telling us things: this is printed, this is
// gone, I am full this week.
//
// The shape of it is the agreement. A shop sees what to print and where it
// goes, and never what anybody paid, because a press quoting us a price
// should not be quoting against the retail price of the book.
import { useState } from "react";
import { RequestBody, RequestedBody } from "../payout/RequestBody.jsx";
import { shareOf } from "../payout.js";
import { PrinterFrame, CARD, BTN, BTN_QUIET, FIELD, LABEL, H1, LEAD } from "../Chrome.jsx";
import { Clock, Tick, Warn, Shield, Box } from "../Glyphs.jsx";

// Our catalogue, fixed on purpose: a press cannot be compared to another
// one on a trim size nobody else quoted.
const FORMATS = [
  { slug: "a5", name: "A5", trim: "148 × 210mm", bind: "Perfect" },
  { slug: "a4", name: "A4", trim: "210 × 297mm", bind: "Saddle or perfect" },
  { slug: "comic", name: "US comic", trim: "6.625 × 10.25in", bind: "Saddle" },
  { slug: "trade", name: "Trade paperback", trim: "6 × 9in", bind: "Perfect" },
  { slug: "digest", name: "Digest", trim: "5.5 × 8.5in", bind: "Perfect" },
  { slug: "mag", name: "Magazine comic", trim: "7 × 10.5in", bind: "Saddle" },
  { slug: "letter", name: "US letter", trim: "8.5 × 11in", bind: "Perfect" },
  { slug: "square", name: "Square", trim: "8 × 8in", bind: "Perfect" },
];

const STEPS = [
  "Your account",
  "The shop",
  "Registration",
  "Machines",
  "What you print",
  "Your prices",
  "Getting paid",
];

const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;

// The rail down the side of every setup screen, so a shop can see how much
// is left before they are asked for a bank account.
function Setup({ step, title, lead, children, onNext, nextLabel = "Save and continue", onBack }) {
  return (
    <PrinterFrame wide>
      <div className="flex flex-wrap items-start gap-7">
        <nav aria-label="Setting up" className="hidden w-[200px] shrink-0 lg:block">
          <ol className="flex flex-col gap-0.5">
            {STEPS.map((name, at) => {
              const done = at < step - 1;
              const here = at === step - 1;
              return (
                <li key={name} className="flex items-center gap-2.5 py-1.5">
                  <span
                    className={`flex size-6 shrink-0 items-center justify-center rounded-full font-ui text-[11px] font-semibold tabular-nums ${
                      done
                        ? "bg-studio-good text-white"
                        : here
                          ? "bg-studio-brand text-white"
                          : "bg-studio-shelf text-studio-muted"
                    }`}
                  >
                    {done ? <Tick tone="#ffffff" size={12} weight={3} /> : at + 1}
                  </span>
                  <span
                    className={`font-ui text-[13px] ${
                      here ? "font-semibold text-studio-ink" : "text-studio-muted"
                    }`}
                  >
                    {name}
                  </span>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="min-w-0 flex-[999_1_420px]">
          <p className="font-ui text-[13px] font-semibold uppercase tracking-[0.08em] text-studio-brand">
            Step {step} of {STEPS.length}
          </p>
          <h1 className={`${H1} mt-1.5`}>{title}</h1>
          <p className={LEAD}>{lead}</p>

          <div className="mt-6">{children}</div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" className={BTN} onClick={onNext}>
              {nextLabel}
            </button>
            {onBack && (
              <button type="button" className={BTN_QUIET} onClick={onBack}>
                Back
              </button>
            )}
          </div>
        </div>
      </div>
    </PrinterFrame>
  );
}

function Field({ id, label, hint, guide, ...rest }) {
  return (
    <div className="min-w-0 flex-[999_1_220px]">
      <label className={LABEL} htmlFor={id}>
        {label}
      </label>
      <input id={id} className={FIELD} {...rest} />
      {guide && (
        <p className="mt-1.5 font-ui text-xs text-studio-brand">Our guide: {guide}</p>
      )}
      {hint && <p className="mt-1.5 font-ui text-xs text-studio-muted">{hint}</p>}
    </div>
  );
}

// ---- Part A: getting set up ----

// 1. The invitation. The agreement is read before an account exists,
// which is the whole point of the screen.
export function Invite({ next, demo, set }) {
  const points = [
    "Jobs arrive one at a time. There is no minimum and no commitment to take any of them.",
    "Print files reach you through a link that stops working after 30 minutes, and only for that one job.",
    "If a reader reports damage within 48 hours of delivery, you reprint it. That is the part worth reading properly.",
    "You will never see what the reader paid or what the creator earns. You see the job and the address.",
  ];

  return (
    <PrinterFrame who={null}>
      <p className="font-ui text-[13px] font-semibold uppercase tracking-[0.08em] text-studio-brand">
        An invitation
      </p>
      <h1 className="mt-2.5 font-studio text-[34px] font-bold leading-tight tracking-[-0.02em] text-studio-ink">
        Ola Oriola has asked iPrints to print for VantaOrigin in Nigeria
      </h1>
      <p className="mt-3.5 font-ui text-base leading-relaxed">
        We send you a book to print and an address to send it to. You print it, hand it to a
        courier, and tell us the tracking number. We pay you monthly against what you printed.
      </p>

      <section className={`${CARD} mt-6 px-[22px] py-5`} aria-label="What this means">
        <h2 className="mb-3.5 font-ui text-[15px] font-semibold text-studio-ink">
          Before you decide
        </h2>
        <ul className="list-disc pl-5 font-ui text-sm leading-[1.75]">
          {points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </section>

      <section className={`${CARD} mt-4 px-[22px] py-5`} aria-label="The agreement">
        <h2 className="font-ui text-base font-semibold text-studio-ink">
          Read the printer agreement
        </h2>
        <p className="mb-3.5 mt-1.5 font-ui text-sm leading-relaxed text-studio-muted">
          Four pages. It covers reprints, what we pay and when, and how either side walks away.
        </p>
        <button type="button" className={`${BTN_QUIET} border-studio-brand text-studio-brand`}>
          Open the agreement
        </button>
        <p className="mt-2.5 font-ui text-xs text-studio-muted">
          Printer agreement v2, 12 October 2026. You can download a copy.
        </p>

        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-[10px] border border-studio-line bg-studio-paper p-3.5">
          <input
            type="checkbox"
            className="mt-px size-5 shrink-0 accent-studio-brand"
            checked={Boolean(demo.agreed)}
            onChange={(event) => set({ agreed: event.target.checked })}
          />
          <span className="font-ui text-sm leading-relaxed">
            I have read the printer agreement and I accept it on behalf of iPrints.
          </span>
        </label>
        <p className="mt-2.5 flex items-center gap-2 font-ui text-xs font-medium text-studio-warn">
          <Clock size={14} />
          We record the moment you accept, and which version.
        </p>
      </section>

      <button
        type="button"
        className={`${BTN} mt-5`}
        disabled={!demo.agreed}
        onClick={next}
      >
        Accept and set up the shop
      </button>
      {!demo.agreed && (
        <p className="mt-2 font-ui text-xs text-studio-muted">
          Tick the box above and this opens.
        </p>
      )}

      <p className="mt-6 font-ui text-[13px] leading-relaxed text-studio-muted">
        This link was made for print@iprints.example and stops working on 24 November. There is no
        other way to make a printer account.
      </p>
    </PrinterFrame>
  );
}

// 2.
export function Account({ next, back }) {
  return (
    <Setup
      step={1}
      title="Make your sign-in"
      lead="One login for the shop. You can add the rest of your team afterwards."
      onNext={next}
      onBack={back}
    >
      <section className={`${CARD} p-[22px]`} aria-label="Your account">
        <div className="flex flex-wrap gap-4">
          <Field
            id="p-email"
            label="Email"
            defaultValue="print@iprints.example"
            readOnly
            hint="The address the invitation went to. It cannot be changed here."
          />
          <Field id="p-who" label="Who will use this" placeholder="Chidi Nwankwo" />
        </div>
        <div className="mt-4 max-w-[340px]">
          <Field id="p-pass" label="Password" type="password" hint="At least 8 characters." />
        </div>
      </section>
    </Setup>
  );
}

// 3.
export function Shop({ next, back }) {
  return (
    <Setup
      step={2}
      title="The shop"
      lead="Where the courier comes, and who they ask for."
      onNext={next}
      onBack={back}
    >
      <section className={`${CARD} p-[22px]`} aria-label="The shop">
        <div className="flex flex-wrap gap-4">
          <Field id="s-name" label="Trading name" defaultValue="iPrints" />
          <Field id="s-phone" label="Phone" defaultValue="0803 555 0110" />
        </div>
        <div className="mt-4 flex flex-wrap gap-4">
          <Field id="s-addr" label="Street address" placeholder="14 Herbert Macaulay Way" />
          <Field id="s-area" label="Area" placeholder="Yaba" />
        </div>
        <div className="mt-4 flex flex-wrap gap-4">
          <Field id="s-city" label="City" defaultValue="Lagos" />
          <div className="min-w-0 flex-[999_1_220px]">
            <label className={LABEL} htmlFor="s-country">
              Country
            </label>
            <select id="s-country" className={FIELD} defaultValue="Nigeria">
              <option>Nigeria</option>
              <option>Ghana</option>
              <option>United Kingdom</option>
              <option>Kenya</option>
              <option>South Africa</option>
            </select>
            <p className="mt-1.5 font-ui text-xs text-studio-muted">
              You are only offered jobs going to readers in this country.
            </p>
          </div>
        </div>
        <div className="mt-4">
          <Field
            id="s-contact"
            label="Who the courier asks for"
            placeholder="Chidi, or the front desk"
            hint="A name on the door saves a phone call at pickup."
          />
        </div>
      </section>
    </Setup>
  );
}

// 4. The legal half. Asked because we are paying this shop money and
// giving it strangers' home addresses, and because our own filings need
// to say who we paid.
export function Registration({ next, back }) {
  return (
    <Setup
      step={3}
      title="Registration and tax"
      lead="We pay a company, not a person, so we need the company."
      onNext={next}
      onBack={back}
    >
      <section className={`${CARD} p-[22px]`} aria-label="Registration">
        <div className="flex flex-wrap gap-4">
          <Field
            id="r-legal"
            label="Registered company name"
            placeholder="iPrints Nigeria Limited"
            hint="Exactly as it appears on the certificate, even if you trade as something shorter."
          />
          <Field
            id="r-number"
            label="Registration number"
            placeholder="RC 1234567"
            hint="CAC in Nigeria. Companies House, CIPC or the local equivalent elsewhere."
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-4">
          <Field
            id="r-tin"
            label="Tax identification number"
            placeholder="01234567-0001"
            hint="Your TIN. VAT number too, if you are registered for it."
          />
          <Field id="r-vat" label="VAT number" placeholder="Leave blank if not registered" />
        </div>

        <div className="mt-5 border-t border-studio-line pt-4">
          <p className={LABEL}>Certificate of incorporation</p>
          <input id="r-doc" type="file" className={`${FIELD} py-2.5`} />
          <p className="mt-1.5 font-ui text-xs text-studio-muted">
            A photograph is fine as long as the number and the name are readable.
          </p>
        </div>

        <p className="mt-4 flex items-start gap-2 font-ui text-xs leading-relaxed text-studio-muted">
          <Shield tone="#6b6459" size={15} />
          Held for our own filings and shown to nobody. A reader never sees who printed their book
          unless something goes wrong with it.
        </p>
      </section>
    </Setup>
  );
}

// 5. Machines, as plain text. Knowing somebody runs a Heidelberg is
// reassuring and does not change which jobs they are offered: binding and
// trim size do that, and those are asked properly on the next screen.
export function Machines({ next, back }) {
  return (
    <Setup
      step={4}
      title="What you run"
      lead="For our eyes, so we know who we are dealing with."
      onNext={next}
      onBack={back}
    >
      <section className={`${CARD} p-[22px]`} aria-label="Machines">
        <label className={LABEL} htmlFor="m-presses">
          Presses
        </label>
        <textarea
          id="m-presses"
          rows={3}
          className={`${FIELD} resize-y py-3`}
          placeholder="Konica Minolta AccurioPress C4070, two of them. Heidelberg SM 52 for longer mono runs."
        />
        <p className="mt-1.5 font-ui text-xs text-studio-muted">
          Makes and models, roughly. Nobody is checking serial numbers.
        </p>

        <div className="mt-4">
          <label className={LABEL} htmlFor="m-finishing">
            Binding and finishing
          </label>
          <textarea
            id="m-finishing"
            rows={3}
            className={`${FIELD} resize-y py-3`}
            placeholder="Horizon saddle stitcher, perfect binder up to 50mm, laminator, guillotine. No foil or spot UV."
          />
          <p className="mt-1.5 font-ui text-xs text-studio-muted">
            What you cannot do matters as much as what you can.
          </p>
        </div>

        <div className="mt-4">
          <label className={LABEL} htmlFor="m-note">
            Anything else worth knowing
          </label>
          <textarea
            id="m-note"
            rows={2}
            className={`${FIELD} resize-y py-3`}
            placeholder="Closed Sundays. Colour work goes out on the Konica, so a big mono run will not hold it up."
          />
        </div>
      </section>
    </Setup>
  );
}

// 6. The one that actually routes work.
export function Capability({ next, back, demo, set }) {
  const chosen = demo.formats ?? ["comic", "trade", "a5"];
  const toggle = (slug) =>
    set({
      formats: chosen.includes(slug)
        ? chosen.filter((row) => row !== slug)
        : [...chosen, slug],
    });

  return (
    <Setup
      step={5}
      title="What you can print"
      lead="This decides which jobs you are offered. Nothing outside it reaches you."
      onNext={next}
      onBack={back}
    >
      <section className={`${CARD} p-[22px]`} aria-label="Formats">
        <h2 className="font-ui text-base font-semibold text-studio-ink">Formats</h2>
        <p className="mb-4 mt-1 font-ui text-[13px] text-studio-muted">
          Our catalogue is fixed so that two shops can be compared on the same size. Tick what you
          can make.
        </p>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {FORMATS.map((format) => {
            const on = chosen.includes(format.slug);
            return (
              <button
                key={format.slug}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(format.slug)}
                className={`flex items-start gap-3 rounded-[10px] border px-3.5 py-3 text-left transition-colors ${
                  on
                    ? "border-studio-brand bg-night-picked"
                    : "border-studio-edge bg-studio-card hover:bg-studio-paper"
                }`}
              >
                <span
                  className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border ${
                    on ? "border-studio-brand bg-studio-brand" : "border-studio-edge"
                  }`}
                >
                  {on && <Tick tone="#ffffff" size={12} weight={3} />}
                </span>
                <span className="min-w-0">
                  <span className="block font-ui text-sm font-medium text-studio-ink">
                    {format.name}
                  </span>
                  <span className="block font-ui text-xs text-studio-muted">
                    {format.trim} · {format.bind}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 font-ui text-[13px] text-studio-muted">
          {chosen.length} of {FORMATS.length} ticked.
        </p>
      </section>

      <section className={`${CARD} mt-4 p-[22px]`} aria-label="Limits">
        <h2 className="font-ui text-base font-semibold text-studio-ink">Pages and paper</h2>
        <div className="mt-4 flex flex-wrap gap-4">
          <Field
            id="c-min"
            label="Fewest pages you will bind"
            type="number"
            defaultValue="8"
          />
          <Field
            id="c-max"
            label="Most pages you will bind"
            type="number"
            defaultValue="320"
            hint="A longer book simply shows fewer shops. It is not refused."
          />
        </div>

        <div className="mt-4">
          <p className={LABEL}>Interiors you can print</p>
          <div className="flex flex-wrap gap-2">
            {["Mono", "Full colour"].map((kind) => (
              <span
                key={kind}
                className="inline-flex min-h-[38px] items-center rounded-full border border-studio-brand bg-night-picked px-3.5 font-ui text-[13px] font-medium text-studio-brand"
              >
                {kind}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <label className={LABEL} htmlFor="c-stock">
            Paper you hold
          </label>
          <textarea
            id="c-stock"
            rows={2}
            className={`${FIELD} resize-y py-3`}
            defaultValue="100gsm and 130gsm silk for interiors. 250gsm and 300gsm board for covers, gloss or matt lamination."
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-4">
          <Field
            id="c-turn"
            label="Working days to print a single copy"
            type="number"
            defaultValue="2"
            hint="A reader's delivery estimate is built from this, so be honest rather than hopeful."
          />
          <Field id="c-days" label="Days you work" defaultValue="Monday to Saturday" />
        </div>
      </section>
    </Setup>
  );
}

// 7.
export function Prices({ next, back, demo, set }) {
  const [price, setPrice] = useState(() => ({
    mono: demo.mono ?? 18,
    colour: demo.colour ?? 55,
    saddle: demo.saddle ?? 400,
    perfect: demo.perfect ?? 900,
    pack: demo.pack ?? 250,
  }));

  const change = (key, value) => {
    const n = Number(value) || 0;
    setPrice((current) => ({ ...current, [key]: n }));
    set({ [key]: n });
  };

  // A 32 page colour comic, saddle stitched, one copy. The number a shop
  // actually recognises, worked out from what they just typed.
  const worked = 32 * price.colour + price.saddle + price.pack;

  return (
    <Setup
      step={6}
      title="Your prices"
      lead="What you charge us. Nobody is bidding against you: a reader sees your price beside the others and picks."
      onNext={next}
      onBack={back}
    >
      {/* The base, set per country by us. A guide and not a floor: paper
          and plate costs are not the same in Lagos as in Kano, and a shop
          that cannot make our number work should charge its own rather
          than quietly cut corners to hit it. */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-[10px] border border-studio-line bg-studio-card px-4 py-3.5"
      >
        <Tick size={18} tone="#6a28a8" />
        <p className="font-ui text-[13px] leading-relaxed">
          <strong className="text-studio-ink">Our guide for Nigeria is filled in below.</strong>{" "}
          Roughly ₦2,000 for a ten page mono booklet, bound and packed. Change anything that
          does not work for you. Materials cost differently from state to state and we would
          rather have your real price than our tidy one.
        </p>
      </div>

      <section className={`${CARD} mt-4 p-[22px]`} aria-label="Per page">
        <h2 className="font-ui text-base font-semibold text-studio-ink">Per page</h2>
        <p className="mb-4 mt-1 font-ui text-[13px] text-studio-muted">
          One side of one sheet, printed. We multiply by the page count.
        </p>
        <div className="flex flex-wrap gap-4">
          <Field
            id="pr-mono"
            label="Mono"
            type="number"
            guide="₦18"
            value={price.mono}
            onChange={(e) => change("mono", e.target.value)}
          />
          <Field
            id="pr-colour"
            label="Full colour"
            type="number"
            guide="₦55"
            value={price.colour}
            onChange={(e) => change("colour", e.target.value)}
          />
        </div>
      </section>

      <section className={`${CARD} mt-4 p-[22px]`} aria-label="Binding">
        <h2 className="font-ui text-base font-semibold text-studio-ink">Binding and packing</h2>
        <div className="mt-4 flex flex-wrap gap-4">
          <Field
            id="pr-saddle"
            label="Saddle stitch"
            type="number"
            guide="₦400"
            value={price.saddle}
            onChange={(e) => change("saddle", e.target.value)}
          />
          <Field
            id="pr-perfect"
            label="Perfect bound"
            type="number"
            guide="₦900"
            value={price.perfect}
            onChange={(e) => change("perfect", e.target.value)}
          />
          <Field
            id="pr-pack"
            label="Packing a parcel"
            type="number"
            guide="₦250"
            value={price.pack}
            onChange={(e) => change("pack", e.target.value)}
          />
        </div>
      </section>

      <section className={`${CARD} mt-4 p-[22px]`} aria-label="Bulk">
        <h2 className="font-ui text-base font-semibold text-studio-ink">If several are ordered</h2>
        <p className="mb-4 mt-1 font-ui text-[13px] text-studio-muted">
          Most orders are one copy. Say what changes when they are not.
        </p>
        <div className="flex flex-wrap gap-4">
          <Field id="pr-b5" label="From 5 copies, per page off" type="number" defaultValue="3" />
          <Field id="pr-b20" label="From 20 copies, per page off" type="number" defaultValue="6" />
        </div>
      </section>

      <section className={`${CARD} mt-4 p-[22px]`} aria-label="What is included">
        <h2 className="font-ui text-base font-semibold text-studio-ink">What that includes</h2>
        <p className="mb-3 mt-1 font-ui text-[13px] text-studio-muted">
          With a hundred shops competing, this is what wins the job.
        </p>
        <textarea
          id="pr-inc"
          rows={3}
          className={`${FIELD} resize-y py-3`}
          defaultValue="Matt lamination on every cover at no extra charge. Trimmed and shrink wrapped. A proof photographed and sent before anything goes out on a first job for a new book."
        />
      </section>

      <div
        role="status"
        className="mt-4 rounded-xl border border-studio-line bg-studio-card px-4 py-3.5"
      >
        <p className="font-ui text-[13px] text-studio-muted">
          So a 32 page full colour comic, saddle stitched, one copy, packed:
        </p>
        <p className="mt-1 font-ui text-[22px] font-semibold tabular-nums text-studio-ink">
          {naira(worked)}
        </p>
        <p className="mt-1 font-ui text-xs text-studio-muted">
          32 × {naira(price.colour)} + {naira(price.saddle)} binding + {naira(price.pack)} packing.
          Change a number above and this moves.
        </p>
      </div>
    </Setup>
  );
}

// 8.
export function Payment({ next, back }) {
  return (
    <Setup
      step={7}
      title="Getting paid"
      lead="Monthly, against what you printed. A reprint under the agreement is not billed."
      onNext={next}
      nextLabel="Send for review"
      onBack={back}
    >
      <section className={`${CARD} p-[22px]`} aria-label="Bank">
        <div className="flex flex-wrap gap-4">
          <div className="min-w-0 flex-[999_1_220px]">
            <label className={LABEL} htmlFor="b-bank">
              Bank
            </label>
            <select id="b-bank" className={FIELD} defaultValue="Zenith Bank">
              <option>Zenith Bank</option>
              <option>GTBank</option>
              <option>Access Bank</option>
              <option>First Bank</option>
              <option>Kuda</option>
            </select>
          </div>
          <Field id="b-acct" label="Account number" placeholder="0123456789" />
        </div>
        <div className="mt-4">
          <Field
            id="b-name"
            label="Account name"
            placeholder="iPrints Nigeria Limited"
            hint="It has to match the registered company name. A mismatch is the usual reason a payout bounces."
          />
        </div>
        <p className="mt-4 flex items-start gap-2 font-ui text-xs leading-relaxed text-studio-muted">
          <Shield tone="#6b6459" size={15} />
          We never ask for a card, a PIN or a BVN. Nobody from VantaOrigin will ever ring you for
          one either.
        </p>
      </section>
    </Setup>
  );
}

// 9. Verification. A shop we have never met is about to hold strangers'
// home addresses, so somebody looks before it goes live.
export function Verification({ next, demo, set }) {
  const done = Boolean(demo.verified);

  const checks = [
    ["Agreement accepted", true],
    ["Company details given", true],
    ["Certificate uploaded", true],
    ["Bank name matches the company", done],
    ["Someone here has looked", done],
  ];

  return (
    <PrinterFrame>
      <div className="mx-auto max-w-[620px] text-center">
        <span
          className={`mx-auto flex size-16 items-center justify-center rounded-full ${
            done ? "bg-studio-good" : "bg-studio-note-soft"
          }`}
        >
          {done ? <Tick tone="#ffffff" size={30} weight={2.6} /> : <Clock size={28} />}
        </span>
        <h1 className={`${H1} mt-5`}>{done ? "You are live" : "With us for review"}</h1>
        <p className="mx-auto mt-2 max-w-[460px] font-ui text-base leading-relaxed text-studio-muted">
          {done
            ? "Jobs will start arriving. You can pause at any time if the week gets away from you."
            : "We check every shop before it can be offered to a reader. Usually a day, two at most, and we will email either way."}
        </p>
      </div>

      <section className={`${CARD} mx-auto mt-7 max-w-[520px] p-5`} aria-label="Checks">
        {checks.map(([name, ok]) => (
          <div key={name} className="flex items-center gap-3 border-t border-studio-line py-3 first:border-t-0 first:pt-0">
            <span
              className={`flex size-5 shrink-0 items-center justify-center rounded-full ${
                ok ? "bg-studio-good" : "border border-studio-edge bg-studio-card"
              }`}
            >
              {ok && <Tick tone="#ffffff" size={12} weight={3} />}
            </span>
            <span
              className={`font-ui text-sm ${ok ? "text-studio-body" : "text-studio-muted"}`}
            >
              {name}
            </span>
          </div>
        ))}
      </section>

      <div className="mx-auto mt-6 flex max-w-[520px] flex-wrap justify-center gap-3">
        {done ? (
          <button type="button" className={BTN} onClick={next}>
            See your jobs
          </button>
        ) : (
          <button type="button" className={BTN} onClick={() => set({ verified: true })}>
            Approve this shop
          </button>
        )}
      </div>
      {!done && (
        <p className="mx-auto mt-3 max-w-[520px] text-center font-ui text-xs text-studio-muted">
          That button is ours, not theirs. It is here so you can see both sides of this screen.
        </p>
      )}
    </PrinterFrame>
  );
}

// ---- Part B: running the shop ----

// 10.
export function Jobs({ next, goTo, demo }) {
  const paused = Boolean(demo.paused);

  const jobs = [
    {
      title: "Urokojin, Vol. 1",
      ref: "VO-1039",
      spec: "Full colour comic · 6.625 × 10.25in · 32 pages",
      copies: "1 copy",
      to: "To Ikeja, Lagos",
      waited: "Waiting 2 days",
      late: true,
    },
    {
      title: "Urokojin, Vol. 1",
      ref: "VO-1043",
      spec: "Full colour comic · 6.625 × 10.25in · 32 pages",
      copies: "1 copy",
      to: "To Yaba, Lagos",
      waited: "Came in 4 hours ago",
    },
    {
      title: "Atlas Veyron",
      ref: "VO-1045",
      spec: "B&W paperback · 6 × 9in · 180 pages",
      copies: "1 copy",
      to: "To Surulere, Lagos · replacing a damaged copy, no charge",
      waited: "Came in today",
      reprint: true,
    },
  ];

  return (
    <PrinterFrame wide>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={H1}>Jobs to print</h1>
          <p className={LEAD}>Oldest first. Somebody has been waiting for each of these.</p>
        </div>
        <button type="button" className={BTN_QUIET} onClick={() => goTo("Capacity")}>
          {paused ? "You are paused" : "Pause new jobs"}
        </button>
      </div>

      {paused && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-studio-note-line border-l-4 border-l-studio-warn bg-studio-note-soft px-4 py-3.5"
        >
          <Warn />
          <p className="font-ui text-[13px] leading-relaxed text-studio-note-ink">
            New jobs are paused, so readers are not being offered you. The three below still need
            printing.
          </p>
        </div>
      )}

      <div className="mt-[18px] flex flex-wrap gap-2">
        {[
          ["To print", 3, true],
          ["Printed, to collect", 2],
          ["Gone", 29],
        ].map(([name, count, on]) => (
          <span
            key={name}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 font-ui text-sm font-medium ${
              on
                ? "border-studio-brand bg-studio-brand-soft text-studio-brand"
                : "border-studio-edge bg-studio-card text-studio-body"
            }`}
          >
            {name} <span className="tabular-nums opacity-70">{count}</span>
          </span>
        ))}
      </div>

      <div className="mt-[18px] flex flex-col gap-3.5">
        {jobs.map((job) => (
          <article
            key={job.ref}
            className={`flex flex-wrap items-center gap-[18px] rounded-xl border bg-studio-card px-5 py-[18px] ${
              job.late ? "border-studio-note-line" : "border-studio-line"
            }`}
          >
            <div className="min-w-0 flex-[999_1_280px]">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-ui text-[17px] font-semibold text-studio-ink">{job.title}</h2>
                <span className="font-ui text-[13px] tabular-nums text-studio-muted">
                  {job.ref}
                </span>
                {job.reprint && (
                  <span className="rounded-full bg-studio-brand-soft px-2.5 py-0.5 font-ui text-xs font-semibold text-studio-brand">
                    Reprint
                  </span>
                )}
              </div>
              <p className="mt-1.5 font-ui text-sm">
                {job.spec} · <strong className="text-studio-ink">{job.copies}</strong>
              </p>
              <p className="mt-1.5 font-ui text-[13px] text-studio-muted">{job.to}</p>
            </div>

            <p
              className={`shrink-0 font-ui text-[13px] ${
                job.late
                  ? "inline-flex items-center gap-1.5 font-semibold text-studio-warn"
                  : "text-studio-muted"
              }`}
            >
              {job.late && <Clock size={14} />}
              {job.waited}
            </p>

            <button
              type="button"
              onClick={job.reprint ? () => goTo("A reprint") : next}
              className={job.late ? BTN : BTN_QUIET}
            >
              Open the job
            </button>
          </article>
        ))}
      </div>

      <section className={`${CARD} mt-[26px] px-5 py-[18px]`} aria-label="Getting paid">
        <h2 className="mb-2 font-ui text-[15px] font-semibold text-studio-ink">
          What you are owed
        </h2>
        <p className="font-ui text-sm leading-relaxed">
          <strong className="tabular-nums text-studio-ink">{naira(38200)}</strong> for 11 jobs
          printed since the last payment.
        </p>
        <button
          type="button"
          className="mt-2 font-ui text-[13px] font-medium text-studio-brand hover:text-studio-brand-dark"
          onClick={() => goTo("Earnings and your record")}
        >
          See the breakdown
        </button>
      </section>
    </PrinterFrame>
  );
}

// 11.
export function Job({ next, goTo }) {
  const spec = [
    ["Copies", "1"],
    ["Trim size", "6.625 × 10.25 in"],
    ["Pages", "32"],
    ["Interior", "Full colour"],
    ["Binding", "Saddle stitch"],
    ["Cover", "Gloss, single sided"],
  ];

  const files = [
    ["Interior", "32 pages · 48.2 MB"],
    ["Cover, full wrap with bleed", "11.2 MB"],
  ];

  return (
    <PrinterFrame wide>
      <button
        type="button"
        onClick={() => goTo("Jobs to print")}
        className="font-ui text-[13px] font-medium text-studio-brand hover:text-studio-brand-dark"
      >
        &larr; All jobs
      </button>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={H1}>Urokojin, Vol. 1</h1>
          <p className={LEAD}>
            Job <span className="tabular-nums">VO-1039</span> · came in 15 November
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-studio-note-line bg-studio-note-soft px-3.5 py-2 font-ui text-[13px] font-semibold text-studio-warn">
          <Clock size={14} />
          Waiting 2 days
        </span>
      </div>

      <div className="mt-[22px] flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_400px] flex-col gap-4">
          <section className={`${CARD} p-5`} aria-label="The files">
            <h2 className="mb-3.5 font-ui text-base font-semibold text-studio-ink">The files</h2>
            {files.map(([name, size]) => (
              <div
                key={name}
                className="mb-2.5 flex flex-wrap items-center gap-3 rounded-[10px] border border-studio-line p-3.5"
              >
                <div className="min-w-0 flex-[999_1_160px]">
                  <p className="font-ui text-sm font-medium text-studio-ink">{name}</p>
                  <p className="mt-0.5 font-ui text-xs text-studio-muted">{size}</p>
                </div>
                <button type="button" className={BTN_QUIET}>
                  Download
                </button>
              </div>
            ))}
            <p className="mt-3.5 flex items-center gap-2 font-ui text-xs leading-relaxed text-studio-warn">
              <Clock size={15} />
              These links die in 28 minutes and are only for this job. Press again for new ones.
            </p>
          </section>

          <section className={`${CARD} p-5`} aria-label="Print it like this">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Print it like this</h2>
            <div className="mt-1.5">
              {spec.map(([key, value], at) => (
                <div
                  key={key}
                  className={`flex justify-between gap-4 py-2.5 font-ui text-sm ${
                    at === 0 ? "" : "border-t border-studio-line"
                  }`}
                >
                  <span className="text-studio-muted">{key}</span>
                  <span className={at === 0 ? "font-semibold tabular-nums text-studio-ink" : ""}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3.5 font-ui text-[13px] leading-relaxed text-studio-muted">
              If the file does not match this, stop and tell us rather than guessing. A wrong trim
              is a reprint at your cost.
            </p>
          </section>
        </div>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <section className={`${CARD} p-5`} aria-label="Send it to">
            <h2 className="mb-3 font-ui text-[15px] font-semibold text-studio-ink">Send it to</h2>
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
            <p className="mt-3 border-t border-studio-line pt-3 font-ui text-[13px] text-studio-muted">
              Courier: <strong className="text-studio-ink">GIG Logistics</strong>, booked by us.
              They collect from you.
            </p>
            <button type="button" className={`${BTN_QUIET} mt-3 w-full`}>
              Print the address label
            </button>
          </section>

          <section className={`${CARD} p-5`} aria-label="When it is done">
            <h2 className="font-ui text-[15px] font-semibold text-studio-ink">When it is done</h2>
            <p className="mb-3.5 mt-1.5 font-ui text-[13px] leading-relaxed text-studio-muted">
              Tell us at each point. The reader is watching this move.
            </p>
            <button type="button" className={`${BTN} w-full`} onClick={next}>
              I have started printing
            </button>
            <button type="button" className={`${BTN_QUIET} mt-2.5 w-full`} onClick={next}>
              Handed to the courier
            </button>
            <div className="mt-3.5 border-t border-studio-line pt-3.5">
              <label className={LABEL} htmlFor="tracking">
                Their tracking number
              </label>
              <input id="tracking" className={FIELD} placeholder="GIG4471902" />
            </div>
          </section>

          <section className={`${CARD} p-5`} aria-label="A problem">
            <h2 className="font-ui text-[15px] font-semibold text-studio-ink">
              Something wrong with the job?
            </h2>
            <p className="mb-3 mt-1.5 font-ui text-[13px] leading-relaxed text-studio-muted">
              A file that will not open, a trim that does not match, paper you have run out of.
            </p>
            <button
              type="button"
              onClick={() => goTo("Turning a job down")}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] border border-studio-bad bg-studio-card font-ui text-sm font-semibold text-studio-bad"
            >
              <Warn tone="#b91c1c" size={15} />
              Send it back to us
            </button>
          </section>
        </div>
      </div>
    </PrinterFrame>
  );
}

// 12. Handing a job back. One button with nowhere to go was the old
// version, and a shop with no way to refuse quietly either prints
// something wrong or goes silent.
export function Decline({ next, back, demo, set }) {
  const reasons = [
    ["The file will not open", "Corrupt, password locked, or not a PDF at all."],
    ["The trim does not match", "What arrived is not the size the job says."],
    ["Pages do not divide by four", "Saddle stitch folds in fours. This one cannot."],
    ["Out of that paper", "You will have it again, but not today."],
    ["Too busy this week", "Nothing wrong with the job. It should go to somebody else."],
    ["Something else", "Tell us and we will read it."],
  ];
  const picked = demo.reason ?? reasons[0][0];

  return (
    <PrinterFrame>
      <button
        type="button"
        onClick={back}
        className="font-ui text-[13px] font-medium text-studio-brand hover:text-studio-brand-dark"
      >
        &larr; Back to the job
      </button>

      <h1 className={`${H1} mt-3`}>Send VO-1039 back</h1>
      <p className={LEAD}>
        It goes to another shop in Lagos, and the reader is told it is taking a little longer.
      </p>

      <section className={`${CARD} mt-6 p-5`} aria-label="Why">
        <h2 className="mb-3.5 font-ui text-base font-semibold text-studio-ink">What happened?</h2>
        <div role="radiogroup" aria-label="Why" className="flex flex-col gap-2.5">
          {reasons.map(([name, note]) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={name === picked}
              onClick={() => set({ reason: name })}
              className={`w-full rounded-[10px] border px-4 py-3 text-left transition-colors ${
                name === picked
                  ? "border-studio-brand bg-night-picked outline outline-1 outline-studio-brand"
                  : "border-studio-edge bg-studio-card hover:bg-studio-paper"
              }`}
            >
              <p className="font-ui text-sm font-medium text-studio-ink">{name}</p>
              <p className="mt-0.5 font-ui text-xs leading-relaxed text-studio-muted">{note}</p>
            </button>
          ))}
        </div>

        <div className="mt-4">
          <label className={LABEL} htmlFor="d-note">
            Anything we should pass on
          </label>
          <textarea
            id="d-note"
            rows={3}
            className={`${FIELD} resize-y py-3`}
            placeholder="The interior opens but every page is 5mm short on the bleed."
          />
        </div>
      </section>

      <div
        role="note"
        className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-studio-line bg-studio-card px-4 py-3.5"
      >
        <Shield tone="#6b6459" size={16} />
        <p className="font-ui text-[13px] leading-relaxed text-studio-muted">
          Handing a job back is not held against you. Printing something you knew was wrong is.
        </p>
      </div>

      <button type="button" className={`${BTN} mt-5`} onClick={next}>
        Send it back
      </button>
    </PrinterFrame>
  );
}

// 13. The reprint. The agreement promises one; there was no screen for it.
export function Reprint({ next, back }) {
  return (
    <PrinterFrame wide>
      <button
        type="button"
        onClick={back}
        className="font-ui text-[13px] font-medium text-studio-brand hover:text-studio-brand-dark"
      >
        &larr; All jobs
      </button>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={H1}>Atlas Veyron, again</h1>
          <p className={LEAD}>
            Job <span className="tabular-nums">VO-1045</span> · a reprint of VO-1038
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-studio-brand-soft px-3.5 py-2 font-ui text-[13px] font-semibold text-studio-brand">
          No charge
        </span>
      </div>

      <div className="mt-[22px] flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_400px] flex-col gap-4">
          <section className={`${CARD} p-5`} aria-label="What went wrong">
            <h2 className="font-ui text-base font-semibold text-studio-ink">
              What the reader said
            </h2>
            <blockquote className="mt-3 border-l-[3px] border-studio-note-line bg-studio-note-soft px-4 py-3 font-ui text-sm leading-relaxed text-studio-note-ink">
              The spine is creased right through and about ten pages have come loose at the
              bottom. It looks like it was dropped before it was wrapped.
            </blockquote>
            <div className="mt-3.5 flex gap-2.5">
              {[0, 1, 2].map((n) => (
                <div
                  key={n}
                  className="h-20 w-24 rounded-lg border border-studio-line bg-studio-shelf"
                  aria-hidden="true"
                />
              ))}
            </div>
            <p className="mt-3.5 font-ui text-[13px] leading-relaxed text-studio-muted">
              Their photographs. Worth a look before you run it again: if the fault was the file
              rather than the binding, tell us instead of reprinting the same problem.
            </p>
          </section>

          <section className={`${CARD} p-5`} aria-label="The files">
            <h2 className="font-ui text-base font-semibold text-studio-ink">The same files</h2>
            <p className="mb-3 mt-1 font-ui text-[13px] text-studio-muted">
              Unchanged since the first run. New links, same 30 minutes.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" className={BTN_QUIET}>
                Interior
              </button>
              <button type="button" className={BTN_QUIET}>
                Cover
              </button>
            </div>
          </section>
        </div>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <section className={`${CARD} p-5`} aria-label="Where">
            <h2 className="mb-3 font-ui text-[15px] font-semibold text-studio-ink">
              Same reader, same address
            </h2>
            <p className="font-ui text-sm leading-relaxed">
              T. Adeyemi
              <br />
              9 Bode Thomas Street
              <br />
              Surulere, Lagos
            </p>
            <p className="mt-3 border-t border-studio-line pt-3 font-ui text-[13px] text-studio-muted">
              They keep the damaged copy. Do not ask for it back.
            </p>
          </section>

          <section className={`${CARD} p-5`} aria-label="Cost">
            <h2 className="font-ui text-[15px] font-semibold text-studio-ink">What this costs</h2>
            <p className="mt-2 font-ui text-sm leading-relaxed">
              Nothing, to anybody. You are not billing us for it and we are not charging the
              reader again. It is the part of the agreement that costs you money, and it is why
              the agreement is four pages rather than one.
            </p>
          </section>

          <button type="button" className={`${BTN} w-full`} onClick={next}>
            I have started reprinting
          </button>
        </div>
      </div>
    </PrinterFrame>
  );
}

// 14. Capacity. The sharpest thing missing: a shop with no way to say
// "full" is still offered to readers, who pick it, and the order lands
// where nobody can print it. That breaks a reader's week, not a
// printer's day.
export function Capacity({ next, demo, set }) {
  const paused = Boolean(demo.paused);
  const [cap, setCap] = useState(demo.cap ?? 12);

  return (
    <PrinterFrame>
      <h1 className={H1}>How much can you take?</h1>
      <p className={LEAD}>
        Change this whenever. A shop that goes quiet because it is full looks the same to us as a
        shop that has stopped caring, and they are not the same thing.
      </p>

      <section className={`${CARD} mt-6 p-5`} aria-label="Pause">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-ui text-base font-semibold text-studio-ink">
              {paused ? "New jobs are paused" : "Taking new jobs"}
            </h2>
            <p className="mt-1 font-ui text-[13px] leading-relaxed text-studio-muted">
              {paused
                ? "Readers are not being offered you. Anything already with you still needs printing."
                : "Readers near you can pick you at checkout."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!paused}
            onClick={() => set({ paused: !paused })}
            className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
              paused ? "bg-studio-edge" : "bg-studio-good"
            }`}
          >
            <span className="sr-only">{paused ? "Start taking jobs" : "Pause new jobs"}</span>
            <span
              aria-hidden="true"
              className={`absolute top-1 size-6 rounded-full bg-white transition-all ${
                paused ? "left-1" : "left-7"
              }`}
            />
          </button>
        </div>
      </section>

      <section className={`${CARD} mt-4 p-5`} aria-label="Weekly cap">
        <h2 className="font-ui text-base font-semibold text-studio-ink">Most jobs in a week</h2>
        <p className="mb-4 mt-1 font-ui text-[13px] leading-relaxed text-studio-muted">
          We stop offering you once you hit this, and start again on Monday. Four this week so
          far.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <input
            id="cap"
            type="range"
            min="1"
            max="40"
            value={cap}
            onChange={(event) => {
              setCap(Number(event.target.value));
              set({ cap: Number(event.target.value) });
            }}
            className="h-2 min-w-[220px] flex-[999_1_220px] accent-studio-brand"
          />
          <span className="font-ui text-[22px] font-semibold tabular-nums text-studio-ink">
            {cap}
          </span>
        </div>
        <label className="sr-only" htmlFor="cap">
          Most jobs in a week
        </label>
      </section>

      <section className={`${CARD} mt-4 p-5`} aria-label="Closed">
        <h2 className="font-ui text-base font-semibold text-studio-ink">Days you are shut</h2>
        <p className="mb-3.5 mt-1 font-ui text-[13px] text-studio-muted">
          Public holidays, stocktaking, a week off. We route around them rather than letting a job
          sit.
        </p>
        <div className="flex flex-wrap gap-4">
          <Field id="cl-from" label="From" type="date" />
          <Field id="cl-to" label="To" type="date" />
        </div>
        <button type="button" className={`${BTN_QUIET} mt-4`}>
          Add those days
        </button>
      </section>

      <button type="button" className={`${BTN} mt-5`} onClick={next}>
        Save
      </button>
    </PrinterFrame>
  );
}

// 15. What they are owed, and what we think of them. The second half
// matters: a shop sees our judgement only when we act on it, which is too
// late to do anything about.
export function Money({ goTo }) {
  const rows = [
    ["November", "11 jobs", "₦38,200", "Due 1 December", "warn"],
    ["October", "14 jobs", "₦47,900", "Paid 1 November", "good"],
    ["September", "9 jobs", "₦31,400", "Paid 1 October", "good"],
  ];

  const record = [
    ["What readers gave you", "4.8 from 92", "Shown on your card when somebody is choosing."],
    ["Jobs printed", "34", null],
    ["On time", "32 of 34", "Two were late by a day in October."],
    ["Reprints", "1", "One in 34. The agreement expects some."],
    ["Handed back", "2", "Both were files that would not open. Neither counted against you."],
  ];

  // Only from readers who received a copy, so there is nothing to game.
  const said = [
    ["Printed well", 71],
    ["Well packed", 64],
    ["Arrived early", 38],
    ["Colours true to the file", 29],
  ];

  return (
    <PrinterFrame wide>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className={H1}>Earnings and your record</h1>
          <p className={LEAD}>What you are owed, and what we see when we look at you.</p>
        </div>
        <button type="button" onClick={() => goTo("Request a payment")} className={BTN}>
          Withdraw
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-start gap-5">
        <section
          className={`${CARD} min-w-0 flex-[999_1_380px] overflow-hidden`}
          aria-label="Payments"
        >
          <div className="border-b border-studio-line px-5 py-4">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Payments</h2>
            <p className="mt-1 font-ui text-[13px] text-studio-muted">
              Into Zenith ····8820, on the first of the month.
            </p>
          </div>
          <table className="w-full border-collapse">
            <tbody>
              {rows.map(([month, jobs, amount, state, tone]) => (
                <tr key={month}>
                  <td className="border-b border-studio-line px-5 py-3.5 font-ui text-sm">
                    <span className="block font-medium text-studio-ink">{month}</span>
                    <span className="block font-ui text-xs text-studio-muted">{jobs}</span>
                  </td>
                  <td className="border-b border-studio-line px-5 py-3.5 text-right font-ui text-sm font-semibold tabular-nums text-studio-ink">
                    {amount}
                  </td>
                  <td className="border-b border-studio-line px-5 py-3.5 text-right">
                    <span
                      className={`inline-flex items-center gap-1.5 font-ui text-[13px] font-medium ${
                        tone === "good" ? "text-studio-good" : "text-studio-warn"
                      }`}
                    >
                      {tone === "good" ? <Tick size={14} /> : <Clock size={14} />}
                      {state}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-5 py-4">
            <button type="button" className={BTN_QUIET}>
              Download a statement
            </button>
          </div>
        </section>

        <section className={`${CARD} min-w-0 flex-[1_1_300px] p-5`} aria-label="Your record">
          <h2 className="font-ui text-base font-semibold text-studio-ink">Your record</h2>
          <p className="mb-3.5 mt-1 font-ui text-[13px] leading-relaxed text-studio-muted">
            The same numbers we look at. No surprises in a review.
          </p>
          {record.map(([name, value, note]) => (
            <div key={name} className="border-t border-studio-line py-3">
              <div className="flex justify-between gap-3 font-ui text-sm">
                <span>{name}</span>
                <span className="font-semibold tabular-nums text-studio-ink">{value}</span>
              </div>
              {note && <p className="mt-0.5 font-ui text-xs text-studio-muted">{note}</p>}
            </div>
          ))}
          <p className="mt-3 flex items-start gap-2 border-t border-studio-line pt-3 font-ui text-xs leading-relaxed text-studio-muted">
            <Box tone="#6b6459" size={15} />
            Two reprints in forty is a conversation, not a removal. We would ring you first.
          </p>
        </section>

        <section className={`${CARD} min-w-0 flex-[1_1_300px] p-5`} aria-label="What readers said">
          <h2 className="font-ui text-base font-semibold text-studio-ink">What readers said</h2>
          <p className="mb-3.5 mt-1 font-ui text-[13px] leading-relaxed text-studio-muted">
            Only from people who received a copy, so there is nothing to game. Asked once, two
            days after it lands.
          </p>
          {said.map(([tag, count]) => (
            <div key={tag} className="border-t border-studio-line py-2.5">
              <div className="mb-1.5 flex justify-between gap-3 font-ui text-[13px]">
                <span>{tag}</span>
                <span className="tabular-nums text-studio-muted">{count}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-studio-shelf">
                <div
                  className="h-full rounded-full bg-studio-brand"
                  style={{ width: `${Math.round((count / 92) * 100)}%` }}
                />
              </div>
            </div>
          ))}
          <p className="mt-3 border-t border-studio-line pt-3 font-ui text-xs leading-relaxed text-studio-muted">
            A reader rates the printing and the delivery, never the book. Somebody who disliked
            the story cannot take it out on you.
          </p>
        </section>
      </div>
    </PrinterFrame>
  );
}

// Withdrawing, identical to the creator's. A shop that cannot get its
// money out on its own schedule is a shop that chases you by phone.
export function RequestPayment({ next, goTo, demo, set }) {
  return (
    <PrinterFrame wide>
      <h1 className={H1}>Request a payment</h1>
      <p className={LEAD}>What you have earned, out when you want it.</p>
      <RequestBody
        available={3820000}
        held={960000}
        heldWhy="December is still running. It frees on the first of the month, the same as November did."
        account="Zenith ····8820, Printfactory Ltd"
        demo={demo}
        set={set}
        next={next}
      />
    </PrinterFrame>
  );
}

export function Requested({ goTo, demo }) {
  return (
    <PrinterFrame wide>
      <h1 className={H1}>Payment requested</h1>
      <p className={LEAD}>Asked for just now. Nothing else is needed from you.</p>
      <RequestedBody
        demo={demo}
        goTo={goTo}
        backTo="Earnings and your record"
        fallback={shareOf(3820000, 50)}
      />
    </PrinterFrame>
  );
}
