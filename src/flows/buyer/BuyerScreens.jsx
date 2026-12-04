// The buyer's journey, as drawn.
//
// Reordered around the thing that makes this different from ordering a
// book from abroad: the reader picks the press. So the sequence is where
// are you, then which shop, then what it costs, then your address. The
// total cannot be shown before the shop is chosen, because the shop is
// what sets it.
//
// Phone first at 390px, because most readers arrive on mobile data. A full
// height sheet rather than a centred dialog, the total always visible once
// there is one, the pay button in the thumb zone, and inputs at 16px so
// iOS does not zoom on focus.
//
// Static. Nothing talks to a server, so the figures are the mockup's.
import { Shield, Truck, Tick, Close, Back, Warn, Clock } from "../Glyphs.jsx";

// What the creator keeps and what we take do not move. Printing and
// delivery do, which is the whole point of letting somebody choose.
// One money model across every walkthrough. The creator says what they
// keep, our share is a tenth of that, the shop and the courier charge what
// they charge, and the card fee is solved rather than added because it is a
// percentage of the total it is part of.
//
// The four parties always sum to the total less the gateway's cut, which is
// the same rule the real ledger is written under.
const CREATOR = 4100;
const SHARE_RATE = 0.1;
const CARD_RATE = 0.015;

// Ratings come from readers who actually received a copy, which is why
// the count matters as much as the score: a press with 4.9 from three
// orders has told you much less than one with 4.6 from ninety.
const SHOPS = [
  {
    name: "Printfactory",
    area: "Yaba, Lagos",
    km: "4.2",
    print: 3200,
    delivery: 1500,
    days: "2 to 3 days",
    note: "Nearest to you",
    stars: 4.8,
    reviews: 92,
  },
  {
    name: "Lagos Press Co",
    area: "Surulere, Lagos",
    km: "9.8",
    print: 2900,
    delivery: 2200,
    days: "3 to 4 days",
    note: "Cheapest to print",
    stars: 4.3,
    reviews: 41,
  },
  {
    name: "Ikeja Print Hub",
    area: "Ikeja, Lagos",
    km: "14.1",
    print: 3450,
    delivery: 2600,
    days: "2 to 4 days",
    stars: 4.9,
    reviews: 6,
    young: true,
  },
];

// Half a star is not drawn, because nobody can read it at 13px. Rounded
// to the nearest half and the number shown beside it.
function Stars({ score, count, young }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="inline-flex gap-px">
        {[1, 2, 3, 4, 5].map((n) => (
          <svg
            key={n}
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill={n <= Math.round(score) ? "#92400e" : "#e5e3dc"}
            aria-hidden="true"
          >
            <path d="m12 3 2.7 5.8 6.3.8-4.7 4.3 1.3 6.3L12 17.1 6.4 20.2l1.3-6.3L3 9.6l6.3-.8z" />
          </svg>
        ))}
      </span>
      <span className="font-ui text-[13px] tabular-nums text-studio-body">
        {score.toFixed(1)}
      </span>
      <span className="font-ui text-[13px] text-studio-muted">
        {young ? `${count} orders, still new` : `${count} orders`}
      </span>
    </span>
  );
}

const naira = (n) => `₦${n.toLocaleString()}`;

function billFor(shop, keep = CREATOR) {
  const share = Math.round(keep * SHARE_RATE);
  const beforeFee = keep + share + shop.print + shop.delivery;
  const total = Math.ceil(beforeFee / (1 - CARD_RATE));
  return { keep, share, book: keep + share, fee: total - beforeFee, total };
}

const totalFor = (shop) => billFor(shop).total;

// Whichever shop the person clicking has picked, defaulting to the nearest.
// Read from the player's state rather than held per screen, so the total on
// the payment screen is the one they chose three screens earlier.
const shopIn = (demo) => SHOPS.find((shop) => shop.name === demo?.shop) ?? SHOPS[0];

const FIELD =
  "w-full box-border min-h-[48px] rounded-[10px] border border-studio-edge bg-studio-card px-3.5 font-ui text-base text-studio-ink outline-none placeholder:text-studio-muted focus:border-studio-brand focus:outline focus:outline-2 focus:outline-studio-brand focus:outline-offset-[-1px]";
const LBL = "mb-1.5 block font-ui text-[13px] font-semibold text-studio-ink";
const GO =
  "flex min-h-[52px] items-center justify-center rounded-[10px] bg-studio-brand font-ui text-base font-semibold text-white";
const QUIET =
  "flex min-h-[48px] items-center justify-center rounded-[10px] border border-studio-edge bg-studio-card font-ui text-[15px] font-medium text-studio-body";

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

function Cover({ w = "68px", h = "94px" }) {
  return (
    <div
      style={{ width: w, height: h }}
      className="shrink-0 rounded-lg border border-studio-line bg-studio-shelf"
      aria-hidden="true"
    />
  );
}

// The running total, shown once a shop has been chosen and not before.
function Bill({ shop }) {
  const bill = billFor(shop);
  // Every line shown, including the card fee, so the column adds up. A
  // bill whose parts do not reach its own total reads as a mistake, and
  // a reader checking it is exactly the person you want to convince.
  const rows = [
    ["The book", bill.book],
    [`Printing at ${shop.name}`, shop.print],
    [`Delivery, ${shop.km}km`, shop.delivery],
    ["Card fee", bill.fee],
  ];
  return (
    <div className="rounded-xl border border-studio-line bg-studio-card px-4 py-[15px]">
      {rows.map(([label, amount]) => (
        <div key={label} className="mb-2 flex justify-between gap-3 font-ui text-[15px]">
          <span className="min-w-0">{label}</span>
          <span className="shrink-0 tabular-nums">{naira(amount)}</span>
        </div>
      ))}
      <div className="flex justify-between border-t border-studio-line pt-2.5 font-ui text-[17px] font-semibold text-studio-ink">
        <span>Total</span>
        <span className="tabular-nums">{naira(bill.total)}</span>
      </div>
    </div>
  );
}

// A schematic of where the shops are. Not a real map: Google Maps would
// sit here, and drawing a convincing fake one would make this prototype
// look further along than it is.
function MapStrip() {
  return (
    <div
      className="relative h-[110px] overflow-hidden rounded-xl border border-studio-line bg-studio-shelf"
      role="img"
      aria-label="Three print shops near Yaba, Lagos"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-map-grid bg-[length:26px_26px] opacity-40"
      />
      {[
        { left: "46%", top: "48%", you: true },
        { left: "30%", top: "30%" },
        { left: "66%", top: "62%" },
        { left: "76%", top: "26%" },
      ].map((pin) => (
        <span
          key={`${pin.left}-${pin.top}`}
          style={{ left: pin.left, top: pin.top }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
            pin.you
              ? "size-3.5 border-2 border-white bg-studio-info"
              : "size-2.5 bg-studio-brand"
          }`}
          aria-hidden="true"
        />
      ))}
      <span className="absolute bottom-2 left-3 rounded-full bg-studio-card/90 px-2 py-0.5 font-ui text-[11px] font-medium text-studio-muted">
        3 shops within 15km
      </span>
    </div>
  );
}

// 1. The checkout opening over the creator's own page.
export function OnTheirSite({ next, back, goTo, demo, set }) {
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

          <p className="mt-4 font-ui text-sm leading-relaxed">
            Printed near you and delivered, so nothing crosses a border and there is nothing to
            pay at customs.
          </p>

          <button type="button" onClick={next} className={`${GO} mt-4`}>Where should it go?</button>
          <p className="mt-3 text-center font-ui text-xs leading-snug text-studio-muted">
            Three steps, nothing charged until the last one.
          </p>
        </div>
      </div>
    </div>
  );
}

// 2. Where they are. Country then city, because the city is what decides
// which presses are even in range.
export function Where({ next, back, goTo, demo, set }) {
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

        <h2 className="mt-6 font-ui text-base font-semibold text-studio-ink">Where are you?</h2>
        <p className="mt-1 font-ui text-[13px] leading-relaxed text-studio-muted">
          We print at a shop near you rather than shipping it in, so this decides both the price
          and how long it takes.
        </p>

        <div className="mt-4">
          <span className={LBL}>Country</span>
          <div className={`${FIELD} flex items-center justify-between`}>
            <span>Nigeria</span>
            <span aria-hidden="true" className="text-studio-muted">
              &#9662;
            </span>
          </div>
        </div>

        <div className="mt-3.5">
          <label className={LBL} htmlFor="city">
            City or area
          </label>
          <input id="city" className={FIELD} defaultValue="Yaba, Lagos" />
          <p className="mt-1.5 font-ui text-xs text-studio-muted">
            We guessed from where you are. Change it if that is wrong.
          </p>
        </div>

        <div className="mt-4 flex items-start gap-2.5">
          <Shield tone="#6a28a8" />
          <p className="font-ui text-[13px] leading-relaxed">
            Your payment is protected. You have 48 hours after delivery to report a problem.
          </p>
        </div>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <button type="button" onClick={next} className={GO}>Find print shops near me</button>
        <p className="mt-2 text-center font-ui text-[11px] text-studio-muted">
          Step 1 of 3 · You stay on Ola&rsquo;s site the whole way
        </p>
      </footer>
    </Phone>
  );
}

// 3. The shops. The screen the whole model turns on: a reader choosing
// their own press is what makes a book printed in Lagos cost Lagos money.
export function Printers({ next, back, goTo, demo, set }) {
  const CHOSEN = shopIn(demo);
  return (
    <Phone label="Checkout, step two">
      <SheetHead onBack title="Print shops near you" />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-2.5 pt-4">
        <MapStrip />

        <p className="mt-3.5 font-ui text-[13px] leading-relaxed text-studio-muted">
          Each shop sets its own price, so the total moves with the one you pick. Nearer usually
          means cheaper to deliver and quicker to arrive.
        </p>

        <div role="radiogroup" aria-label="Print shops near you" className="mt-4 flex flex-col gap-2.5">
          {SHOPS.map((shop) => (
            <button
              key={shop.name}
              type="button"
              role="radio"
              aria-checked={shop.name === CHOSEN.name}
              onClick={() => set({ shop: shop.name })}
              className={`w-full rounded-xl border px-4 py-3.5 text-left transition-colors ${
                shop.name === CHOSEN.name
                  ? "border-studio-brand bg-night-picked outline outline-1 outline-studio-brand"
                  : "border-studio-edge bg-studio-card hover:border-studio-edge hover:bg-studio-paper"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-ui text-[15px] font-semibold text-studio-ink">{shop.name}</p>
                  <p className="mt-0.5 font-ui text-[13px] text-studio-muted">
                    {shop.area} · {shop.km}km away
                  </p>
                  <p className="mt-1.5">
                    <Stars score={shop.stars} count={shop.reviews} young={shop.young} />
                  </p>
                </div>
                {shop.name === CHOSEN.name && <Tick tone="#6a28a8" size={18} weight={2.6} />}
              </div>

              {shop.note && (
                <span className="mt-2 inline-block rounded-full bg-studio-brand-soft px-2.5 py-0.5 font-ui text-[11px] font-semibold text-studio-brand">
                  {shop.note}
                </span>
              )}

              <div className="mt-2.5 flex items-end justify-between gap-3 border-t border-studio-line pt-2.5">
                <span className="inline-flex items-center gap-1.5 font-ui text-[13px] text-studio-muted">
                  <Clock size={14} tone="#6b6459" />
                  {shop.days}
                </span>
                <span className="text-right">
                  <span className="block font-ui text-[17px] font-semibold tabular-nums text-studio-ink">
                    {naira(totalFor(shop))}
                  </span>
                  <span className="block font-ui text-[11px] text-studio-muted">
                    all in, delivered
                  </span>
                </span>
              </div>
            </button>
          ))}
        </div>

        <p className="mt-3.5 font-ui text-xs leading-relaxed text-studio-muted">
          Ola is paid the same whichever you choose. The difference is the shop&rsquo;s own price
          and the distance to you.
        </p>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <button type="button" onClick={next} className={GO}>Continue with {CHOSEN.name}</button>
        <p className="mt-2 text-center font-ui text-[11px] text-studio-muted">
          Step 2 of 3 · Nothing is charged yet
        </p>
      </footer>
    </Phone>
  );
}

// 4. What it adds up to, now that there is a shop to add up.
export function Total({ next, back, goTo, demo, set }) {
  const CHOSEN = shopIn(demo);
  return (
    <Phone label="Your total">
      <SheetHead onBack title="Your total" />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-2.5 pt-4">
        <div className="flex gap-3.5">
          <Cover w="56px" h="78px" />
          <div className="min-w-0">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Urokojin, Vol. 1</h2>
            <p className="mt-1 font-ui text-[13px] text-studio-muted">1 copy · by Ola Oriola</p>
          </div>
        </div>

        <div className="mt-4">
          <Bill shop={CHOSEN} />
        </div>

        <div className="mt-4 rounded-xl border border-studio-line bg-studio-card px-4 py-3.5">
          <p className="font-ui text-[13px] font-semibold text-studio-ink">
            Printed at {CHOSEN.name}
          </p>
          <p className="mt-1 font-ui text-[13px] leading-relaxed text-studio-muted">
            {CHOSEN.area}, {CHOSEN.km}km from you. They print it and hand it to a courier.
          </p>
          <p className="mt-2">
            <Stars score={CHOSEN.stars} count={CHOSEN.reviews} young={CHOSEN.young} />
          </p>
          <button type="button" onClick={() => goTo("Print shops near you")} className="mt-2.5 font-ui text-[13px] font-medium text-studio-brand hover:text-studio-brand-dark">
            Pick a different shop
          </button>
        </div>

        <div className="mt-4 flex items-start gap-2.5">
          <Truck />
          <p className="font-ui text-[13px] leading-relaxed">
            <strong className="text-studio-ink">Arrives in {CHOSEN.days}.</strong> Printed in
            Nigeria, so there is nothing to pay at customs and no waiting on a parcel from abroad.
          </p>
        </div>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <button type="button" onClick={next} className={GO}>Continue</button>
        <p className="mt-2 text-center font-ui text-[11px] text-studio-muted">
          Step 3 of 3 · Nothing is charged yet
        </p>
      </footer>
    </Phone>
  );
}

// 5.
export function Details({ next, back, goTo, demo, set }) {
  const CHOSEN = shopIn(demo);
  const rows = [
    { id: "n", label: "Full name", placeholder: "Adaeze Okonkwo" },
    {
      id: "e",
      label: "Email",
      placeholder: "you@example.com",
      note: "We send your receipt and a tracking link here.",
    },
    {
      id: "p",
      label: "Phone",
      placeholder: "0801 234 5678",
      note: "The courier calls this number before they arrive.",
    },
    { id: "a", label: "Address", placeholder: "14 Oduduwa Crescent" },
    {
      id: "l",
      label: "Area or landmark",
      placeholder: "Off Allen Avenue, near the GTB",
      note: "Optional, and it genuinely helps.",
    },
  ];

  return (
    <Phone label="Where it is going">
      <SheetHead onBack title="Where is it going?" />
      <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-studio-line bg-studio-card px-4 py-3">
        <span className="flex min-w-0 items-center gap-2.5">
          <Cover w="26px" h="36px" />
          <span className="truncate font-ui text-[13px] text-studio-muted">
            {CHOSEN.name} · {CHOSEN.days}
          </span>
        </span>
        <span className="whitespace-nowrap font-ui text-[15px] font-semibold tabular-nums text-studio-ink">
          {naira(totalFor(CHOSEN))}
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

        <p className="font-ui text-xs leading-relaxed text-studio-muted">
          We keep your address only to get this parcel to you, and share it with {CHOSEN.name},
          who is printing it. Nothing else.
        </p>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <button type="button" onClick={next} className={GO}>Continue to payment</button>
      </footer>
    </Phone>
  );
}

// 6.
export function Pay({ next, back, goTo, demo, set }) {
  const CHOSEN = shopIn(demo);
  const ways = [
    { name: "Card", note: "Verve, Mastercard, Visa" },
    { name: "Bank transfer", note: "An account number to pay into" },
    { name: "USSD", note: "Pay from your phone, no internet needed" },
  ];
  const way = demo.pay ?? "Card";

  return (
    <Phone label="Payment">
      <SheetHead onBack title="Payment" />

      <div className="shrink-0 border-b border-studio-line bg-studio-card px-4 py-3">
        <div className="mb-1 flex justify-between font-ui text-[13px] text-studio-muted">
          <span>Urokojin, Vol. 1 · 1 copy</span>
          <span className="tabular-nums">{naira(billFor(CHOSEN).book)}</span>
        </div>
        <div className="mb-1 flex justify-between font-ui text-[13px] text-studio-muted">
          <span>
            Printing at {CHOSEN.name}{" "}
            <span className="tabular-nums">· {CHOSEN.stars.toFixed(1)}&#9733;</span>
          </span>
          <span className="tabular-nums">{naira(CHOSEN.print)}</span>
        </div>
        <div className="mb-1 flex justify-between font-ui text-[13px] text-studio-muted">
          <span>Delivery, {CHOSEN.km}km</span>
          <span className="tabular-nums">{naira(CHOSEN.delivery)}</span>
        </div>
        <div className="mb-2 flex justify-between font-ui text-[13px] text-studio-muted">
          <span>Card fee</span>
          <span className="tabular-nums">{naira(billFor(CHOSEN).fee)}</span>
        </div>
        <div className="flex justify-between border-t border-studio-line pt-2 font-ui text-base font-semibold text-studio-ink">
          <span>Total</span>
          <span className="tabular-nums">{naira(totalFor(CHOSEN))}</span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <h2 className="mb-2.5 font-ui text-sm font-semibold text-studio-ink">
          How would you like to pay?
        </h2>

        <div role="radiogroup" aria-label="Payment method">
          {ways.map((option) => (
            <button
              key={option.name}
              type="button"
              role="radio"
              aria-checked={option.name === way}
              onClick={() => set({ pay: option.name })}
              className={`mb-2.5 flex min-h-[56px] w-full items-center gap-3 rounded-[10px] border px-3.5 py-3 text-left font-ui text-[15px] transition-colors ${
                option.name === way
                  ? "border-studio-brand bg-night-picked outline outline-1 outline-studio-brand"
                  : "border-studio-edge bg-studio-card hover:bg-studio-paper"
              }`}
            >
              <span className="min-w-0 flex-[999_1_auto]">
                <span className="block font-medium text-studio-ink">{option.name}</span>
                <span className="block font-ui text-xs text-studio-muted">{option.note}</span>
              </span>
              {option.name === way && <Tick tone="#6a28a8" />}
            </button>
          ))}
        </div>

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
              {["MM / YY", "CVV"].map((label) => (
                <div
                  key={label}
                  className="flex h-12 flex-[999_1_0] items-center rounded-lg border border-dashed border-studio-edge bg-studio-paper px-3.5 font-ui text-[13px] text-studio-muted"
                >
                  {label}
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-3 font-ui text-xs leading-relaxed text-studio-muted">
          Your money is held until the book reaches you and the 48 hours are up. If it arrives
          damaged, send a photo and we will sort it.
        </p>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <button type="button" onClick={next} className={GO}>Pay {naira(totalFor(CHOSEN))}</button>
      </footer>
    </Phone>
  );
}

// 7.
export function Done({ next, back, goTo, demo, set }) {
  const CHOSEN = shopIn(demo);
  const steps = [
    `${CHOSEN.name} in ${CHOSEN.area} gets your copy today.`,
    "It is printed, then couriered to you. The driver calls before arriving.",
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
            Ola Oriola gets the larger part of what you paid, and {CHOSEN.name} is paid for the
            printing. Nothing went on international shipping, because nothing crossed a border.
          </p>
        </section>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <button type="button" onClick={next} className={GO}>Follow this order</button>
        <button type="button" onClick={back} className={`${QUIET} mt-2`}>Back to the page</button>
      </footer>
    </Phone>
  );
}

// 8.
export function Status({ next, back, goTo, demo, set }) {
  const CHOSEN = shopIn(demo);
  const stages = [
    { name: "Ordered", when: "17 Nov, 9:42", done: true },
    { name: `Printing at ${CHOSEN.name}`, when: "17 Nov, 14:10", done: true },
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
            <h2 className="font-ui text-[17px] font-semibold text-studio-ink">Urokojin, Vol. 1</h2>
            <p className="mt-1 font-ui text-[13px] text-studio-muted">
              Order <span className="tabular-nums">VO-1044</span> · 1 copy
            </p>
            <p className="mt-1 font-ui text-[13px] tabular-nums text-studio-muted">
              {naira(totalFor(CHOSEN))}
            </p>
            <p className="mt-1.5 font-ui text-xs text-studio-muted">
              Printed by {CHOSEN.name} · {CHOSEN.stars.toFixed(1)}&#9733; from {CHOSEN.reviews}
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
          <button type="button" onClick={back} className={QUIET}>Report a problem</button>
        </section>
      </div>
    </Phone>
  );
}

// 9. Nowhere near them. Not a dead end: it says why, and offers to say
// when that changes.
export function NoPrinter({ next, back, goTo, demo, set }) {
  return (
    <Phone label="No print shop near you">
      <SheetHead onBack title="Print shops near you" />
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

        <div className="mt-4">
          <span className={LBL}>Where you are</span>
          <div className={`${FIELD} flex items-center`}>Accra, Ghana</div>
        </div>

        <div
          role="status"
          className="mt-4 flex gap-2.5 rounded-[10px] border border-studio-note-line border-l-4 border-l-studio-warn bg-studio-note-soft px-4 py-[15px]"
        >
          <Warn />
          <div className="min-w-0">
            <p className="font-ui text-sm font-semibold text-studio-warn">
              No print shop in Ghana yet
            </p>
            <p className="mt-1.5 font-ui text-[13px] leading-relaxed text-studio-note-ink">
              The nearest print shop we work with is in Lagos, 420km away. Shipping it across a border
              would cost more than the book, which is the whole thing we are trying to avoid.
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-studio-line bg-studio-card p-4">
          <h2 className="font-ui text-[15px] font-semibold text-studio-ink">
            Want it when we get there?
          </h2>
          <p className="mb-3.5 mt-1 font-ui text-[13px] leading-relaxed text-studio-muted">
            We will email you once, when a shop in Ghana opens. Nothing else, and no charge now.
          </p>
          <label className={LBL} htmlFor="w-email">
            Email
          </label>
          <input id="w-email" className={FIELD} placeholder="you@example.com" />
          <button type="button" onClick={next} className={`${GO} mt-3`}>Tell me when Ghana opens</button>
        </div>

        <p className="mt-3.5 text-center font-ui text-xs leading-relaxed text-studio-muted">
          Nothing has been ordered and nothing has been charged.
        </p>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <button type="button" onClick={back} className={QUIET}>Try another city</button>
      </footer>
    </Phone>
  );
}

// 10. Rating the press, after it has arrived.
//
// Asked once, two days after delivery, and only of somebody who actually
// received a copy. That is the whole worth of it: a score anybody can
// leave is a score nobody believes, and the reason to show presses a
// rating at all is to make the ones doing careful work visible.
//
// About the printing, not the book. A reader who disliked the story must
// not be able to damage the shop that printed it well.
export function Rate({ next, demo, set }) {
  const CHOSEN = shopIn(demo);
  const score = demo.stars ?? 0;
  const tags = ["Printed well", "Arrived early", "Well packed", "Colours true to the file"];
  const chosen = demo.tags ?? [];

  return (
    <Phone label="Rate the print shop">
      <SheetHead title="How did it arrive?" />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-5">
        <div className="flex gap-3.5">
          <Cover w="56px" h="78px" />
          <div className="min-w-0">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Urokojin, Vol. 1</h2>
            <p className="mt-1 font-ui text-[13px] text-studio-muted">
              Printed by {CHOSEN.name} · delivered 19 November
            </p>
          </div>
        </div>

        <p className="mt-5 font-ui text-sm leading-relaxed">
          This is about the printing and the delivery, not the book. Ola does not see it as a
          review of the story.
        </p>

        <div
          role="radiogroup"
          aria-label="Stars"
          className="mt-4 flex justify-center gap-2 rounded-xl border border-studio-line bg-studio-card py-5"
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={n === score}
              aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
              onClick={() => set({ stars: n })}
              className="p-1"
            >
              <svg width="34" height="34" viewBox="0 0 24 24" fill={n <= score ? "#92400e" : "#e5e3dc"} aria-hidden="true">
                <path d="m12 3 2.7 5.8 6.3.8-4.7 4.3 1.3 6.3L12 17.1 6.4 20.2l1.3-6.3L3 9.6l6.3-.8z" />
              </svg>
            </button>
          ))}
        </div>

        {score > 0 && (
          <>
            <p className="mt-4 font-ui text-[13px] font-semibold text-studio-ink">
              What went well?
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {tags.map((tag) => {
                const on = chosen.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      set({
                        tags: on ? chosen.filter((row) => row !== tag) : [...chosen, tag],
                      })
                    }
                    className={`inline-flex min-h-[38px] items-center rounded-full border px-3.5 font-ui text-[13px] font-medium transition-colors ${
                      on
                        ? "border-studio-brand bg-night-picked text-studio-brand"
                        : "border-studio-edge bg-studio-card text-studio-body"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              <label className={LBL} htmlFor="rate-note">
                Anything else
              </label>
              <textarea
                id="rate-note"
                rows={3}
                className={`${FIELD} resize-y py-3`}
                placeholder="Optional. The print shop reads this."
              />
            </div>
          </>
        )}

        <p className="mt-4 font-ui text-xs leading-relaxed text-studio-muted">
          Shown on {CHOSEN.name}&rsquo;s card the next time somebody near you is choosing. Your
          name is not.
        </p>
      </div>

      <footer className="shrink-0 border-t border-studio-line bg-studio-card px-4 pb-[18px] pt-3">
        <button type="button" onClick={next} disabled={!score} className={GO}>
          {score ? "Send it" : "Pick a rating"}
        </button>
        <button type="button" onClick={next} className={`${QUIET} mt-2`}>
          Not now
        </button>
      </footer>
    </Phone>
  );
}
