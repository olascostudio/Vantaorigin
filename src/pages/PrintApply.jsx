// A print shop asking to work with us.
//
// Public, because the only way in before this was an invitation link, and
// a shop that found us on its own had nowhere to knock. It asks what the
// prototype's printer flow asks, in the order it asks it, minus the two
// screens that cannot exist yet: there is no account at this point, and no
// bank details are taken, because an application we may turn down should
// not leave us holding somebody's account number. Those are asked once a
// shop is approved and signed in, on /print/payouts.
//
// It keeps a draft in the browser between steps, so a shop that closes
// the tab halfway through does not start again, and posts the finished
// thing to /printer-applications. The last screen says plainly that a
// person reads it, because one does: approving it is a decision, not a
// check somebody automated.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { usePageMeta } from "../data/pageMeta";
import { Skeleton } from "../components/Loading.jsx";
import { PRINT_UI as UI } from "./PrintPayouts.jsx";
import { digitsOnly, NIN_DIGITS } from "../data/banks.js";
import logoMark from "../assets/landing/hero/logo-mark.svg";
import {
  FORMATS,
  COUNTRIES,
  GUIDE,
  blankApplication,
  loadApplication,
  saveDraft,
  submitApplication,
  startOver,
} from "../data/printerApplication.js";

const STEPS = [
  "The shop",
  "Who you are",
  "What you run",
  "What you can print",
  "Your prices",
  "Check and send",
];

const naira = (n) => `₦${Number(n || 0).toLocaleString()}`;
const num = (text) => Number(String(text ?? "").replace(/[^0-9]/g, "") || 0);

// What each step will not let past. Kept here, away from the markup, so
// the rules can be read in one place and tested without a browser.
export function checkStep(at, form) {
  const bad = {};
  if (at === 0) {
    if (!form.tradingName.trim()) bad.tradingName = "The name over the door, or on the invoice.";
    if (digitsOnly(form.phone).length < 10)
      bad.phone = "A phone number we can reach you on, including the area code.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      bad.email = "We answer by email, so it has to be one that works.";
    if (!form.street.trim()) bad.street = "Where the courier comes.";
    if (!form.city.trim()) bad.city = "The city or town.";
  }
  if (at === 1) {
    if (form.kind === "person") {
      if (!form.fullName.trim()) bad.fullName = "Your full name, as your bank has it.";
      if (digitsOnly(form.nin).length !== NIN_DIGITS)
        bad.nin = `A NIN is ${NIN_DIGITS} digits. Yours has ${digitsOnly(form.nin).length}.`;
    } else {
      if (!form.companyName.trim())
        bad.companyName = "The name exactly as the certificate reads.";
      if (!form.rcNumber.trim()) bad.rcNumber = "The registration number on the certificate.";
    }
  }
  if (at === 2) {
    if (!form.presses.trim())
      bad.presses = "Roughly what you print on. Nobody is checking serial numbers.";
  }
  if (at === 3) {
    if (form.formats.length === 0)
      bad.formats = "Tick at least one, or there is no job we can offer you.";
    if (num(form.minPages) < 1) bad.minPages = "The fewest pages you will bind.";
    if (num(form.maxPages) < num(form.minPages))
      bad.maxPages = "The most pages cannot be fewer than the fewest.";
    if (num(form.turnaround) < 1)
      bad.turnaround = "At least one working day. A reader's delivery estimate is built from this.";
  }
  if (at === 4) {
    for (const [key, label] of [
      ["mono", "a mono page"],
      ["colour", "a colour page"],
      ["saddle", "saddle stitching"],
      ["perfect", "perfect binding"],
      ["pack", "packing a parcel"],
    ]) {
      if (num(form[key]) <= 0) bad[key] = `What you charge for ${label}.`;
    }
  }
  return bad;
}

function Field({ id, label, hint, guide, problem, ...rest }) {
  return (
    <div className="min-w-0 flex-[999_1_220px]">
      <label className={UI.LABEL} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={UI.FIELD}
        aria-invalid={problem ? "true" : undefined}
        aria-describedby={problem ? `${id}-problem` : undefined}
        {...rest}
      />
      {guide && <p className="mt-1.5 font-ui text-xs text-studio-brand">Our guide: {guide}</p>}
      {problem ? (
        <p id={`${id}-problem`} role="alert" className={`mt-1.5 font-ui text-xs ${UI.bad}`}>
          {problem}
        </p>
      ) : (
        hint && <p className={`mt-1.5 font-ui text-xs ${UI.hint}`}>{hint}</p>
      )}
    </div>
  );
}

function Area({ id, label, hint, problem, rows = 3, ...rest }) {
  return (
    <div className="min-w-0">
      <label className={UI.LABEL} htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        className={`${UI.FIELD} resize-y py-3`}
        aria-invalid={problem ? "true" : undefined}
        {...rest}
      />
      {problem ? (
        <p role="alert" className={`mt-1.5 font-ui text-xs ${UI.bad}`}>
          {problem}
        </p>
      ) : (
        hint && <p className={`mt-1.5 font-ui text-xs ${UI.hint}`}>{hint}</p>
      )}
    </div>
  );
}

const Row = ({ label, value }) => (
  <div className={`flex flex-wrap justify-between gap-x-6 gap-y-1 border-t py-2.5 ${UI.divider}`}>
    <span className={`font-ui text-sm ${UI.note}`}>{label}</span>
    <span className={`font-ui text-sm font-medium ${UI.strong}`}>{value || "Not given"}</span>
  </div>
);

export default function PrintApply() {
  const [form, setForm] = useState(null);
  const [at, setAt] = useState(0);
  const [bad, setBad] = useState({});
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  usePageMeta({
    title: "Print for VantaOrigin",
    description:
      "Apply to print books for VantaOrigin. You set your own prices and take the jobs you can.",
    canonicalPath: "/print/apply",
  });

  useEffect(() => {
    let off = false;
    loadApplication()
      .then((held) => {
        if (off) return;
        setSent(held.sent ?? null);
        setForm(held.draft ?? blankApplication());
      })
      .catch(() => !off && setForm(blankApplication()));
    return () => {
      off = true;
    };
  }, []);

  const set = (patch) => {
    setForm((current) => ({ ...current, ...patch }));
    // A field that has just been corrected should stop complaining.
    setBad((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key];
      return next;
    });
  };

  // A 32 page full colour comic, saddle stitched, one copy, packed. The
  // number a shop recognises, worked out from what they just typed.
  const worked = useMemo(
    () => (form ? 32 * num(form.colour) + num(form.saddle) + num(form.pack) : 0),
    [form],
  );

  const forward = async () => {
    const found = checkStep(at, form);
    setBad(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await saveDraft(form);
    } catch {
      // The draft is a convenience. Losing it must not stop the form.
    }
    setBusy(false);
    setAt((n) => Math.min(n + 1, STEPS.length - 1));
    window.scrollTo({ top: 0 });
  };

  const back = () => {
    setBad({});
    setAt((n) => Math.max(n - 1, 0));
    window.scrollTo({ top: 0 });
  };

  const send = async () => {
    setBusy(true);
    setProblem("");
    try {
      const held = await submitApplication(form);
      setSent(held.sent);
      window.scrollTo({ top: 0 });
    } catch (error) {
      setProblem(error.message || "That did not go through. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const again = async () => {
    await startOver();
    setSent(null);
    setForm(blankApplication());
    setAt(0);
  };

  const toggleFormat = (slug) =>
    set({
      formats: form.formats.includes(slug)
        ? form.formats.filter((row) => row !== slug)
        : [...form.formats, slug],
    });

  const who = form?.kind === "person" ? form.fullName : form?.companyName;

  return (
    <div className="min-h-screen bg-studio-paper">
      <header className={`border-b px-5 py-4 sm:px-8 ${UI.divider}`}>
        <Link to="/" className="flex items-center gap-2.5">
          <img src={logoMark} alt="" className="h-7 w-auto" aria-hidden="true" />
          <span className="font-ui text-base font-bold text-studio-ink">
            VantaOrigin <span className={UI.note}>for printers</span>
          </span>
        </Link>
      </header>

      <main className="mx-auto max-w-[1000px] px-5 pb-24 pt-10 sm:px-8">
        {!form ? (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        ) : sent ? (
          <div className="mx-auto max-w-[620px]">
            <h1 className="font-ui text-3xl font-bold text-studio-ink sm:text-[40px]">
              With us for review
            </h1>
            <p className={`mt-3 font-ui text-base leading-relaxed ${UI.note}`}>
              We check every shop before a reader can be offered it. Usually a day, two at most,
              and we email either way. Nothing else is needed from you now.
            </p>

            <section className={`${UI.CARD} mt-7 p-5`} aria-label="What you sent">
              <h2 className={UI.heading}>What you sent</h2>
              <div className="mt-3">
                <Row label="Shop" value={form.tradingName} />
                <Row
                  label={form.kind === "person" ? "Trading as" : "Registered name"}
                  value={who}
                />
                <Row
                  label="Where"
                  value={[form.area, form.city, form.country].filter(Boolean).join(", ")}
                />
                <Row label="We reply to" value={form.email} />
                <Row label="Formats" value={`${form.formats.length} of ${FORMATS.length}`} />
              </div>
            </section>

            <p className={`mt-6 font-ui text-sm leading-relaxed ${UI.hint}`}>
              No bank details were asked for here, on purpose. We ask where to pay you once you are
              approved and signed in, never before, and we never ask for a card, a PIN or a BVN.
              Nobody from VantaOrigin will ring you for one either.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/" className={UI.BTN}>
                Back to VantaOrigin
              </Link>
              <button type="button" className={UI.BTN_QUIET} onClick={again}>
                Send another shop
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-start gap-8">
            <nav aria-label="Applying" className="hidden w-[200px] shrink-0 lg:block">
              <ol className="flex flex-col gap-0.5">
                {STEPS.map((name, n) => {
                  const done = n < at;
                  const here = n === at;
                  return (
                    <li key={name}>
                      <button
                        type="button"
                        onClick={() => {
                          if (n < at) {
                            setBad({});
                            setAt(n);
                          }
                        }}
                        disabled={n > at}
                        aria-current={here ? "step" : undefined}
                        className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-1.5 text-left transition-colors enabled:hover:bg-studio-paper disabled:cursor-default"
                      >
                        <span
                          className={`flex size-6 shrink-0 items-center justify-center rounded-full font-ui text-[11px] font-semibold tabular-nums ${
                            done
                              ? "bg-studio-good text-white"
                              : here
                                ? "bg-studio-brand text-white"
                                : "bg-studio-line text-studio-muted"
                          }`}
                        >
                          {done ? "✓" : n + 1}
                        </span>
                        <span
                          className={`font-ui text-[13px] ${
                            here ? "font-semibold text-studio-ink" : UI.note
                          }`}
                        >
                          {name}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            <div className="min-w-0 flex-[999_1_420px]">
              <p className="font-ui text-[13px] font-semibold uppercase tracking-[0.08em] text-studio-brand">
                Step {at + 1} of {STEPS.length}
              </p>
              <h1 className="mt-1.5 font-ui text-3xl font-bold text-studio-ink sm:text-[34px]">
                {STEPS[at]}
              </h1>

              {at === 0 && (
                <>
                  <p className={`mt-2 font-ui text-base ${UI.note}`}>
                    Where the courier comes, and who they ask for.
                  </p>
                  <section className={`${UI.CARD} mt-6 p-5`} aria-label="The shop">
                    <div className="flex flex-wrap gap-4">
                      <Field
                        id="a-name"
                        label="Trading name"
                        placeholder="iPrints"
                        value={form.tradingName}
                        problem={bad.tradingName}
                        onChange={(e) => set({ tradingName: e.target.value })}
                      />
                      <Field
                        id="a-phone"
                        label="Phone"
                        inputMode="tel"
                        placeholder="0803 555 0110"
                        value={form.phone}
                        problem={bad.phone}
                        onChange={(e) => set({ phone: e.target.value })}
                      />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-4">
                      <Field
                        id="a-email"
                        label="Email"
                        type="email"
                        placeholder="shop@example.com"
                        hint="Our answer goes here, so use one somebody reads."
                        value={form.email}
                        problem={bad.email}
                        onChange={(e) => set({ email: e.target.value })}
                      />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-4">
                      <Field
                        id="a-street"
                        label="Street address"
                        placeholder="14 Herbert Macaulay Way"
                        value={form.street}
                        problem={bad.street}
                        onChange={(e) => set({ street: e.target.value })}
                      />
                      <Field
                        id="a-area"
                        label="Area"
                        placeholder="Yaba"
                        value={form.area}
                        onChange={(e) => set({ area: e.target.value })}
                      />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-4">
                      <Field
                        id="a-city"
                        label="City"
                        placeholder="Lagos"
                        value={form.city}
                        problem={bad.city}
                        onChange={(e) => set({ city: e.target.value })}
                      />
                      <div className="min-w-0 flex-[999_1_220px]">
                        <label className={UI.LABEL} htmlFor="a-country">
                          Country
                        </label>
                        <select
                          id="a-country"
                          className={UI.FIELD}
                          value={form.country}
                          onChange={(e) => set({ country: e.target.value })}
                        >
                          {COUNTRIES.map((name) => (
                            <option key={name}>{name}</option>
                          ))}
                        </select>
                        <p className={`mt-1.5 font-ui text-xs ${UI.hint}`}>
                          You are only offered jobs going to readers in this country.
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-4">
                      <Field
                        id="a-ask"
                        label="Who the courier asks for"
                        placeholder="Chidi, or the front desk"
                        hint="A name on the door saves a phone call at pickup."
                        value={form.askFor}
                        onChange={(e) => set({ askFor: e.target.value })}
                      />
                    </div>
                  </section>
                </>
              )}

              {at === 1 && (
                <>
                  <p className={`mt-2 font-ui text-base ${UI.note}`}>
                    We are paying somebody and handing them strangers' home addresses, so we need
                    to know who.
                  </p>
                  <section className={`${UI.CARD} mt-6 p-5`} aria-label="Person or company">
                    <h2 className={UI.heading}>Are you paid as yourself, or as a company?</h2>
                    <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                      {[
                        ["person", "Myself", "A person with a bank account."],
                        [
                          "company",
                          "A company",
                          "You invoice, you file returns, you have a certificate.",
                        ],
                      ].map(([value, name, says]) => {
                        const on = form.kind === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => set({ kind: value })}
                            className={`min-h-[44px] rounded-[10px] border px-4 py-3 text-left transition-colors ${
                              on ? UI.chosen : UI.unchosen
                            }`}
                          >
                            <span className="block font-ui text-sm font-semibold text-studio-ink">
                              {name}
                            </span>
                            <span className={`mt-0.5 block font-ui text-xs ${UI.note}`}>
                              {says}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className={`mt-5 border-t pt-5 ${UI.divider}`}>
                      {form.kind === "person" ? (
                        <div className="flex flex-wrap gap-4">
                          <Field
                            id="a-full"
                            label="Full name"
                            placeholder="Ola Oriola"
                            value={form.fullName}
                            problem={bad.fullName}
                            onChange={(e) => set({ fullName: e.target.value })}
                          />
                          <Field
                            id="a-nin"
                            label="NIN"
                            inputMode="numeric"
                            placeholder="12345678901"
                            hint={`${NIN_DIGITS} digits. Held for our own filings and shown to nobody.`}
                            value={form.nin}
                            problem={bad.nin}
                            onChange={(e) =>
                              set({ nin: digitsOnly(e.target.value).slice(0, NIN_DIGITS) })
                            }
                          />
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap gap-4">
                            <Field
                              id="a-legal"
                              label="Registered name"
                              placeholder="iPrints Nigeria Limited"
                              hint="Exactly as the certificate reads, even if you trade as something shorter."
                              value={form.companyName}
                              problem={bad.companyName}
                              onChange={(e) => set({ companyName: e.target.value })}
                            />
                            <Field
                              id="a-rc"
                              label="Registration number"
                              placeholder="RC 1234567"
                              hint="CAC in Nigeria. Companies House, CIPC or the local equivalent elsewhere."
                              value={form.rcNumber}
                              problem={bad.rcNumber}
                              onChange={(e) => set({ rcNumber: e.target.value })}
                            />
                          </div>
                          <div className="mt-4 flex flex-wrap gap-4">
                            <Field
                              id="a-tin"
                              label="Tax identification number"
                              placeholder="01234567-0001"
                              hint="Optional here. We ask again before the first payment."
                              value={form.tin}
                              onChange={(e) => set({ tin: e.target.value })}
                            />
                            <Field
                              id="a-vat"
                              label="VAT number"
                              placeholder="Leave blank if not registered"
                              value={form.vat}
                              onChange={(e) => set({ vat: e.target.value })}
                            />
                          </div>
                        </>
                      )}
                    </div>

                    <p className={`mt-5 font-ui text-xs leading-relaxed ${UI.hint}`}>
                      A reader never sees who printed their book unless something goes wrong with
                      it. We ask for no bank details on this form at all: that comes after you are
                      approved and signed in.
                    </p>
                  </section>
                </>
              )}

              {at === 2 && (
                <>
                  <p className={`mt-2 font-ui text-base ${UI.note}`}>
                    For our eyes, so we know who we are dealing with. It does not decide which
                    jobs you are offered: the next step does that.
                  </p>
                  <section
                    className={`${UI.CARD} mt-6 flex flex-col gap-4 p-5`}
                    aria-label="Machines"
                  >
                    <Area
                      id="a-presses"
                      label="Presses"
                      placeholder="Konica Minolta AccurioPress C4070, two of them. Heidelberg SM 52 for longer mono runs."
                      hint="Makes and models, roughly."
                      value={form.presses}
                      problem={bad.presses}
                      onChange={(e) => set({ presses: e.target.value })}
                    />
                    <Area
                      id="a-finishing"
                      label="Binding and finishing"
                      placeholder="Horizon saddle stitcher, perfect binder up to 50mm, laminator, guillotine. No foil or spot UV."
                      hint="What you cannot do matters as much as what you can."
                      value={form.finishing}
                      onChange={(e) => set({ finishing: e.target.value })}
                    />
                    <Area
                      id="a-note"
                      label="Anything else worth knowing"
                      rows={2}
                      placeholder="Closed Sundays. Colour work goes out on the Konica, so a big mono run will not hold it up."
                      value={form.shopNote}
                      onChange={(e) => set({ shopNote: e.target.value })}
                    />
                  </section>
                </>
              )}

              {at === 3 && (
                <>
                  <p className={`mt-2 font-ui text-base ${UI.note}`}>
                    This decides which jobs you are offered. Nothing outside it reaches you.
                  </p>
                  <section className={`${UI.CARD} mt-6 p-5`} aria-label="Formats">
                    <h2 className={UI.heading}>Formats</h2>
                    <p className={`mb-4 mt-1 font-ui text-[13px] ${UI.note}`}>
                      Our catalogue is fixed so that two shops can be compared on the same size.
                      Tick what you can make.
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {FORMATS.map((format) => {
                        const on = form.formats.includes(format.slug);
                        return (
                          <button
                            key={format.slug}
                            type="button"
                            role="checkbox"
                            aria-checked={on}
                            onClick={() => toggleFormat(format.slug)}
                            className={`flex min-h-[44px] items-start gap-3 rounded-[10px] border px-3.5 py-3 text-left transition-colors ${
                              on ? UI.chosen : UI.unchosen
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border font-ui text-[11px] ${
                                on
                                  ? "border-studio-brand bg-studio-brand text-white"
                                  : "border-studio-edge"
                              }`}
                            >
                              {on ? "✓" : ""}
                            </span>
                            <span className="min-w-0">
                              <span className="block font-ui text-sm font-medium text-studio-ink">
                                {format.name}
                              </span>
                              <span className={`block font-ui text-xs ${UI.note}`}>
                                {format.trim}, {format.bind}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {bad.formats ? (
                      <p role="alert" className={`mt-3 font-ui text-[13px] ${UI.bad}`}>
                        {bad.formats}
                      </p>
                    ) : (
                      <p className={`mt-3 font-ui text-[13px] ${UI.note}`}>
                        {form.formats.length} of {FORMATS.length} ticked.
                      </p>
                    )}
                  </section>

                  <section className={`${UI.CARD} mt-4 p-5`} aria-label="Pages and paper">
                    <h2 className={UI.heading}>Pages and paper</h2>
                    <div className="mt-4 flex flex-wrap gap-4">
                      <Field
                        id="a-min"
                        label="Fewest pages you will bind"
                        inputMode="numeric"
                        value={form.minPages}
                        problem={bad.minPages}
                        onChange={(e) => set({ minPages: digitsOnly(e.target.value).slice(0, 4) })}
                      />
                      <Field
                        id="a-max"
                        label="Most pages you will bind"
                        inputMode="numeric"
                        hint="A longer book simply shows fewer shops. It is not refused."
                        value={form.maxPages}
                        problem={bad.maxPages}
                        onChange={(e) => set({ maxPages: digitsOnly(e.target.value).slice(0, 4) })}
                      />
                    </div>
                    <div className="mt-4">
                      <Area
                        id="a-paper"
                        label="Paper you hold"
                        rows={2}
                        placeholder="100gsm and 130gsm silk for interiors. 250gsm and 300gsm board for covers, gloss or matt lamination."
                        value={form.paper}
                        onChange={(e) => set({ paper: e.target.value })}
                      />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-4">
                      <Field
                        id="a-turn"
                        label="Working days to print a single copy"
                        inputMode="numeric"
                        hint="A reader's delivery estimate is built from this, so be honest rather than hopeful."
                        value={form.turnaround}
                        problem={bad.turnaround}
                        onChange={(e) =>
                          set({ turnaround: digitsOnly(e.target.value).slice(0, 2) })
                        }
                      />
                      <Field
                        id="a-days"
                        label="Days you work"
                        placeholder="Monday to Saturday"
                        value={form.workingDays}
                        onChange={(e) => set({ workingDays: e.target.value })}
                      />
                    </div>
                  </section>
                </>
              )}

              {at === 4 && (
                <>
                  <p className={`mt-2 font-ui text-base ${UI.note}`}>
                    What you charge us. Nobody is bidding against you: a reader sees your price
                    beside the others and picks.
                  </p>

                  <div role="note" className={`${UI.CARD} mt-6 px-4 py-3.5`}>
                    <p className={`font-ui text-[13px] leading-relaxed ${UI.note}`}>
                      <strong className={UI.strong}>
                        Our guide for Nigeria is filled in below.
                      </strong>{" "}
                      Roughly {naira(2000)} for a ten page mono booklet, bound and packed. Change
                      anything that does not work for you. Materials cost differently from state to
                      state and we would rather have your real price than our tidy one.
                    </p>
                  </div>

                  <section className={`${UI.CARD} mt-4 p-5`} aria-label="Per page">
                    <h2 className={UI.heading}>Per page</h2>
                    <p className={`mb-4 mt-1 font-ui text-[13px] ${UI.note}`}>
                      One side of one sheet, printed. We multiply by the page count.
                    </p>
                    <div className="flex flex-wrap gap-4">
                      <Field
                        id="a-mono"
                        label="Mono"
                        inputMode="numeric"
                        guide={naira(GUIDE.mono)}
                        value={form.mono}
                        problem={bad.mono}
                        onChange={(e) => set({ mono: digitsOnly(e.target.value).slice(0, 6) })}
                      />
                      <Field
                        id="a-colour"
                        label="Full colour"
                        inputMode="numeric"
                        guide={naira(GUIDE.colour)}
                        value={form.colour}
                        problem={bad.colour}
                        onChange={(e) => set({ colour: digitsOnly(e.target.value).slice(0, 6) })}
                      />
                    </div>
                  </section>

                  <section className={`${UI.CARD} mt-4 p-5`} aria-label="Binding and packing">
                    <h2 className={UI.heading}>Binding and packing</h2>
                    <div className="mt-4 flex flex-wrap gap-4">
                      <Field
                        id="a-saddle"
                        label="Saddle stitch"
                        inputMode="numeric"
                        guide={naira(GUIDE.saddle)}
                        value={form.saddle}
                        problem={bad.saddle}
                        onChange={(e) => set({ saddle: digitsOnly(e.target.value).slice(0, 7) })}
                      />
                      <Field
                        id="a-perfect"
                        label="Perfect bound"
                        inputMode="numeric"
                        guide={naira(GUIDE.perfect)}
                        value={form.perfect}
                        problem={bad.perfect}
                        onChange={(e) => set({ perfect: digitsOnly(e.target.value).slice(0, 7) })}
                      />
                      <Field
                        id="a-pack"
                        label="Packing a parcel"
                        inputMode="numeric"
                        guide={naira(GUIDE.pack)}
                        value={form.pack}
                        problem={bad.pack}
                        onChange={(e) => set({ pack: digitsOnly(e.target.value).slice(0, 7) })}
                      />
                    </div>
                  </section>

                  <section className={`${UI.CARD} mt-4 p-5`} aria-label="What that includes">
                    <h2 className={UI.heading}>What that includes</h2>
                    <p className={`mb-3 mt-1 font-ui text-[13px] ${UI.note}`}>
                      With a hundred shops competing, this is what wins the job.
                    </p>
                    <Area
                      id="a-inc"
                      label="Included at no extra charge"
                      placeholder="Matt lamination on every cover. Trimmed and shrink wrapped. A proof photographed and sent before anything goes out on a first job for a new book."
                      value={form.included}
                      onChange={(e) => set({ included: e.target.value })}
                    />
                  </section>

                  <div role="status" className={`${UI.CARD} mt-4 px-4 py-3.5`}>
                    <p className={`font-ui text-[13px] ${UI.note}`}>
                      So a 32 page full colour comic, saddle stitched, one copy, packed:
                    </p>
                    <p className="mt-1 font-ui text-[22px] font-semibold tabular-nums text-studio-ink">
                      {naira(worked)}
                    </p>
                    <p className={`mt-1 font-ui text-xs ${UI.hint}`}>
                      32 x {naira(num(form.colour))} + {naira(num(form.saddle))} binding +{" "}
                      {naira(num(form.pack))} packing. Change a number above and this moves.
                    </p>
                  </div>
                </>
              )}

              {at === 5 && (
                <>
                  <p className={`mt-2 font-ui text-base ${UI.note}`}>
                    A person here reads this, so it is worth a look before it goes.
                  </p>
                  <section className={`${UI.CARD} mt-6 p-5`} aria-label="What you are sending">
                    <Row label="Trading name" value={form.tradingName} />
                    <Row label="Phone" value={form.phone} />
                    <Row label="Email" value={form.email} />
                    <Row
                      label="Address"
                      value={[form.street, form.area, form.city, form.country]
                        .filter(Boolean)
                        .join(", ")}
                    />
                    <Row label="Courier asks for" value={form.askFor} />
                    <Row
                      label="Paid as"
                      value={form.kind === "person" ? "Yourself" : "A company"}
                    />
                    <Row
                      label={form.kind === "person" ? "Full name" : "Registered name"}
                      value={who}
                    />
                    <Row
                      label={form.kind === "person" ? "NIN" : "Registration number"}
                      value={form.kind === "person" ? form.nin : form.rcNumber}
                    />
                    <Row
                      label="Formats"
                      value={FORMATS.filter((f) => form.formats.includes(f.slug))
                        .map((f) => f.name)
                        .join(", ")}
                    />
                    <Row label="Pages" value={`${num(form.minPages)} to ${num(form.maxPages)}`} />
                    <Row label="Working days per copy" value={String(num(form.turnaround))} />
                    <Row label="Mono page" value={naira(num(form.mono))} />
                    <Row label="Colour page" value={naira(num(form.colour))} />
                    <Row label="Saddle stitch" value={naira(num(form.saddle))} />
                    <Row label="Perfect bound" value={naira(num(form.perfect))} />
                    <Row label="Packing" value={naira(num(form.pack))} />
                  </section>

                  <p className={`mt-5 font-ui text-sm leading-relaxed ${UI.hint}`}>
                    By sending this you are asking to be considered. It is not an agreement yet,
                    and you can change any of it before your first job.
                  </p>

                  {problem && (
                    <p role="alert" className={`mt-4 font-ui text-sm ${UI.bad}`}>
                      {problem}
                    </p>
                  )}
                </>
              )}

              <div className="mt-7 flex flex-wrap gap-3">
                {at === STEPS.length - 1 ? (
                  <button type="button" className={UI.BTN} onClick={send} disabled={busy}>
                    {busy ? "Sending..." : "Send for review"}
                  </button>
                ) : (
                  <button type="button" className={UI.BTN} onClick={forward} disabled={busy}>
                    {busy ? "Saving..." : "Save and continue"}
                  </button>
                )}
                {at > 0 && (
                  <button type="button" className={UI.BTN_QUIET} onClick={back} disabled={busy}>
                    Back
                  </button>
                )}
              </div>

              {Object.keys(bad).length > 0 && (
                <p role="alert" className={`mt-3 font-ui text-sm ${UI.bad}`}>
                  {Object.keys(bad).length === 1
                    ? "One thing above needs a look before you can go on."
                    : `${Object.keys(bad).length} things above need a look before you can go on.`}
                </p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
