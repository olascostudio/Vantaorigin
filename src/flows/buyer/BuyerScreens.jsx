// The buyer's journey, as drawn.
//
// Phone first at 390px, because most readers arrive on mobile data. A full
// height sheet rather than a centred dialog, the total always visible, the
// pay button in the thumb zone, and inputs at 16px so iOS does not zoom on
// focus.
//
// Static on purpose. Nothing here talks to a server, so the figures are the
// mockup's figures and the forms keep nothing.
import { Shield, Truck, Tick, Close, Back, Warn } from "../Glyphs.jsx";

const MONEY = { book: "₦9,500", delivery: "₦1,500", total: "₦11,000" };

// The phone, so a 390px design is not stretched across a desktop window.
function Phone({ children, label }) {
  return (
    <div className="flex justify-center px-4 py-8">
      <div
        aria-label={label}
        className="flex h-[844px] w-[390px] max-w-full flex-col overflow-hidden rounded-[22px] border border-white/10 bg-studio-paper font-ui text-studio-body shadow-2xl"
      >
        {children}
      </div>
    </div>
  );
}

function SheetHead({ onBack, title }) {
  return (
    <header className="flex shrink-0 items-center gap-1.5 border-b border-studio-line bg-studio-card px-3 py-2">
      {onBack ? (
        <span className="flex size-11 items-center justify-center text-studio-body">
          <Back />
        </span>
      ) : null}
      {title ? (
        // A heading rather than a styled span: these sheets are whole
        // screens, and a screen with no h1 anywhere gives a screen reader
        // nothing to land on.
        <h1 className="min-w-0 flex-[999_1_auto] font-ui text-sm font-semibold text-studio-ink">
          {title}
        </h1>
      ) : (
        <span className="inline-flex min-w-0 flex-[999_1_auto] items-center gap-1.5 font-ui text-xs font-semibold text-studio-muted">
          <Shield />
          Secure checkout by VantaOrigin
        </span>
      )}
      <span className="flex size-11 items-center justify-center text-studio-muted">
        <Close />
      </span>
    </header>
  );
}

function Totals({ big }) {
  return (
    <div
      className={`rounded-xl border border-studio-line bg-studio-card ${big ? "px-4 py-[15px]" : "px-4 py-3.5"}`}
    >
      <div className="mb-2 flex justify-between font-ui text-[15px]">
        <span>Book</span>
        <span className="tabular-nums">{MONEY.book}</span>
      </div>
      <div className="mb-2.5 flex justify-between font-ui text-[15px]">
        <span>Delivery to Lagos</span>
        <span className="tabular-nums">{MONEY.delivery}</span>
      </div>
      <div className="flex justify-between border-t border-studio-line pt-2.5 font-ui text-[17px] font-semibold text-studio-ink">
        <span>Total</span>
        <span className="tabular-nums">{MONEY.total}</span>
      </div>
    </div>
  );
}

function Cover({ w = "68px", h = "94px" }) {
  return (
    <div
      style={{ width: w, height: h }}
      className="shrink-0 rounded-lg border border-studio-line bg-studio-shelf"
      aria-hidden="true"
    />
  );
}

const FIELD =
  "w-full box-border min-h-[48px] rounded-[10px] border border-studio-edge bg-studio-card px-3.5 font-ui text-base text-studio-ink outline-none placeholder:text-studio-muted focus:border-studio-brand focus:outline focus:outline-2 focus:outline-studio-brand focus:outline-offset-[-1px]";
const LBL = "mb-1.5 block font-ui text-[13px] font-semibold text-studio-ink";
const GO =
  "flex min-h-[52px] items-center justify-center rounded-[10px] bg-studio-brand font-ui text-base font-semibold text-white";

// 1. The checkout opening over the creator's own page, which is the whole
// idea: the reader never leaves the site they were already on.
export function OnTheirSite() {
  return (
    <div className="relative min-h-[720px] overflow-hidden bg-night-page px-4 py-7 sm:px-12">
      <div aria-hidden="true" className="opacity-50 blur-[1.5px]">
        <div className="flex flex-wrap items-center justify-between gap-5 border-b border-night-page-line pb-5">
          <span className="font-studio text-xl font-bold text-white">VantaOrigin</span>
          <span className="flex gap-6 font-ui text-sm text-night-page-mute">
            <span>Discover</span>
            <span>Creators</span>
            <span>Marketplace</span>
          </span>
        </div>
        <div className="mt-11 flex flex-wrap gap-11">
          <div className="h-[400px] w-[300px] shrink-0 rounded-2xl border border-night-page-line bg-night-page-card" />
          <div className="min-w-0 flex-[999_1_380px] pt-2.5">
            <p className="font-ui text-[13px] font-semibold uppercase tracking-[0.14em] text-night-page-accent">
              The Vantaverse
            </p>
            <h2 className="mt-3 font-studio text-[52px] font-bold leading-none tracking-[-0.02em] text-white">
              Urokojin, Vol. 1
            </h2>
            <p className="mt-4 max-w-[520px] font-ui text-[17px] leading-relaxed text-night-page-body">
              What was left behind when the First Chaos struck the first laws of reality.
            </p>
            <span className="mt-7 inline-flex min-h-[52px] items-center rounded-[10px] bg-studio-brand px-[30px] font-ui text-base font-semibold text-white">
              Buy this book
            </span>
          </div>
        </div>
      </div>

      <div aria-hidden="true" className="absolute inset-0 bg-night-page/[0.82]" />

      <div
        role="dialog"
        aria-label="Checkout"
        className="absolute left-1/2 top-1/2 w-[430px] max-w-[calc(100%-48px)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl bg-studio-paper font-ui text-studio-body shadow-2xl"
      >
        <SheetHead />
        <div className="p-5">
          <div className="flex gap-3.5">
            <Cover w="62px" h="86px" />
            <div className="min-w-0">
              <h1 className="font-ui text-[17px] font-semibold text-studio-ink">Urokojin, Vol. 1</h1>
              <p className="mt-1 font-ui text-[13px] text-studio-muted">by Ola Oriola</p>
              <p className="mt-2 font-ui text-xs text-studio-muted">Full colour comic · 32 pages</p>
            </div>
          </div>

          <div className="mt-4">
            <span className={LBL}>Deliver to</span>
            <div className={`${FIELD} flex items-center`}>Nigeria</div>
          </div>

          <div className="mt-4">
            <Totals />
          </div>

          <p className="mt-3.5 flex items-center gap-2 font-ui text-[13px]">
            <Truck />
            Arrives in 2 to 4 days. Printed in Nigeria, so nothing to pay at customs.
          </p>

          <div className={`${GO} mt-4`}>Continue</div>
          <p className="mt-3 text-center font-ui text-xs leading-snug text-studio-muted">
            Your payment is protected. You have 48 hours after delivery to report a problem.
          </p>
        </div>
      </div>
    </div>
  );
}

// 2.
export function Price() {
  return (
    <Phone label="Checkout, step one">
      <SheetHead />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-2.5 pt-4">
        <div className="flex gap-3.5">
          <Cover />
          <div className="min-w-0">
            <h1 className="font-ui text-[18px] font-semibold leading-tight text-studio-ink">
              Urokojin, Vol. 1
            </h1>
            <p className="mt-1.5 font-ui text-[13px] text-studio-muted">by Ola Oriola</p>
            <p className="mt-2 font-ui text-xs text-studio-muted">Full colour comic · 32 pages</p>
          </div>
        </div>

        <div className="mt-5">
          <span className={LBL}>Deliver to</span>
          <div className={`${FIELD} flex items-center`}>Nigeria</div>
          <p className="mt-1.5 font-ui text-xs text-studio-muted">
            We guessed from where you are. Change it if that is wrong.
          </p>
        </div>

        <div className="mt-4">
          <Totals big />
        </div>

        <div className="mt-4 flex items-start gap-2.5">
          <Truck />
          <p className="font-ui text-[13px] leading-relaxed">
            <strong className="text-studio-ink">Arrives in 2 to 4 days.</strong> Printed in
            Nigeria, so there is nothing to pay at customs and no waiting on a parcel from abroad.
          </p>
        </div>

        <div className="mt-3 flex items-start gap-2.5">
          <Shield tone="#6a28a8" />
          <p className="font-ui text-[13px] leading-relaxed">
            Your payment is protected. You have 48 hours after delivery to report a problem.
          </p>
        </div>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <div className={GO}>Continue</div>
        <p className="mt-2 text-center font-ui text-[11px] text-studio-muted">
          Step 1 of 3 · You stay on Ola&rsquo;s site the whole way
        </p>
      </footer>
    </Phone>
  );
}

// 3.
export function Details() {
  const rows = [
    { id: "n", label: "Full name", placeholder: "Adaeze Okonkwo" },
    { id: "e", label: "Email", placeholder: "you@example.com", note: "We send your receipt and a tracking link here." },
    { id: "p", label: "Phone", placeholder: "0801 234 5678", note: "The courier calls this number before they arrive." },
    { id: "a", label: "Address", placeholder: "14 Oduduwa Crescent" },
    { id: "l", label: "Area or landmark", placeholder: "Off Allen Avenue, near the GTB", note: "Optional, and it genuinely helps." },
  ];

  return (
    <Phone label="Checkout, step two">
      <SheetHead onBack title="Where is it going?" />
      <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-studio-line bg-studio-card px-4 py-3">
        <span className="flex min-w-0 items-center gap-2.5">
          <Cover w="26px" h="36px" />
          <span className="truncate font-ui text-[13px] text-studio-muted">Urokojin, Vol. 1</span>
        </span>
        <span className="whitespace-nowrap font-ui text-[15px] font-semibold tabular-nums text-studio-ink">
          {MONEY.total}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {rows.map((row) => (
          <div key={row.id} className="mb-3.5">
            <label className={LBL} htmlFor={`d-${row.id}`}>
              {row.label}
            </label>
            <input id={`d-${row.id}`} className={FIELD} placeholder={row.placeholder} />
            {row.note && <p className="mt-1.5 font-ui text-xs text-studio-muted">{row.note}</p>}
          </div>
        ))}

        <div className="mb-3.5 flex gap-3">
          <div className="min-w-0 flex-[999_1_0]">
            <label className={LBL} htmlFor="d-city">
              City
            </label>
            <input id="d-city" className={FIELD} placeholder="Ikeja" />
          </div>
          <div className="min-w-0 flex-[999_1_0]">
            <label className={LBL} htmlFor="d-state">
              State
            </label>
            <div className={`${FIELD} flex items-center`}>Lagos</div>
          </div>
        </div>

        <p className="font-ui text-xs leading-relaxed text-studio-muted">
          We keep your address only to get this parcel to you, and share it with the printer
          handling your order. Nothing else.
        </p>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <div className={GO}>Continue to payment</div>
        <p className="mt-2 text-center font-ui text-[11px] text-studio-muted">
          Step 2 of 3 · Nothing is charged yet
        </p>
      </footer>
    </Phone>
  );
}

// 4.
export function Pay() {
  const ways = [
    { name: "Card", note: "Verve, Mastercard, Visa", on: true },
    { name: "Bank transfer", note: "An account number to pay into" },
    { name: "USSD", note: "Pay from your phone, no internet needed" },
  ];

  return (
    <Phone label="Checkout, step three">
      <SheetHead onBack title="Payment" />

      <div className="shrink-0 border-b border-studio-line bg-studio-card px-4 py-3">
        <div className="mb-1 flex justify-between font-ui text-[13px] text-studio-muted">
          <span>Urokojin, Vol. 1 · 1 copy</span>
          <span className="tabular-nums">{MONEY.book}</span>
        </div>
        <div className="mb-2 flex justify-between font-ui text-[13px] text-studio-muted">
          <span>Delivery, Ikeja</span>
          <span className="tabular-nums">{MONEY.delivery}</span>
        </div>
        <div className="flex justify-between border-t border-studio-line pt-2 font-ui text-base font-semibold text-studio-ink">
          <span>Total</span>
          <span className="tabular-nums">{MONEY.total}</span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <h2 className="mb-2.5 font-ui text-sm font-semibold text-studio-ink">
          How would you like to pay?
        </h2>

        {ways.map((way) => (
          <div
            key={way.name}
            className={`mb-2.5 flex min-h-[56px] items-center gap-3 rounded-[10px] border px-3.5 py-3 font-ui text-[15px] ${
              way.on
                ? "border-studio-brand bg-night-picked outline outline-1 outline-studio-brand"
                : "border-studio-edge bg-studio-card"
            }`}
          >
            <span className="min-w-0 flex-[999_1_auto]">
              <span className="block font-medium text-studio-ink">{way.name}</span>
              <span className="block font-ui text-xs text-studio-muted">{way.note}</span>
            </span>
            {way.on && <Tick tone="#6a28a8" />}
          </div>
        ))}

        <div className="mt-4 overflow-hidden rounded-xl border border-studio-line bg-studio-card">
          <p className="flex items-center gap-2 border-b border-studio-line bg-studio-paper px-3.5 py-2.5 font-ui text-xs text-studio-muted">
            <Shield />
            Handled by Paystack. We never see your card.
          </p>
          <div className="p-3.5">
            <div className="flex h-12 items-center rounded-lg border border-dashed border-studio-edge bg-studio-paper px-3.5 font-ui text-[13px] text-studio-muted">
              Card number
            </div>
            <div className="mt-2.5 flex gap-2.5">
              <div className="flex h-12 flex-[999_1_0] items-center rounded-lg border border-dashed border-studio-edge bg-studio-paper px-3.5 font-ui text-[13px] text-studio-muted">
                MM / YY
              </div>
              <div className="flex h-12 flex-[999_1_0] items-center rounded-lg border border-dashed border-studio-edge bg-studio-paper px-3.5 font-ui text-[13px] text-studio-muted">
                CVV
              </div>
            </div>
          </div>
        </div>

        <p className="mt-3 font-ui text-xs leading-relaxed text-studio-muted">
          Your money is held until the book reaches you and the 48 hours are up. If it arrives
          damaged, send a photo and we will sort it.
        </p>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <div className={GO}>Pay {MONEY.total}</div>
        <p className="mt-2 text-center font-ui text-[11px] text-studio-muted">Step 3 of 3</p>
      </footer>
    </Phone>
  );
}

// 5.
export function Done() {
  const steps = [
    "A printer in Lagos gets your copy today.",
    "It is printed, then couriered to Ikeja. The driver calls before arriving.",
    "You have 48 hours after it lands to tell us if anything is wrong.",
  ];

  return (
    <Phone label="Order placed">
      <header className="flex shrink-0 items-center justify-end border-b border-studio-line bg-studio-card px-3 py-2">
        <span className="flex size-11 items-center justify-center text-studio-muted">
          <Close />
        </span>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-6">
        <div className="flex flex-col items-center text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-studio-good">
            <Tick tone="#ffffff" size={28} weight={2.6} />
          </span>
          <h1 className="mt-4 font-studio text-[26px] font-bold tracking-[-0.02em] text-studio-ink">
            That is paid for
          </h1>
          <p className="mt-2 font-ui text-sm leading-relaxed">
            Order <strong className="tabular-nums text-studio-ink">VO-1044</strong>. We have
            emailed the receipt and a link to follow it.
          </p>
        </div>

        <section
          aria-label="What happens now"
          className="mt-6 rounded-xl border border-studio-line bg-studio-card px-4 py-[18px]"
        >
          <h2 className="mb-3.5 font-ui text-sm font-semibold text-studio-ink">
            What happens now
          </h2>
          {steps.map((text, at) => (
            <div key={text} className="flex gap-3 pb-3.5 last:pb-0">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-studio-brand-soft font-ui text-xs font-semibold tabular-nums text-studio-brand">
                {at + 1}
              </span>
              <p className="font-ui text-[13px] leading-relaxed">{text}</p>
            </div>
          ))}
          <p className="mt-4 flex items-center gap-2 border-t border-studio-line pt-3.5 font-ui text-[13px] font-medium text-studio-ink">
            <Truck />
            Expected 19 to 21 November
          </p>
        </section>

        <section className="mt-3.5 rounded-xl border border-studio-line bg-studio-card p-4">
          <p className="font-ui text-[13px] leading-relaxed">
            Ola Oriola gets the larger part of what you paid. Nothing went on international
            shipping, because nothing crossed a border.
          </p>
        </section>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <div className={GO}>Follow this order</div>
        <div className="mt-2 flex min-h-[48px] items-center justify-center rounded-[10px] border border-studio-edge bg-studio-card font-ui text-[15px] font-medium text-studio-body">
          Back to the page
        </div>
      </footer>
    </Phone>
  );
}

// 6. The country we cannot print in. The design gives it a screen of its
// own rather than a dead end, because "we do not sell here" with no reason
// reads as a bug.
export function Waitlist() {
  return (
    <Phone label="No printer there yet">
      <SheetHead />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-2.5 pt-4">
        <div className="flex gap-3.5">
          <Cover />
          <div className="min-w-0">
            <h1 className="font-ui text-[18px] font-semibold leading-tight text-studio-ink">
              Urokojin, Vol. 1
            </h1>
            <p className="mt-1.5 font-ui text-[13px] text-studio-muted">by Ola Oriola</p>
          </div>
        </div>

        <div className="mt-5">
          <span className={LBL}>Deliver to</span>
          <div className={`${FIELD} flex items-center`}>Ghana</div>
        </div>

        <div
          role="status"
          className="mt-4 flex gap-2.5 rounded-[10px] border border-studio-note-line border-l-4 border-l-studio-warn bg-studio-note-soft px-4 py-[15px]"
        >
          <Warn />
          <div className="min-w-0">
            <p className="font-ui text-sm font-semibold text-studio-warn">
              No printer in Ghana yet
            </p>
            <p className="mt-1.5 font-ui text-[13px] leading-relaxed text-studio-note-ink">
              We only sell where we can print locally. Shipping this from another country would
              cost more than the book, which is the whole thing we are trying to avoid.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-studio-line bg-studio-card p-4">
          <h2 className="font-ui text-[15px] font-semibold text-studio-ink">
            Want it when we get there?
          </h2>
          <p className="mb-3.5 mt-1 font-ui text-[13px] leading-relaxed text-studio-muted">
            We will email you once, when Ghana opens. Nothing else, and no charge now.
          </p>
          <label className={LBL} htmlFor="w-email">
            Email
          </label>
          <input id="w-email" className={FIELD} placeholder="you@example.com" />
          <div className={`${GO} mt-3`}>Tell me when Ghana opens</div>
        </div>

        <p className="mt-3.5 text-center font-ui text-xs leading-relaxed text-studio-muted">
          Nothing has been ordered and nothing has been charged.
        </p>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <div className="flex min-h-[50px] items-center justify-center rounded-[10px] border border-studio-edge bg-studio-card font-ui text-[15px] font-medium text-studio-body">
          Pick another country
        </div>
      </footer>
    </Phone>
  );
}

// 7.
export function Status() {
  const stages = [
    { name: "Ordered", when: "17 Nov, 9:42", done: true },
    { name: "Printing", when: "17 Nov, 14:10", done: true },
    { name: "With the courier", when: "Expected 19 Nov", now: true },
    { name: "Delivered", when: "19 to 21 Nov" },
  ];

  return (
    <Phone label="Your order">
      <SheetHead title="Your order" />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-4">
        <div className="flex gap-3.5">
          <Cover w="56px" h="78px" />
          <div className="min-w-0">
            <h1 className="font-ui text-[17px] font-semibold text-studio-ink">Urokojin, Vol. 1</h1>
            <p className="mt-1 font-ui text-[13px] text-studio-muted">
              Order <span className="tabular-nums">VO-1044</span> · 1 copy
            </p>
            <p className="mt-1 font-ui text-[13px] tabular-nums text-studio-muted">
              {MONEY.total}
            </p>
          </div>
        </div>

        <section
          aria-label="Progress"
          className="mt-5 rounded-xl border border-studio-line bg-studio-card p-4"
        >
          {stages.map((stage, at) => (
            <div key={stage.name} className="relative flex gap-3 pb-5 last:pb-0">
              {at < stages.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute left-[11px] top-6 h-[calc(100%-1.5rem)] w-px bg-studio-line"
                />
              )}
              <span
                className={`relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full ${
                  stage.done
                    ? "bg-studio-good"
                    : stage.now
                      ? "bg-studio-brand"
                      : "border border-studio-edge bg-studio-card"
                }`}
              >
                {stage.done && <Tick tone="#ffffff" size={13} weight={3} />}
              </span>
              <div className="min-w-0">
                <p
                  className={`font-ui text-sm ${
                    stage.done || stage.now
                      ? "font-semibold text-studio-ink"
                      : "text-studio-muted"
                  }`}
                >
                  {stage.name}
                </p>
                <p className="mt-0.5 font-ui text-xs text-studio-muted">{stage.when}</p>
              </div>
            </div>
          ))}
        </section>

        <section
          aria-label="Something wrong"
          className="mt-3.5 rounded-xl border border-studio-line bg-studio-card p-4"
        >
          <h2 className="font-ui text-[15px] font-semibold text-studio-ink">
            Is something wrong with it?
          </h2>
          <p className="mb-3 mt-1 font-ui text-[13px] leading-relaxed text-studio-muted">
            You have 48 hours after it arrives. Send a photo and we will reprint or refund it.
          </p>
          <div className="flex min-h-[48px] items-center justify-center rounded-[10px] border border-studio-edge bg-studio-card font-ui text-[15px] font-medium text-studio-body">
            Report a problem
          </div>
        </section>
      </div>
    </Phone>
  );
}
