// A creator's journey, as drawn, and clickable.
//
// Every control here works against demo state held by the player, so a
// price typed on one screen is still that price two screens later. None of
// it reaches a server: the arithmetic is the real formula run in the
// browser, which is exactly what the built screens must never do, and
// exactly what a walkthrough has to do to be worth clicking.
//
// The pricing model is the corrected one. A creator says what they want to
// KEEP, and the buyer's total is that plus printing, plus delivery, plus
// our share. Their take is the input and the buyer's total is the output,
// so there is no floor to enforce and nothing to refuse.
import { useState } from "react";
import { StudioFrame, CARD, TH, TD, NUM, BTN, BTN_QUIET, FIELD, LABEL } from "../Chrome.jsx";
import { Box, Clock, Tick, Truck } from "../Glyphs.jsx";

// What each country costs us before the creator's own take. Printing is the
// cheapest nearby press; a reader who picks a dearer one pays the
// difference, and the creator's take does not move.
const PLACES = [
  {
    code: "NG",
    name: "Nigeria",
    symbol: "₦",
    rail: "NGN · Paystack · 2 to 4 days",
    print: 3200,
    delivery: 1500,
    feeRate: 0.015,
    keep: 4100,
    step: 100,
  },
  {
    code: "GB",
    name: "United Kingdom",
    symbol: "£",
    rail: "GBP · Stripe · 3 to 5 days",
    print: 410,
    delivery: 290,
    feeRate: 0.029,
    keep: 530,
    step: 10,
    minor: true,
  },
  {
    code: "GH",
    name: "Ghana",
    symbol: "₵",
    rail: "No press yet",
    closed: true,
  },
];

const PLATFORM_RATE = 0.1;

// The buyer's total, from the creator's take upwards. The card fee is a cut
// of the total it is part of, so it is solved rather than added: the other
// three parts divided by what is left after the gateway takes its share.
function billFor(place, keep) {
  const parts = keep + place.print + place.delivery;
  const platform = Math.round(keep * PLATFORM_RATE);
  const beforeFee = parts + platform;
  const total = Math.ceil(beforeFee / (1 - place.feeRate));
  return { platform, fee: total - beforeFee, total };
}

const show = (place, amount) =>
  place.minor
    ? `${place.symbol}${(amount / 100).toFixed(2)}`
    : `${place.symbol}${amount.toLocaleString()}`;

function Figure({ label, value, note }) {
  return (
    <div className={`${CARD} p-[18px]`}>
      <p className="font-ui text-xs font-semibold text-studio-muted">{label}</p>
      <p className="mt-2.5 font-ui text-[30px] font-semibold leading-none tabular-nums text-studio-ink">
        {value}
      </p>
      {note && <p className="mt-1.5 font-ui text-xs text-studio-muted">{note}</p>}
    </div>
  );
}

const Plus = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
);

// 1.
export function Dashboard({ next, goTo, demo }) {
  const orders = [
    ["VO-1043", "Urokojin, Vol. 1", "In production", "warn", "₦4,100"],
    ["VO-1042", "Atlas Veyron", "Shipped", "info", "₦4,100"],
    ["VO-1041", "Urokojin, Vol. 1", "Completed", "good", "₦4,100"],
  ];

  return (
    <StudioFrame
      goTo={goTo}
      here="Dashboard"
      title="Dashboard"
      lead="Your books, your orders, and what you are owed."
      action={
        <button type="button" className={BTN} onClick={() => goTo("Adding a book")}>
          <Plus />
          Add a book
        </button>
      }
    >
      <section aria-label="Summary" className="mt-[26px] grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Figure label="Books published" value={demo.published ? 3 : 2} />
        <Figure label="Orders this month" value="18" />
        <Figure label="Awaiting fulfilment" value="4" />
        <Figure label="Owed to you" value="₦74,200" note="Held until each order completes" />
      </section>

      <div className="mt-[22px] flex flex-wrap items-start gap-5">
        <section className={`${CARD} min-w-0 flex-[999_1_420px]`} aria-label="Recent orders">
          <div className="flex items-center justify-between gap-3 border-b border-studio-line px-5 py-4">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Recent orders</h2>
            <button
              type="button"
              onClick={() => goTo("Their orders")}
              className="font-ui text-[13px] font-medium text-studio-brand hover:text-studio-brand-dark"
            >
              All orders
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  {["Order", "Book", "Status", "Your share"].map((head, at) => (
                    <th key={head} scope="col" className={`${TH} ${at === 3 ? NUM : ""}`}>
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map(([ref, book, state, tone, share]) => {
                  const Mark = tone === "good" ? Tick : tone === "info" ? Truck : Clock;
                  const colour =
                    tone === "good"
                      ? "text-studio-good"
                      : tone === "info"
                        ? "text-studio-info"
                        : "text-studio-warn";
                  return (
                    <tr key={ref}>
                      <td className={`${TD} tabular-nums`}>{ref}</td>
                      <td className={`${TD} font-medium text-studio-ink`}>{book}</td>
                      <td className={TD}>
                        <span
                          className={`inline-flex items-center gap-1.5 font-ui text-[13px] font-medium ${colour}`}
                        >
                          <Mark size={14} tone="currentColor" />
                          {state}
                        </span>
                      </td>
                      <td className={`${TD} ${NUM}`}>{share}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className={`${CARD} min-w-0 flex-[1_1_300px] p-5`} aria-label="Set-up">
          <h2 className="font-ui text-base font-semibold text-studio-ink">Finish setting up</h2>
          <p className="mb-4 mt-1.5 font-ui text-[13px] text-studio-muted">
            {demo.published ? "You are selling." : "What is left before readers can buy."}
          </p>

          <Task done label="Upload your print files" />
          <Task
            done={Boolean(demo.keep)}
            label="Set a price for each country"
            cta="Open pricing"
            onGo={() => goTo("Pricing it per country")}
          />
          <Task
            done={Boolean(demo.published)}
            label="Put the button on your site"
            cta="Get the code"
            onGo={() => goTo("Putting it on their own site")}
          />
        </section>
      </div>

      <button type="button" onClick={next} className={`${BTN_QUIET} mt-6`}>
        Next: their books
      </button>
    </StudioFrame>
  );
}

function Task({ done, label, cta, onGo }) {
  return (
    <div className="flex items-start gap-2.5 border-t border-studio-line py-3">
      {done ? (
        <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-studio-good">
          <Tick tone="#ffffff" size={12} weight={3} />
        </span>
      ) : (
        <span className="mt-px size-5 shrink-0 rounded-full border-[1.5px] border-studio-edge" />
      )}
      <div className="min-w-0">
        <p
          className={`font-ui text-sm ${
            done ? "text-studio-muted line-through" : "font-medium text-studio-ink"
          }`}
        >
          {label}
        </p>
        {!done && cta && (
          <button
            type="button"
            onClick={onGo}
            className="mt-1 font-ui text-[13px] font-medium text-studio-brand hover:text-studio-brand-dark"
          >
            {cta}
          </button>
        )}
      </div>
    </div>
  );
}

// 2.
export function Books({ goTo, demo }) {
  const ng = PLACES[0];
  const keep = demo.keep ?? ng.keep;

  const books = [
    {
      title: "Urokojin, Vol. 1",
      spec: "6.625 × 10.25in full colour comic · 32 pages",
      state: demo.published
        ? "On sale in 2 countries"
        : demo.keep
          ? "Priced, ready to go on sale"
          : "Needs a price before it can sell",
      tone: demo.published ? "good" : demo.keep ? "muted" : "warn",
      retail: demo.keep ? show(ng, billFor(ng, keep).total) : "Not set",
      action: demo.published ? "Embed" : demo.keep ? "Put it on sale" : "Set a price",
      to: demo.published ? "Putting it on their own site" : "Pricing it per country",
      primary: !demo.published,
    },
    {
      title: "Atlas Veyron",
      spec: "6 × 9in B&W paperback · 180 pages",
      state: "Needs a price before it can sell",
      tone: "warn",
      retail: "Not set",
      action: "Set a price",
      to: "Pricing it per country",
    },
    {
      title: "The Vantaverse: First Chaos",
      spec: "5.5 × 8.5in B&W paperback · 240 pages",
      state: "Draft, files not uploaded",
      tone: "muted",
      retail: "Not set",
      action: "Finish it",
      to: "Adding a book",
    },
  ];

  return (
    <StudioFrame
      goTo={goTo}
      here="Your books"
      title="Your books"
      lead="Everything you have listed, and where each one stands."
      action={
        <button type="button" className={BTN} onClick={() => goTo("Adding a book")}>
          <Plus />
          Add a book
        </button>
      }
    >
      <section aria-label="Books" className="mt-[26px] flex flex-col gap-3.5">
        {books.map((book) => {
          const Mark = book.tone === "good" ? Tick : book.tone === "warn" ? Clock : Box;
          const colour =
            book.tone === "good"
              ? "text-studio-good"
              : book.tone === "warn"
                ? "text-studio-warn"
                : "text-studio-muted";
          return (
            <article
              key={book.title}
              className={`${CARD} flex flex-wrap items-center gap-[18px] p-[18px]`}
            >
              <div
                className="h-20 w-[58px] shrink-0 rounded-md border border-studio-line bg-studio-shelf"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-[999_1_240px]">
                <h2 className="font-ui text-base font-semibold text-studio-ink">{book.title}</h2>
                <p className="mt-[5px] font-ui text-[13px] text-studio-muted">{book.spec}</p>
                <p
                  className={`mt-2 flex items-center gap-1.5 font-ui text-[13px] font-medium ${colour}`}
                >
                  <Mark size={14} tone="currentColor" />
                  {book.state}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-ui text-xs text-studio-muted">A reader pays</p>
                <p
                  className={`mt-1 font-ui text-lg font-semibold ${
                    book.retail === "Not set" ? "text-studio-muted" : "tabular-nums text-studio-ink"
                  }`}
                >
                  {book.retail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => goTo(book.to)}
                className={book.primary ? BTN : BTN_QUIET}
              >
                {book.action}
              </button>
            </article>
          );
        })}
      </section>
    </StudioFrame>
  );
}

// 3.
export function AddBook({ next, goTo }) {
  const [form, setForm] = useState({
    title: "Urokojin, Vol. 1",
    description: "What was left behind when the First Chaos struck the first laws of reality.",
    format: "6.625 × 10.25in full colour comic",
    pages: "32",
    rights: false,
  });

  const nextStep = [
    "You say what you want to keep on each copy.",
    "We add printing, delivery and our share to get the reader's price.",
    "You paste one line of code on your own site.",
    "A reader buys without leaving your page.",
    "A press near them prints and delivers it.",
    "Your share is released 48 hours after delivery.",
  ];

  return (
    <StudioFrame goTo={goTo} here="Add a book" title="Add a book" lead="Four things, then it can be priced.">
      <div className="mt-[26px] flex flex-wrap items-start gap-5">
        <form
          className="flex min-w-0 flex-[999_1_460px] flex-col gap-[18px]"
          onSubmit={(event) => {
            event.preventDefault();
            goTo("Pricing it per country");
          }}
        >
          <section className={`${CARD} p-[22px]`} aria-label="Details">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Details</h2>
            <p className="mb-[18px] mt-1 font-ui text-[13px] text-studio-muted">
              What a reader sees before they buy.
            </p>

            <div className="mb-4">
              <label className={LABEL} htmlFor="c-title">
                Title
              </label>
              <input
                id="c-title"
                className={FIELD}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="mb-4">
              <label className={LABEL} htmlFor="c-desc">
                Description
              </label>
              <textarea
                id="c-desc"
                rows={3}
                className={`${FIELD} resize-y py-3`}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="flex flex-wrap gap-4">
              <div className="min-w-0 flex-[999_1_240px]">
                <label className={LABEL} htmlFor="c-format">
                  Format
                </label>
                <select
                  id="c-format"
                  className={FIELD}
                  value={form.format}
                  onChange={(e) => setForm({ ...form, format: e.target.value })}
                >
                  <option>6.625 × 10.25in full colour comic</option>
                  <option>6 × 9in B&amp;W paperback</option>
                  <option>5.5 × 8.5in B&amp;W paperback</option>
                  <option>A5 perfect bound</option>
                </select>
                <p className="mt-1.5 font-ui text-xs text-studio-muted">
                  Presses quote per format. This cannot change after an order exists.
                </p>
              </div>
              <div className="min-w-0 flex-[1_1_140px]">
                <label className={LABEL} htmlFor="c-pages">
                  Page count
                </label>
                <input
                  id="c-pages"
                  className={FIELD}
                  type="number"
                  value={form.pages}
                  onChange={(e) => setForm({ ...form, pages: e.target.value })}
                />
              </div>
            </div>
          </section>

          <section className={`${CARD} p-[22px]`} aria-label="Print files">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Print files</h2>
            <p className="mb-[18px] mt-1 font-ui text-[13px] text-studio-muted">
              Held privately. Only the press handling your order sees them, through a link that
              expires.
            </p>
            <div className="mb-3 flex items-center gap-3.5 rounded-[10px] border border-studio-line bg-studio-paper p-3.5">
              <Tick size={20} />
              <div className="min-w-0 flex-[999_1_auto]">
                <p className="font-ui text-sm font-medium text-studio-ink">urokojin-interior.pdf</p>
                <p className="mt-0.5 font-ui text-xs text-studio-muted">32 pages · 48.2 MB</p>
              </div>
              <button type="button" className={BTN_QUIET}>
                Replace
              </button>
            </div>
            <label className={LABEL} htmlFor="c-cover">
              Cover PDF
            </label>
            <input id="c-cover" type="file" className={`${FIELD} py-2.5`} />
            <p className="mt-1.5 font-ui text-xs text-studio-muted">
              Full wrap, with bleed. We check the trim size against the format above.
            </p>
          </section>

          <section className={`${CARD} p-[22px]`} aria-label="Rights">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Rights</h2>
            <p className="mb-4 mt-1 font-ui text-[13px] text-studio-muted">
              We record this with a timestamp when you save.
            </p>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-studio-brand"
                checked={form.rights}
                onChange={(e) => setForm({ ...form, rights: e.target.checked })}
              />
              <span className="font-ui text-sm leading-relaxed">
                I own the print rights for the territories I enable, and I can show that if asked.
              </span>
            </label>
          </section>

          <div className="flex flex-wrap gap-3">
            <button type="submit" className={BTN} disabled={!form.rights}>
              Save and set a price
            </button>
            <button type="button" className={BTN_QUIET} onClick={next}>
              Save as draft
            </button>
          </div>
          {!form.rights && (
            <p className="font-ui text-xs text-studio-muted">
              Tick the rights box and the first button opens.
            </p>
          )}
        </form>

        <aside className={`${CARD} min-w-0 flex-[1_1_280px] p-5`} aria-label="What happens next">
          <h2 className="font-ui text-[15px] font-semibold text-studio-ink">What happens next</h2>
          <ol className="mt-3.5 list-decimal pl-[18px] font-ui text-[13px] leading-[1.7]">
            {nextStep.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </aside>
      </div>
    </StudioFrame>
  );
}

// 4. The screen the whole model turns on, now the right way round: the
// creator types what they keep and the reader's price is the answer.
export function Pricing({ next, goTo, demo, set }) {
  const [typed, setTyped] = useState(() => ({
    NG: String(demo.keep ?? PLACES[0].keep),
    GB: String(demo.keepGB ?? PLACES[1].keep),
  }));

  const valueFor = (place) => {
    const raw = Number(typed[place.code]);
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
  };

  return (
    <StudioFrame
      goTo={goTo}
      here="Regional pricing"
      title="Regional pricing"
      lead="Urokojin, Vol. 1 · 6.625 × 10.25in full colour comic, 32 pages"
    >
      <div
        role="note"
        className="mt-[22px] flex items-start gap-3 rounded-[10px] border border-studio-line bg-studio-card px-4 py-3.5"
      >
        <Tick size={18} />
        <p className="font-ui text-[13px] leading-relaxed">
          <strong className="text-studio-ink">You say what you keep.</strong> Printing, delivery
          and our share are added on top to make the reader&rsquo;s price, so you can never price
          below cost and there is nothing for us to refuse.
        </p>
      </div>

      <section aria-label="Prices by country" className={`${CARD} mt-5 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse">
            <thead>
              <tr>
                {["Country", "You keep", "Printing", "Delivery", "Our share", "Card fee", "A reader pays"].map(
                  (head, at) => (
                    <th key={head} scope="col" className={`${TH} ${at ? NUM : ""}`}>
                      {head}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {PLACES.map((place) => {
                if (place.closed) {
                  return (
                    <tr key={place.code}>
                      <td className={`${TD} border-b-0`}>
                        <span className="font-medium text-studio-muted">{place.name}</span>
                        <span className="block font-ui text-xs text-studio-muted">
                          {place.rail}
                        </span>
                      </td>
                      <td className={`${TD} border-b-0 text-studio-muted`} colSpan={6}>
                        Readers here join a waiting list until a press opens nearby.
                      </td>
                    </tr>
                  );
                }

                const keep = valueFor(place);
                const bill = billFor(place, keep);

                return (
                  <tr key={place.code}>
                    <td className={TD}>
                      <span className="font-medium text-studio-ink">{place.name}</span>
                      <span className="block font-ui text-xs text-studio-muted">{place.rail}</span>
                    </td>
                    <td className={`${TD} ${NUM}`}>
                      <label className="sr-only" htmlFor={`keep-${place.code}`}>
                        What you keep in {place.name}
                      </label>
                      <input
                        id={`keep-${place.code}`}
                        className={`${FIELD} w-[110px] text-right tabular-nums`}
                        type="number"
                        step={place.step}
                        min="0"
                        value={typed[place.code]}
                        onChange={(event) => {
                          const value = event.target.value;
                          setTyped((current) => ({ ...current, [place.code]: value }));
                          if (place.code === "NG") set({ keep: Number(value) || 0 });
                          else set({ keepGB: Number(value) || 0 });
                        }}
                      />
                    </td>
                    <td className={`${TD} ${NUM}`}>{show(place, place.print)}</td>
                    <td className={`${TD} ${NUM}`}>{show(place, place.delivery)}</td>
                    <td className={`${TD} ${NUM}`}>{show(place, bill.platform)}</td>
                    <td className={`${TD} ${NUM} text-studio-muted`}>{show(place, bill.fee)}</td>
                    <td className={`${TD} ${NUM} text-[15px] font-semibold text-studio-ink`}>
                      {keep ? show(place, bill.total) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-center gap-3.5">
        <button
          type="button"
          className={BTN}
          onClick={() => {
            set({ keep: valueFor(PLACES[0]), priced: true });
            next();
          }}
        >
          Save prices
        </button>
        <p className="max-w-[460px] font-ui text-[13px] leading-relaxed text-studio-muted">
          Printing is the nearest press. A reader who picks a dearer one pays the difference, and
          your own take does not move.
        </p>
      </div>
    </StudioFrame>
  );
}

// 5.
export function Embed({ next, goTo, demo, set }) {
  const [copied, setCopied] = useState(false);
  const ng = PLACES[0];
  const keep = demo.keep ?? ng.keep;
  const bill = billFor(ng, keep);

  const snippet = `<script src="https://checkout.vantaorigin.com/embed.js" async></script>

<button data-vanta-book="bk_8f2a41">Buy this book</button>`;

  return (
    <StudioFrame
      goTo={goTo}
      here="Embed code"
      title="Embed code"
      lead="One line on your own site. The reader never leaves it."
    >
      <div className="mt-[26px] flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_460px] flex-col gap-[18px]">
          <section className={`${CARD} p-[22px]`} aria-label="Your sites">
            <h2 className="font-ui text-base font-semibold text-studio-ink">
              Where the button may appear
            </h2>
            <p className="mb-[18px] mt-1 font-ui text-[13px] text-studio-muted">
              The checkout opens only on these sites. Anywhere else it is blocked, which is what
              stops somebody else embedding your book.
            </p>
            {[
              ["vantaorigin.com", "Approved", "good"],
              ["shop.vantaorigin.com", "Waiting for review", "warn"],
            ].map(([site, state, tone]) => (
              <div key={site} className="flex items-center gap-3 border-t border-studio-line py-3.5">
                {tone === "good" ? <Tick size={18} /> : <Clock size={18} />}
                <span className="min-w-0 flex-[999_1_auto] font-ui text-sm font-medium text-studio-ink">
                  {site}
                </span>
                <span
                  className={`font-ui text-[13px] font-medium ${
                    tone === "good" ? "text-studio-good" : "text-studio-warn"
                  }`}
                >
                  {state}
                </span>
              </div>
            ))}
            <form
              className="flex flex-wrap gap-2.5 border-t border-studio-line pt-4"
              onSubmit={(event) => event.preventDefault()}
            >
              <label className="sr-only" htmlFor="site">
                Add a site
              </label>
              <input
                id="site"
                className={`${FIELD} min-w-0 flex-[999_1_220px]`}
                placeholder="yoursite.com"
              />
              <button type="submit" className={BTN_QUIET}>
                Add site
              </button>
            </form>
          </section>

          <section className={`${CARD} p-[22px]`} aria-label="The code">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-ui text-base font-semibold text-studio-ink">
                Paste this where the button should sit
              </h2>
              <button
                type="button"
                className={BTN}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(snippet);
                  } catch {
                    // A refused clipboard is not worth an error here.
                  }
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? "Copied" : "Copy code"}
              </button>
            </div>
            <pre className="m-0 overflow-x-auto rounded-[10px] bg-studio-ink p-4 font-code text-[13px] leading-[1.7] text-studio-code-ink">
              <code>{snippet}</code>
            </pre>
            <p className="mt-3.5 font-ui text-[13px] text-studio-muted">
              The code carries the book&rsquo;s id and nothing else. It never carries a price: that
              is worked out on our side when the order is made.
            </p>
          </section>

          <button
            type="button"
            className={BTN}
            onClick={() => {
              set({ published: true });
              next();
            }}
          >
            {demo.published ? "It is on sale" : "Put it on sale"}
          </button>
        </div>

        <aside className={`${CARD} min-w-0 flex-[1_1_300px] p-5`} aria-label="Preview">
          <h2 className="font-ui text-[15px] font-semibold text-studio-ink">What a reader sees</h2>
          <p className="mb-4 mt-1 font-ui text-[13px] text-studio-muted">
            On your page, over your page.
          </p>
          <div className="rounded-xl border border-studio-line bg-studio-paper p-3.5">
            <div className="rounded-[10px] border border-studio-line bg-studio-card p-4">
              <div
                className="h-[92px] rounded-lg border border-studio-line bg-studio-shelf"
                aria-hidden="true"
              />
              <p className="mt-3 font-ui text-sm font-semibold text-studio-ink">Urokojin, Vol. 1</p>
              <p className="mt-0.5 font-ui text-xs text-studio-muted">by Ola Oriola</p>
              <div className="mt-3.5 border-t border-studio-line pt-3.5">
                {[
                  ["The book", keep + bill.platform],
                  ["Printing, nearest press", ng.print],
                  ["Delivery", ng.delivery],
                ].map(([k, v]) => (
                  <div key={k} className="mb-1.5 flex justify-between gap-3 font-ui text-[13px]">
                    <span className="min-w-0">{k}</span>
                    <span className="shrink-0 tabular-nums">{show(ng, v)}</span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-studio-line pt-2 font-ui text-sm font-semibold text-studio-ink">
                  <span>Total</span>
                  <span className="tabular-nums">{show(ng, bill.total)}</span>
                </div>
              </div>
              <p className="mt-3 font-ui text-xs text-studio-muted">
                Moves with the press they pick. You keep {show(ng, keep)} either way.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </StudioFrame>
  );
}

// 6.
export function Orders({ goTo, demo }) {
  const [filter, setFilter] = useState("All");

  const rows = [
    ["VO-1043", "Urokojin, Vol. 1", "Lagos, NG", "In production", "warn", "₦9,900", "₦4,100"],
    ["VO-1042", "Atlas Veyron", "Abuja, NG", "Shipped", "info", "₦12,400", "₦4,100"],
    ["VO-1040", "Urokojin, Vol. 1", "Ibadan, NG", "Inspection, 31h left", "brand", "₦10,300", "₦4,100"],
    ["VO-1038", "Atlas Veyron", "Leeds, UK", "Damage reported", "bad", "£14.20", "On hold"],
    ["VO-1037", "Urokojin, Vol. 1", "Lagos, NG", "Completed", "good", "₦9,900", "₦4,100"],
  ];

  const chips = [
    ["All", rows.length],
    ["In production", 1],
    ["Shipped", 1],
    ["Inspection window", 1],
    ["Disputed", 1],
    ["Completed", 1],
  ];

  const shown =
    filter === "All"
      ? rows
      : rows.filter(([, , , state]) => state.toLowerCase().startsWith(filter.toLowerCase().slice(0, 7)));

  return (
    <StudioFrame
      goTo={goTo}
      here="Orders"
      title="Orders"
      lead="Every copy sold, where it is, and what it earns you."
    >
      <section aria-label="Totals" className="mt-6 grid gap-4 sm:grid-cols-3">
        <Figure label="Held" value="₦74,200" note="Orders not yet completed" />
        <Figure label="Due to you" value="₦28,700" note="Window passed, no claim raised" />
        <Figure label="Paid out" value="₦143,500" note="Across 6 payouts" />
      </section>

      <div role="group" aria-label="Filter orders" className="mt-6 flex flex-wrap gap-2">
        {chips.map(([name, count]) => (
          <button
            key={name}
            type="button"
            aria-pressed={filter === name}
            onClick={() => setFilter(name)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 font-ui text-[13px] font-medium transition-colors ${
              filter === name
                ? "border-studio-brand bg-studio-brand-soft text-studio-brand"
                : "border-studio-edge bg-studio-card text-studio-body hover:bg-studio-paper"
            }`}
          >
            {name} <span className="tabular-nums">{count}</span>
          </button>
        ))}
      </div>

      <section aria-label="Orders" className={`${CARD} mt-4 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse">
            <thead>
              <tr>
                {["Order", "Book", "Where", "Status", "Reader paid", "Your share"].map((head, at) => (
                  <th key={head} scope="col" className={`${TH} ${at > 3 ? NUM : ""}`}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map(([ref, book, where, state, tone, total, share]) => {
                const Mark =
                  tone === "good" ? Tick : tone === "info" ? Truck : tone === "bad" ? Box : Clock;
                const colour =
                  tone === "good"
                    ? "text-studio-good"
                    : tone === "info"
                      ? "text-studio-info"
                      : tone === "bad"
                        ? "text-studio-bad"
                        : tone === "brand"
                          ? "text-studio-brand"
                          : "text-studio-warn";
                return (
                  <tr key={ref}>
                    <td className={`${TD} tabular-nums`}>{ref}</td>
                    <td className={`${TD} font-medium text-studio-ink`}>{book}</td>
                    <td className={TD}>{where}</td>
                    <td className={TD}>
                      <span
                        className={`inline-flex items-center gap-1.5 font-ui text-[13px] font-medium ${colour}`}
                      >
                        <Mark size={14} tone="currentColor" />
                        {state}
                      </span>
                    </td>
                    <td className={`${TD} ${NUM}`}>{total}</td>
                    <td className={`${TD} ${NUM} ${share === "On hold" ? "text-studio-muted" : ""}`}>
                      {share}
                    </td>
                  </tr>
                );
              })}
              {shown.length === 0 && (
                <tr>
                  <td className={`${TD} border-b-0 text-studio-muted`} colSpan={6}>
                    Nothing in that state right now.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-4 max-w-[640px] font-ui text-[13px] leading-relaxed text-studio-muted">
        What a reader paid moves with the press they picked. Your share does not:{" "}
        {show(PLACES[0], demo.keep ?? PLACES[0].keep)} a copy in Nigeria, whichever shop prints it.
        A share moves from held to due 48 hours after delivery, if nobody has reported a problem.
      </p>
    </StudioFrame>
  );
}
