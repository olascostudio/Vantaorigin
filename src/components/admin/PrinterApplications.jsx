// The queue of print shops that asked to work with us.
//
// The public form at /print/apply has been live since a shop that found us
// on its own had nowhere to knock. The API has stored and served those
// applications since the same day. Nothing read them, so until this screen
// existed the form was a way of filing paper into a drawer nobody opens.
//
// Two things on this screen are not decoration. Approving creates the shop
// and an invitation, and the invitation token is returned exactly once,
// because we keep only its hash: if it is lost, the invite has to be
// withdrawn and made again. So the link is shown large, said to be
// once-only, and stays on screen until it is dismissed. And the NIN never
// arrives here at all. A reviewer deciding whether this is a real shop does
// not need somebody's national identification number to do it, so the API
// sends "identified: true" instead of the number.
import { useCallback, useEffect, useRef, useState } from "react";

import { CARD, INK, BODY, MUTED } from "../AdminShell";
import {
  against,
  decideApplication,
  loadApplications,
  naira,
  said,
} from "../../data/printerApplications";

const BTN =
  "inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg bg-[#6a28a8] text-white font-ui text-sm font-semibold hover:opacity-90 disabled:opacity-50";
const BTN_QUIET =
  "inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg border border-[#908a7e] bg-white text-[#39435a] font-ui text-sm font-medium hover:bg-[#f6f7f9] disabled:opacity-50";
const FIELD =
  "w-full box-border min-h-[44px] rounded-lg border border-[#908a7e] bg-white px-3 py-2 font-ui text-sm text-[#1b2233] outline-none focus:border-[#6a28a8] focus:outline focus:outline-2 focus:outline-[#6a28a8] focus:outline-offset-[-1px]";

const FILTERS = [
  ["waiting", "Waiting"],
  ["approved", "Approved"],
  ["declined", "Declined"],
  ["all", "All"],
];

// Said on white, so these are the admin's own measured colours rather than
// a new palette: #9b1c44 is 7.4:1, #1f6b3a is 5.2:1, #6b5a12 is 5.6:1.
const TONE = {
  waiting: ["#6b5a12", "#fdf8e3", "#e8dca8"],
  approved: ["#1f6b3a", "#eef7f1", "#bcdcc8"],
  declined: ["#9b1c44", "#fdf2f7", "#f3c6d4"],
};

function Tag({ status }) {
  const [ink, fill, line] = TONE[status] ?? TONE.waiting;
  return (
    <span
      className="inline-flex items-center rounded-md border px-2 py-0.5 font-ui text-xs font-semibold capitalize"
      style={{ color: ink, backgroundColor: fill, borderColor: line }}
    >
      {status}
    </span>
  );
}

function Fact({ label, children }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="min-w-0">
      <p className={`font-ui text-xs font-semibold uppercase tracking-[0.04em] ${MUTED}`}>
        {label}
      </p>
      <p className={`mt-0.5 break-words font-ui text-sm ${BODY}`}>{children}</p>
    </div>
  );
}

// A quoted price beside ours. The comparison is the point: a shop 60 per
// cent over the guide is not refused automatically, but whoever decides
// should see it without doing the arithmetic.
function Price({ label, minor, field }) {
  const off = against(minor, field);
  const far = off !== null && Math.abs(off) >= 25;
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-sm">
      <span className={MUTED}>{label}</span>
      <span className="flex items-baseline gap-2">
        <span className={`tabular-nums font-semibold ${INK}`}>{naira(minor)}</span>
        {off !== null && (
          <span
            className="tabular-nums font-ui text-xs font-semibold"
            style={{ color: far ? "#9b1c44" : "#677181" }}
          >
            {off === 0 ? "at guide" : `${off > 0 ? "+" : ""}${off}%`}
          </span>
        )}
      </span>
    </div>
  );
}

// What is waiting to be confirmed before this shop can be given work.
//
// Approving writes a cost band for every format the shop ticked that we
// sell and that its page range covers, filled in from the shop's own
// prices and switched off. Switched off because a band goes live the moment
// it is confirmed: it moves the price floor under every book of its format.
// So approving a shop is not the same act as changing what printing costs,
// and this panel is where the second one is handed to somebody.
//
// It is also usually fewer formats than the shop ticked, and that is not
// something to leave the admin to work out: a shop that ticked six and got
// one looks broken unless the screen says why.
function WhatItCanPrint({ costs }) {
  const made = costs?.made ?? [];
  const skipped = costs?.skipped ?? [];

  if (!made.length && !skipped.length) return null;

  return (
    <div className="mt-4 border-t border-[#bcdcc8] pt-4">
      {made.length > 0 ? (
        <>
          <p className={`font-ui text-sm font-semibold ${INK}`}>
            {made.length === 1
              ? "One set of rates is waiting for you to confirm"
              : `${made.length} sets of rates are waiting for you to confirm`}
            , taken from what they quoted.
          </p>
          <ul className="mt-2 space-y-1">
            {made.map((one) => (
              <li key={one.formatSlug} className={`font-ui text-sm ${BODY}`}>
                <span className="font-mono text-xs">{one.formatSlug}</span>
                {": "}
                <span className="tabular-nums">{naira(one.unitCostMinor)}</span> a copy, plus{" "}
                <span className="tabular-nums">{naira(one.perPageMinor)}</span> a page, plus{" "}
                <span className="tabular-nums">{naira(one.packagingMinor)}</span> to pack.
              </li>
            ))}
          </ul>
          <p className={`mt-2 font-ui text-sm ${BODY}`}>
            They are saved but not in use. Confirming one under Costs and rates is what puts it to
            work, and that moves the price floor under every book of that format, so read the
            numbers first.
          </p>
        </>
      ) : (
        <p className={`font-ui text-sm font-semibold ${INK}`}>
          Nothing they ticked turned into rates we can use.
        </p>
      )}

      {skipped.length > 0 && (
        <>
          <p className={`mt-3 font-ui text-sm ${BODY}`}>
            {skipped.length === 1 ? "One format it ticked" : `${skipped.length} formats it ticked`}{" "}
            did not become a price:
          </p>
          <ul className="mt-1 space-y-1">
            {skipped.map((one) => (
              <li key={one.applied} className={`font-ui text-sm ${BODY}`}>
                <span className="font-semibold">{one.applied}</span>
                {", because "}
                {one.why}.
              </li>
            ))}
          </ul>
        </>
      )}

      {!made.length && (
        <p className={`mt-3 font-ui text-sm ${BODY}`}>
          They can still sign in and accept the agreement. Until a format has rates for them, no
          order will be routed their way. You can enter rates by hand under Costs and rates.
        </p>
      )}
    </div>
  );
}

// The invitation, shown once because that is all we can do.
function TheLink({ made, onDone }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const url = `${window.location.origin}/print/invite/${made.token}`;

  return (
    <div
      role="status"
      className="mb-6 rounded-xl border border-[#bcdcc8] bg-[#eef7f1] p-5"
      style={{ borderWidth: 2 }}
    >
      <p className="font-ui text-base font-bold" style={{ color: "#1f6b3a" }}>
        {made.printer?.name} is approved. Send them this link.
      </p>
      <p className={`mt-1.5 font-ui text-sm ${BODY}`}>
        It is shown here once and cannot be shown again: we keep only a hash of it. Send it to{" "}
        <span className="font-semibold">{made.email}</span> before you leave this screen. If it is
        lost, withdraw the invitation and make a new one.
      </p>
      <p className={`mt-1.5 font-ui text-sm ${BODY}`}>
        Approving is not accepting. They still open this link and accept the print agreement before
        they can see a job or a buyer&rsquo;s address.
      </p>

      <WhatItCanPrint costs={made.costs} />

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <code className="min-w-0 flex-1 break-all rounded-lg border border-[#bcdcc8] bg-white px-3 py-2.5 font-mono text-xs text-[#1b2233]">
          {url}
        </code>
        <button
          type="button"
          className={BTN}
          onClick={async () => {
            // Only say "Copied" if it was. This is a one-time link that is
            // readable exactly once, so a button that claims to have taken
            // it and has not is how somebody closes the panel and loses it.
            // Over http on another machine there is no clipboard at all,
            // which is a normal way to look at an admin screen.
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
            } catch {
              setCopied(false);
              setCopyFailed(true);
            }
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
        <button type="button" className={BTN_QUIET} onClick={onDone}>
          I have sent it
        </button>
      </div>

      {copyFailed && (
        <p className={`mt-3 font-ui text-sm ${BODY}`}>
          This browser would not let us reach the clipboard. Select the link above and copy it
          yourself before you close this.
        </p>
      )}
    </div>
  );
}

function Application({ row, onDecide, busy }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState("");

  const waiting = row.status === "waiting";

  return (
    <article className={`${CARD} mb-4 p-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className={`font-ui text-base font-bold ${INK}`}>{row.tradingName}</h3>
            <Tag status={row.status} />
          </div>
          <p className={`mt-1 font-ui text-sm ${BODY}`}>
            {[row.where, row.countryCode].filter(Boolean).join(" ")}
            {row.askFor ? `. Ask for ${row.askFor}` : ""}
          </p>
          <p className={`mt-0.5 font-ui text-sm ${MUTED}`}>
            {row.email}
            {row.phone ? ` . ${row.phone}` : ""}
          </p>
        </div>

        <button
          type="button"
          className={BTN_QUIET}
          onClick={() => setOpen((was) => !was)}
          aria-expanded={open}
        >
          {open ? "Less" : "Everything they sent"}
        </button>
      </div>

      {open && (
        <div className="mt-5 border-t border-[#e6e8ec] pt-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Fact label={row.kind === "person" ? "Trading as a person" : "Registered company"}>
              {row.who}
            </Fact>
            <Fact label="Registration">{row.registration}</Fact>
            <Fact label="Identification">
              {/* Said, never shown. The number stays in the database. */}
              {row.identified ? "Given" : "Not given"}
            </Fact>
            <Fact label="Street">{row.street}</Fact>
            <Fact label="Presses">{row.presses}</Fact>
            <Fact label="Finishing">{row.finishing}</Fact>
            <Fact label="Paper">{row.paper}</Fact>
            <Fact label="Working days">{row.workingDays}</Fact>
            <Fact label="Included in the price">{row.included}</Fact>
            <Fact label="Anything else">{row.shopNote}</Fact>
            {/* Guarded on being an array, not on being truthy. A string
                here is falsy only when empty, so the old `|| []` let a
                non-array through to .join and took the whole admin tab
                down with it. The route sends an array today; a screen
                that reads the database should not fall over if one row
                ever does not. */}
            <Fact label="Formats">
              {Array.isArray(row.formats) ? row.formats.join(", ") : ""}
            </Fact>
            <Fact label="Pages">
              {Number.isFinite(row.pages?.from) && Number.isFinite(row.pages?.to)
                ? `${row.pages.from} to ${row.pages.to}`
                : ""}
            </Fact>
            <Fact label="Turnaround">
              {row.turnaroundDays ? `${row.turnaroundDays} working days` : ""}
            </Fact>
          </div>

          <div className="mt-5 rounded-lg border border-[#e6e8ec] bg-[#f6f7f9] p-4">
            <p className={`mb-1.5 font-ui text-xs font-semibold uppercase tracking-[0.04em] ${MUTED}`}>
              What they charge, beside our guide
            </p>
            <Price label="A mono page" minor={row.prices?.monoMinor} field="monoMinor" />
            <Price label="A colour page" minor={row.prices?.colourMinor} field="colourMinor" />
            <Price label="Saddle stitch" minor={row.prices?.saddleMinor} field="saddleMinor" />
            <Price label="Perfect bind" minor={row.prices?.perfectMinor} field="perfectMinor" />
            <Price label="Packing" minor={row.prices?.packMinor} field="packMinor" />
          </div>

          {row.decisionNote && (
            <p className={`mt-4 font-ui text-sm ${BODY}`}>
              <span className="font-semibold">Noted when decided:</span> {row.decisionNote}
            </p>
          )}
        </div>
      )}

      {waiting && (
        <div className="mt-5 border-t border-[#e6e8ec] pt-5">
          <label className={`block font-ui text-xs font-semibold ${INK} mb-1.5`} htmlFor={`n-${row.id}`}>
            A note, for us rather than for them
          </label>
          <input
            id={`n-${row.id}`}
            className={FIELD}
            value={note}
            maxLength={2000}
            placeholder="Why this was approved or declined"
            onChange={(event) => setNote(event.target.value)}
          />

          <div className="mt-3 flex flex-wrap gap-3">
            {confirming === "approved" ? (
              <>
                <button
                  type="button"
                  className={BTN}
                  disabled={busy}
                  onClick={() => onDecide(row, "approved", note)}
                >
                  {busy ? "Working" : "Yes, approve and make the invitation"}
                </button>
                <button type="button" className={BTN_QUIET} onClick={() => setConfirming("")}>
                  Not yet
                </button>
              </>
            ) : confirming === "declined" ? (
              <>
                <button
                  type="button"
                  className={BTN}
                  disabled={busy}
                  onClick={() => onDecide(row, "declined", note)}
                >
                  {busy ? "Working" : "Yes, decline it"}
                </button>
                <button type="button" className={BTN_QUIET} onClick={() => setConfirming("")}>
                  Not yet
                </button>
              </>
            ) : (
              <>
                <button type="button" className={BTN} onClick={() => setConfirming("approved")}>
                  Approve
                </button>
                <button
                  type="button"
                  className={BTN_QUIET}
                  onClick={() => setConfirming("declined")}
                >
                  Decline
                </button>
              </>
            )}
          </div>
          {/* Asked twice on purpose. Approving creates a shop and an
              invitation, and deciding again is refused, so a stray click
              is not something we can take back. */}
        </div>
      )}
    </article>
  );
}

export default function PrinterApplications() {
  const [status, setStatus] = useState("waiting");
  const [rows, setRows] = useState(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState("");

  // A list, not one. Each approval returns a token that exists nowhere
  // else: we keep only its hash, so a banner that is replaced takes an
  // invitation with it and the shop has to be invited again. Approving a
  // second shop before dismissing the first used to do exactly that, and
  // nothing stopped it, because Approve is enabled per row.
  const [made, setMade] = useState([]);

  // Which request's answer we are still willing to draw. Clicking two
  // filters quickly let the slower first answer land last and show the
  // wrong list under the right button.
  const asked = useRef(0);

  const refresh = useCallback(async (which) => {
    const mine = ++asked.current;
    setRows(null);
    try {
      const next = await loadApplications(which);
      if (mine !== asked.current) return;
      setRows(next);
      setProblem("");
    } catch (error) {
      if (mine !== asked.current) return;
      setRows([]);
      setProblem(said(error, "We could not read the queue."));
    }
  }, []);

  useEffect(() => {
    refresh(status);
  }, [refresh, status]);

  const decide = async (row, decision, note) => {
    setBusy(row.id);
    try {
      const answer = await decideApplication(row.id, decision, note);
      setProblem("");
      // Only an approval has anything to show. A decline is done.
      // Added to what is already there, never over it.
      if (answer?.token) setMade((held) => [...held, answer]);
      await refresh(status);
    } catch (error) {
      setProblem(said(error, "That decision did not go through."));
    } finally {
      setBusy("");
    }
  };

  return (
    <section>
      {made.map((one) => (
        <TheLink
          key={one.token}
          made={one}
          onDone={() => setMade((held) => held.filter((other) => other.token !== one.token))}
        />
      ))}

      {problem && (
        <p
          role="alert"
          className="mb-6 rounded-xl border border-[#f3c6d4] bg-[#fdf2f7] px-5 py-4 font-ui text-base"
          style={{ color: "#9b1c44" }}
        >
          {problem}
        </p>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setStatus(value)}
            aria-pressed={status === value}
            className={`inline-flex min-h-[44px] items-center rounded-lg border px-4 font-ui text-sm font-semibold ${
              status === value
                ? "border-[#6a28a8] bg-[#6a28a8] text-white"
                : `border-[#908a7e] bg-white ${BODY} hover:bg-[#f6f7f9]`
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {rows === null && <p className={`font-ui text-sm ${MUTED}`}>Reading the queue.</p>}

      {rows?.length === 0 && (
        <div className={`${CARD} p-8 text-center`}>
          <p className={`font-ui text-base font-semibold ${INK}`}>
            {status === "waiting" ? "Nobody is waiting" : "Nothing here"}
          </p>
          <p className={`mt-1.5 font-ui text-sm ${BODY}`}>
            Shops apply at <span className="font-mono text-[13px]">/print/apply</span>, which is
            public and needs no account.
          </p>
        </div>
      )}

      {rows?.map((row) => (
        <Application key={row.id} row={row} onDecide={decide} busy={busy === row.id} />
      ))}
    </section>
  );
}
