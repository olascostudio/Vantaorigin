// Where we send somebody's money, drawn once.
//
// A creator and a print shop are answering the same question about the
// same money, so they get one component in their own chrome rather than
// two screens that drift. They already had: the bank list was written out
// twice, in different orders, and one of them was missing a bank.
//
// The chrome differs more than the prototype's does -- the studio is warm
// paper, the print portal is dark -- so the class vocabulary comes in as
// `ui` instead of being imported. That also means the printer's page can
// change theme later without this file knowing.
import { useState } from "react";
import { BANKS, ACCOUNT_DIGITS, NIN_DIGITS, digitsOnly } from "../data/banks.js";

function Shield({ className }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`mt-0.5 shrink-0 ${className ?? ""}`}
      aria-hidden="true"
    >
      <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
    </svg>
  );
}

// Everything here is treated as text whatever is handed in. `check` runs
// on every render, before all three early returns, so one field arriving
// as a number from an API took the whole page down with
// "form.fullName.trim is not a function" rather than failing that field.
// `companyName` and `rcNumber` are the likeliest to be typed as integers.
const text = (value) => (value === null || value === undefined ? "" : String(value));

// Anything but these two is not a kind we can draw, and the render falls
// through to "company" for whatever it is handed. Normalised at the door,
// so a corrupted store cannot quietly turn a person into a company.
const KINDS = ["person", "company"];
const SAYS = {
  person: ["Myself", "A person with a bank account."],
  company: ["A company", "You invoice, you file returns, you have a certificate."],
};
const asKind = (value, fallback) =>
  KINDS.includes(value) ? value : KINDS.includes(fallback) ? fallback : "person";

// Long enough for any real registered name, short enough that a pasted
// page of text is refused rather than stored and sent to a bank.
export const MOST_CHARACTERS = 140;

// Digits we keep in a number field. Deliberately far more than the ten a
// NUBAN has: see the note where it is used.
export const DIGITS_KEPT = 24;

const blankForm = (account, fallbackKind) => ({
  kind: asKind(account?.kind, fallbackKind),
  fullName: text(account?.fullName),
  nin: text(account?.nin),
  companyName: text(account?.companyName),
  rcNumber: text(account?.rcNumber),
  tin: text(account?.tin),
  bankName: text(account?.bankName),
  accountNumber: text(account?.accountNumber),
  accountName: text(account?.accountName),
});

export function check(form) {
  const bad = {};
  const said = (value) => text(value).trim();
  const over = (what) => `${what} is at most ${MOST_CHARACTERS} characters.`;

  if (form.kind === "person") {
    if (!said(form.fullName)) bad.fullName = "We need the name your bank has for you.";
    else if (said(form.fullName).length > MOST_CHARACTERS) bad.fullName = over("A name");
    const nin = digitsOnly(form.nin).length;
    if (nin !== NIN_DIGITS) bad.nin = `A NIN is ${NIN_DIGITS} digits. Yours has ${nin}.`;
  } else {
    if (!said(form.companyName)) bad.companyName = "The name exactly as the certificate reads.";
    else if (said(form.companyName).length > MOST_CHARACTERS)
      bad.companyName = over("A registered name");
    if (!said(form.rcNumber)) bad.rcNumber = "The registration number on the certificate.";
    else if (said(form.rcNumber).length > MOST_CHARACTERS)
      bad.rcNumber = over("A registration number");
  }

  if (!said(form.bankName)) bad.bankName = "Pick the bank the account is with.";

  const digits = digitsOnly(form.accountNumber).length;
  if (digits !== ACCOUNT_DIGITS)
    bad.accountNumber = `A Nigerian account number is ${ACCOUNT_DIGITS} digits. This one has ${digits}.`;

  if (!said(form.accountName)) bad.accountName = "The name the bank has on the account.";
  else if (said(form.accountName).length > MOST_CHARACTERS) bad.accountName = over("An account name");

  return bad;
}

// "Ola Oriola" and "ORIOLA, OLA" are the same person. A hard block on
// anything but an exact match would be wrong far more often than it
// would be right, so this warns and lets them through.
//
// The NFD pass matters more here than anywhere: a creator types Ọkẹkẹ or
// Adéyẹmí properly and the bank holds plain ASCII, and stripping the
// marks instead of normalising them made that a mismatch. Telling
// somebody their own name is wrong is the one thing this must not do.
const plain = (value) =>
  text(value)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();

// A name written wholly outside the Latin alphabet survives none of that,
// and calling two such names the same turned the only bounce guard on the
// screen off without saying so. This compares what was actually typed.
const loose = (value) =>
  text(value)
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const sameWords = (one, two) =>
  one === two || one.split(" ").sort().join(" ") === two.split(" ").sort().join(" ");

export function sameName(a, b) {
  const one = plain(a);
  const two = plain(b);
  if (one && two) return sameWords(one, two);
  const x = loose(a);
  const y = loose(b);
  // One side is genuinely empty. There is nothing to disagree with.
  if (!x || !y) return true;
  return sameWords(x, y);
}

// Which input each problem belongs to, and the order they are read down
// the page in, so a failed submit can land on the first of them.
const FIELD_ID = {
  fullName: "pa-name",
  nin: "pa-nin",
  companyName: "pa-co",
  rcNumber: "pa-rc",
  bankName: "pa-bank",
  accountNumber: "pa-no",
  accountName: "pa-acct-name",
};
const IN_ORDER = [
  "fullName",
  "nin",
  "companyName",
  "rcNumber",
  "bankName",
  "accountNumber",
  "accountName",
];

const Line = ({ ui, label, value }) => (
  <div className={`flex flex-wrap items-baseline justify-between gap-3 border-b py-3 last:border-b-0 ${ui.divider}`}>
    <span className={`font-ui text-sm ${ui.note}`}>{label}</span>
    <span className={`font-ui text-sm font-semibold tabular-nums ${ui.strong}`}>{value}</span>
  </div>
);

function Shown({ ui, account, title }) {
  const who = account.kind === "person" ? account.fullName : account.companyName;
  return (
    <section className={`${ui.CARD} px-5 py-1`} aria-label={title}>
      <Line ui={ui} label="Paid as" value={account.kind === "person" ? "Yourself" : "A company"} />
      <Line ui={ui} label={account.kind === "person" ? "Name" : "Registered name"} value={who} />
      <Line ui={ui} label="Bank" value={account.bankName} />
      <Line ui={ui} label="Account number" value={account.accountNumber} />
      <Line ui={ui} label="Account name" value={account.accountName} />
    </section>
  );
}

export default function PayoutAccountForm({
  ui,
  account = null,
  pending = null,
  defaultKind = "person",
  busy = false,
  onSave,
  onRequestChange,
  onCancelChange,
  onConfirmChange,
}) {
  const has = Boolean(account);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => blankForm(account, defaultKind));
  const [tried, setTried] = useState(false);

  const bad = check(form);
  const expected = form.kind === "person" ? form.fullName : form.companyName;
  const mismatch = form.accountName.trim() && expected.trim() && !sameName(form.accountName, expected);
  const set = (patch) => setForm((was) => ({ ...was, ...patch }));

  const start = () => {
    setForm(blankForm(account, defaultKind));
    setTried(false);
    setEditing(true);
  };

  const submit = (event) => {
    event.preventDefault();
    setTried(true);
    if (Object.keys(bad).length) {
      // Put the cursor on the first thing that is wrong. Submitting the
      // empty form from the keyboard left focus on the button with the
      // first problem 533 pixels above it, and nothing anywhere on the
      // page saying how many there were to find.
      const first = IN_ORDER.find((at) => bad[at]);
      document.getElementById(FIELD_ID[first])?.focus();
      return;
    }
    // The number field strips anything that is not a digit as it is
    // typed, so what is in `form` is already clean.
    if (has) onRequestChange(form);
    else onSave(form);
    setEditing(false);
  };

  const Problem = ({ at }) =>
    tried && bad[at] ? (
      <p id={`why-${at}`} role="alert" className={`mt-1.5 font-ui text-xs font-medium ${ui.bad}`}>
        {bad[at]}
      </p>
    ) : null;

  const wrong = (at) => Boolean(tried && bad[at]);
  // A hint under a field was a plain paragraph, so a screen reader never
  // read it. "It is not needed to be paid" is the difference between a
  // required field and an optional one, which is not a detail to leave
  // to whoever happens to be looking at the screen.
  const tie = (at, hint) => {
    const says = [wrong(at) ? `why-${at}` : null, hint].filter(Boolean);
    return {
      "aria-invalid": wrong(at),
      "aria-describedby": says.length ? says.join(" ") : undefined,
    };
  };

  // Waiting on the email. The old account is still the one we pay, and
  // the screen has to say so plainly or somebody will assume it changed.
  if (pending) {
    return (
      <div className="mt-6 flex flex-col gap-4">
        <section className={`${ui.CARD} p-5`} aria-label="Waiting on your email">
          <h2 className={ui.heading}>We have emailed you</h2>
          <p className={`mt-2 font-ui text-sm leading-relaxed ${ui.note}`}>
            Open it and confirm, and the new account takes over.{" "}
            {account
              ? "Until you do, we pay the account below it, which is the point: somebody who gets into your account still cannot move where the money goes."
              : "Until you do there is no account for us to pay into, so nothing can go out yet."}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {/* The stamp says WHICH change this is confirming. Without it
                the confirm took whatever was in storage when the click
                landed, so a change requested in another tab could be the
                one confirmed by a button sitting under the old number. */}
            <button
              type="button"
              className={ui.BTN}
              onClick={() => onConfirmChange(pending.id)}
              disabled={busy}
            >
              Confirm it now
            </button>
            <button type="button" className={ui.BTN_QUIET} onClick={onCancelChange} disabled={busy}>
              Cancel this change
            </button>
          </div>
          <p className={`mt-3 font-ui text-xs ${ui.hint}`}>
            There is no email yet, so the button stands in for the link one would carry.
          </p>
        </section>

        <div>
          <h2 className={`${ui.heading} mb-2`}>The new account, once you confirm</h2>
          <Shown ui={ui} account={pending} title="The new account" />
        </div>

        {account && (
          <div>
            <h2 className={`${ui.heading} mb-2`}>Where we are paying you today</h2>
            <Shown ui={ui} account={account} title="The account in use" />
          </div>
        )}
      </div>
    );
  }

  // Set, and nobody is changing it.
  if (has && !editing) {
    return (
      <div className="mt-6 flex flex-col gap-4">
        <Shown ui={ui} account={account} title="Your payout account" />
        <p className={`flex items-start gap-2 font-ui text-xs leading-relaxed ${ui.hint}`}>
          <Shield />
          The only account we will send to. Changing it asks you to confirm by email first, and we
          never ask for a card, a PIN or a BVN.
        </p>
        <div>
          <button type="button" className={ui.BTN_QUIET} onClick={start} disabled={busy}>
            Change account
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="mt-6 flex flex-col gap-4" onSubmit={submit} noValidate>
      <section className={`${ui.CARD} p-5`} aria-label="Person or company">
        <h2 className={ui.heading}>Are you paid as yourself, or as a company?</h2>
        <p className={`mb-4 mt-1 font-ui text-[13px] ${ui.note}`}>
          Pick the one that matches the bank account.
        </p>
        <div role="radiogroup" aria-label="Paid as" className="flex flex-wrap gap-2.5">
          {KINDS.map((value, n) => {
            const [name, note] = SAYS[value];
            const on = form.kind === value;
            return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              // One tab stop for the group, and the arrows move within it,
              // which is what a screen reader promises when it says "radio
              // button, 1 of 2". Both were tab stops and the arrows did
              // nothing, so the promise was not kept.
              tabIndex={on ? 0 : -1}
              onKeyDown={(event) => {
                const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
                if (!step) return;
                event.preventDefault();
                const to = KINDS[(n + step + KINDS.length) % KINDS.length];
                set({ kind: to });
                event.currentTarget.parentElement
                  ?.querySelectorAll('[role="radio"]')
                  [KINDS.indexOf(to)]?.focus();
              }}
              onClick={() => set({ kind: value })}
              className={`min-h-[44px] min-w-0 flex-[999_1_220px] rounded-[10px] border px-4 py-3 text-left transition-colors ${
                on ? ui.chosen : ui.unchosen
              }`}
            >
              <p className={`font-ui text-sm font-medium ${ui.strong}`}>{name}</p>
              <p className={`mt-0.5 font-ui text-xs leading-relaxed ${ui.note}`}>{note}</p>
            </button>
            );
          })}
        </div>
      </section>

      <section className={`${ui.CARD} p-5`} aria-label="Who we pay">
        {form.kind === "person" ? (
          <>
            <h2 className={ui.heading}>About you</h2>
            <p className={`mb-4 mt-1 font-ui text-[13px] ${ui.note}`}>
              As it appears at your bank, not as it appears on your page.
            </p>
            <div className="flex flex-wrap gap-4">
              <div className="min-w-0 flex-[999_1_220px]">
                <label className={ui.LABEL} htmlFor="pa-name">
                  Full name
                </label>
                <input
                  id="pa-name"
                  className={ui.FIELD}
                  value={form.fullName}
                  onChange={(event) => set({ fullName: event.target.value })}
                  {...tie("fullName")}
                />
                <Problem at="fullName" />
              </div>
              <div className="min-w-0 flex-[999_1_220px]">
                <label className={ui.LABEL} htmlFor="pa-nin">
                  NIN
                </label>
                <input
                  id="pa-nin"
                  inputMode="numeric"
                  className={`${ui.FIELD} tabular-nums`}
                  value={form.nin}
                  // Same reason as the account number below.
                  onChange={(event) =>
                    set({ nin: digitsOnly(event.target.value).slice(0, DIGITS_KEPT) })
                  }
                  {...tie("nin", "hint-nin")}
                />
                <Problem at="nin" />
                <p id="hint-nin" className={`mt-1.5 font-ui text-xs ${ui.hint}`}>
                  Your national identification number. Nigeria requires it on a payout of this kind.
                </p>
              </div>
            </div>
          </>
        ) : (
          <>
            <h2 className={ui.heading}>About the company</h2>
            <p className={`mb-4 mt-1 font-ui text-[13px] ${ui.note}`}>
              Exactly as it reads on the certificate.
            </p>
            <div className="flex flex-wrap gap-4">
              <div className="min-w-0 flex-[999_1_220px]">
                <label className={ui.LABEL} htmlFor="pa-co">
                  Registered name
                </label>
                <input
                  id="pa-co"
                  className={ui.FIELD}
                  value={form.companyName}
                  onChange={(event) => set({ companyName: event.target.value })}
                  {...tie("companyName")}
                />
                <Problem at="companyName" />
              </div>
              <div className="min-w-0 flex-[999_1_220px]">
                <label className={ui.LABEL} htmlFor="pa-rc">
                  Registration number
                </label>
                <input
                  id="pa-rc"
                  className={ui.FIELD}
                  value={form.rcNumber}
                  onChange={(event) => set({ rcNumber: event.target.value })}
                  {...tie("rcNumber")}
                />
                <Problem at="rcNumber" />
              </div>
            </div>
            <div className="mt-4 max-w-[320px]">
              <label className={ui.LABEL} htmlFor="pa-tin">
                Tax identification number
              </label>
              <input
                id="pa-tin"
                className={ui.FIELD}
                value={form.tin}
                aria-describedby="hint-tin"
                onChange={(event) => set({ tin: event.target.value })}
              />
              <p id="hint-tin" className={`mt-1.5 font-ui text-xs ${ui.hint}`}>
                If you have one yet. It is not needed to be paid.
              </p>
            </div>
          </>
        )}
        <p className={`mt-4 flex items-start gap-2 font-ui text-xs leading-relaxed ${ui.hint}`}>
          <Shield />
          Held for our own filings and shown to nobody. Readers see your page name and nothing else.
        </p>
      </section>

      <section className={`${ui.CARD} p-5`} aria-label="Where we send it">
        <h2 className={ui.heading}>Where we send it</h2>
        <p className={`mb-4 mt-1 font-ui text-[13px] ${ui.note}`}>
          Paid out once an order is past its 48 hours and you have asked for it.
        </p>
        <div className="flex flex-wrap gap-4">
          <div className="min-w-0 flex-[999_1_220px]">
            <label className={ui.LABEL} htmlFor="pa-bank">
              Bank
            </label>
            <select
              id="pa-bank"
              className={ui.FIELD}
              value={form.bankName}
              onChange={(event) => set({ bankName: event.target.value })}
              {...tie("bankName")}
            >
              <option value="">Pick your bank</option>
              {BANKS.map((bank) => (
                <option key={bank} value={bank}>
                  {bank}
                </option>
              ))}
            </select>
            <Problem at="bankName" />
          </div>
          <div className="min-w-0 flex-[999_1_220px]">
            <label className={ui.LABEL} htmlFor="pa-no">
              Account number
            </label>
            <input
              id="pa-no"
              inputMode="numeric"
              className={`${ui.FIELD} tabular-nums`}
              value={form.accountNumber}
              // Strip what is not a digit, but do not cut to ten. Cutting
              // took the FIRST ten digits of whatever arrived, so a pasted
              // "+234 801 234 5678" became the account number 2348012345:
              // a different account, ten digits long, passing every check
              // with no warning anywhere on the screen. Over-length is
              // kept now so the message below can say how many there are.
              onChange={(event) =>
                set({ accountNumber: digitsOnly(event.target.value).slice(0, DIGITS_KEPT) })
              }
              {...tie("accountNumber")}
            />
            <Problem at="accountNumber" />
          </div>
        </div>
        <div className="mt-4">
          <label className={ui.LABEL} htmlFor="pa-acct-name">
            Account name
          </label>
          <input
            id="pa-acct-name"
            className={ui.FIELD}
            value={form.accountName}
            onChange={(event) => set({ accountName: event.target.value })}
            {...tie("accountName")}
          />
          <Problem at="accountName" />
          {mismatch && !wrong("accountName") && (
            <p role="alert" className={`mt-1.5 font-ui text-xs font-medium ${ui.warn}`}>
              That is not the {form.kind === "person" ? "name" : "company"} you gave above. A
              mismatch is the usual reason a payout bounces, so check it is what the bank has.
            </p>
          )}
        </div>
        <p className={`mt-4 flex items-start gap-2 font-ui text-xs leading-relaxed ${ui.hint}`}>
          <Shield />
          We never ask for a card, a PIN or a BVN, and nobody from VantaOrigin will ever ring you
          for one.
        </p>
      </section>

      {/* How many, said out loud as well as shown. Politely: submitting
          also moves focus to the first bad field, and that field's own
          message is the one worth hearing first. */}
      {tried && Object.keys(bad).length > 0 && (
        <p role="status" className={`font-ui text-sm font-medium ${ui.bad}`}>
          {Object.keys(bad).length === 1
            ? "One thing needs a look before this can be saved."
            : `${Object.keys(bad).length} things need a look before this can be saved.`}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" className={ui.BTN} disabled={busy}>
          {has ? "Save changes" : "Save account"}
        </button>
        {has && (
          <button
            type="button"
            className={ui.BTN_QUIET}
            onClick={() => setEditing(false)}
            disabled={busy}
          >
            Cancel
          </button>
        )}
      </div>
      {has && (
        <p className={`font-ui text-xs ${ui.hint}`}>
          Saving asks you to confirm by email. Until you do, we keep paying the account you have.
        </p>
      )}
    </form>
  );
}
