// The inside of "request a payment", drawn once.
//
// A creator and a printer are asking the same question of the same
// money, so they get the same screen in their own chrome rather than two
// screens that will drift. The sums come from payout.js, which both of
// them and your approval screen share.
import { CARD, BTN, FIELD, LABEL } from "../Chrome.jsx";
import { quote, shareOf, toMinor, naira, nairaExact, SHARES, MINIMUM_MINOR } from "../payout.js";

const Row = ({ label, value, note, strong }) => (
  <div className="flex items-baseline justify-between gap-4 border-b border-studio-line py-3 last:border-b-0">
    <span className="min-w-0">
      <span
        className={`block font-ui text-sm ${strong ? "font-semibold text-studio-ink" : "text-studio-body"}`}
      >
        {label}
      </span>
      {note && <span className="block font-ui text-xs text-studio-muted">{note}</span>}
    </span>
    <span
      className={`shrink-0 tabular-nums font-ui ${
        strong ? "text-[17px] font-semibold text-studio-ink" : "text-sm text-studio-body"
      }`}
    >
      {value}
    </span>
  </div>
);

export function RequestBody({ available, held, heldWhy, account, demo, set, next }) {
  const asked = demo.asked ?? shareOf(available, 50);
  const bill = quote(asked);

  // One reason, and the button is stopped exactly when there is one. Two
  // separate conditions is how you get a button that greys out with
  // nothing on screen to say why, which is what happened at zero.
  const reason =
    asked > available
      ? `That is more than you have available. The most you can ask for is ${naira(available)}.`
      : bill.belowMinimum
        ? `The smallest payment we can send is ${naira(MINIMUM_MINOR)}. Below that the fee costs more than it collects, so it is not worth either of us doing.`
        : asked <= 0
          ? "Type an amount, or press one of the three above."
          : null;
  const stopped = Boolean(reason);

  // What is in the field is what they typed, not what we rounded it to,
  // so backspacing the last digit leaves it empty instead of putting a
  // zero back in front of the cursor.
  const typed = demo.askedText ?? String(Math.round(asked / 100));

  return (
    <div className="mt-6 flex flex-wrap items-start gap-5">
      <div className="min-w-0 flex-[999_1_400px]">
        <section className={`${CARD} p-5`} aria-label="How much">
          <p className="font-ui text-[13px] font-semibold text-studio-muted">Available now</p>
          <p className="mt-1.5 font-studio text-[34px] font-bold leading-none tabular-nums text-studio-ink">
            {naira(available)}
          </p>
          {held > 0 && (
            <p className="mt-2 font-ui text-[13px] leading-relaxed text-studio-muted">
              {naira(held)} more is held. {heldWhy}
            </p>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            {SHARES.map((percent) => {
              const value = shareOf(available, percent);
              const on = asked === value;
              return (
                <button
                  key={percent}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set({ asked: value, askedText: String(Math.round(value / 100)) })}
                  className={`min-h-[44px] flex-1 rounded-[10px] border px-3 font-ui text-sm font-semibold transition-colors ${
                    on
                      ? "border-studio-brand bg-studio-brand-soft text-studio-brand"
                      : "border-studio-edge bg-studio-card text-studio-body hover:bg-studio-paper"
                  }`}
                >
                  {percent}%
                  <span className="block font-ui text-xs font-normal tabular-nums">
                    {naira(value)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4">
            <label className={LABEL} htmlFor="ask">
              Or an amount
            </label>
            <div className="flex items-center gap-2">
              <span className="font-ui text-sm text-studio-muted">₦</span>
              <input
                id="ask"
                inputMode="decimal"
                aria-invalid={stopped}
                aria-describedby={reason ? "ask-why" : undefined}
                className={`${FIELD} tabular-nums`}
                value={typed}
                onChange={(event) => {
                  const text = event.target.value;
                  set({ asked: toMinor(text), askedText: text });
                }}
              />
            </div>
            {reason && (
              <p
                id="ask-why"
                role="alert"
                className="mt-2 font-ui text-[13px] font-medium text-studio-bad"
              >
                {reason}
              </p>
            )}
          </div>
        </section>

        <section className={`${CARD} mt-4 px-5 py-1`} aria-label="What it comes to">
          <Row label="You asked for" value={nairaExact(bill.asked)} />
          <Row label="Our fee" note="1% of what you withdraw" value={`- ${nairaExact(bill.fee)}`} />
          <Row
            label="Stamp duty"
            note={
              bill.duty
                ? "The bank's, on any transfer of ₦10,000 or more"
                : "Not charged below ₦10,000"
            }
            value={bill.duty ? `- ${nairaExact(bill.duty)}` : "None"}
          />
          <Row label="Lands in your account" value={nairaExact(bill.lands)} strong />
        </section>

        <button
          type="button"
          disabled={stopped}
          onClick={() => {
            set({ requested: bill.asked, state: "Waiting on VantaOrigin" });
            next();
          }}
          className={`${BTN} mt-4 w-full sm:w-auto`}
        >
          Request {nairaExact(bill.lands)}
        </button>
      </div>

      <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
        <section className={`${CARD} p-5`} aria-label="Where it goes">
          <h2 className="font-ui text-[15px] font-semibold text-studio-ink">Where it goes</h2>
          <p className="mt-2 font-ui text-sm leading-relaxed text-studio-body">{account}</p>
          <p className="mt-2.5 font-ui text-xs leading-relaxed text-studio-muted">
            The only account we will send to. Changing it asks you to confirm by email first.
          </p>
        </section>

        <section className={`${CARD} p-5`} aria-label="How long">
          <h2 className="font-ui text-[15px] font-semibold text-studio-ink">How long it takes</h2>
          <p className="mt-2 font-ui text-sm leading-relaxed text-studio-body">
            Approved by hand, usually the same working day. The transfer lands within one working
            day of that.
          </p>
          <p className="mt-2.5 font-ui text-xs leading-relaxed text-studio-muted">
            A person reads every request while this is small. That is slower than a button and it
            is the reason nothing has ever gone to the wrong account.
          </p>
        </section>
      </div>
    </div>
  );
}

// `fallback` is what the screen before this one quotes by default, so
// paging through with Next shows the same figure it just showed instead
// of a round number that belongs to neither flow.
export function RequestedBody({ demo, goTo, backTo, fallback }) {
  const asked = demo.requested ?? fallback;
  const bill = quote(asked);
  const steps = [
    ["Requested", "Just now", true],
    ["Approved by VantaOrigin", "Usually the same working day", false],
    ["Sent to your bank", "Within one working day of that", false],
  ];

  return (
    <div className="mt-6 flex flex-wrap items-start gap-5">
      <div className="min-w-0 flex-[999_1_400px]">
        <section className={`${CARD} p-5`} aria-label="Your request">
          <p className="font-ui text-[13px] font-semibold text-studio-muted">
            Waiting on VantaOrigin
          </p>
          <p className="mt-1.5 font-studio text-[34px] font-bold leading-none tabular-nums text-studio-ink">
            {nairaExact(bill.lands)}
          </p>
          <p className="mt-2 font-ui text-[13px] text-studio-muted">
            {nairaExact(bill.asked)} requested, less {nairaExact(bill.fee + bill.duty)} in fee and
            duty.
          </p>

          <div className="mt-5 flex flex-col gap-3">
            {steps.map(([what, when, done]) => (
              <div key={what} className="flex items-start gap-3">
                <span
                  className={`mt-1 size-2.5 shrink-0 rounded-full ${
                    done ? "bg-studio-brand" : "bg-studio-line"
                  }`}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span
                    className={`block font-ui text-sm ${
                      done ? "font-semibold text-studio-ink" : "text-studio-body"
                    }`}
                  >
                    {what}
                  </span>
                  <span className="block font-ui text-xs text-studio-muted">{when}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className={`${CARD} mt-4 p-5`} aria-label="If it is declined">
          <h2 className="font-ui text-[15px] font-semibold text-studio-ink">
            If it is turned down
          </h2>
          <p className="mt-2 font-ui text-sm leading-relaxed text-studio-body">
            You are told why, in a line you can read, and the money goes straight back to
            available. Nothing is held while somebody decides.
          </p>
        </section>

        <button type="button" onClick={() => goTo(backTo)} className={`${BTN} mt-4`}>
          Back to your earnings
        </button>
      </div>
    </div>
  );
}
