// A creator's journey, as drawn.
//
// The same six screens that are built for real, with the mockup's own
// numbers in them. Worth having both: the real ones need an account, a
// book and a printer's quote before they show anything, and this is for
// handing to somebody who has none of those.
import {
  StudioFrame,
  CARD,
  TH,
  TD,
  NUM,
  BTN,
  BTN_QUIET,
  FIELD,
  LABEL,
} from "../Chrome.jsx";
import { Box, Clock, Tick, Truck } from "../Glyphs.jsx";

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
export function Dashboard() {
  const orders = [
    ["VO-1043", "Urokojin, Vol. 1", "In production", "warn", "₦4,100"],
    ["VO-1042", "Atlas Veyron", "Shipped", "info", "₦4,100"],
    ["VO-1041", "Urokojin, Vol. 1", "Completed", "good", "₦4,100"],
  ];

  return (
    <StudioFrame
      here="Dashboard"
      title="Dashboard"
      lead="Your books, your orders, and what you are owed."
      action={
        <span className={BTN}>
          <Plus />
          Add a book
        </span>
      }
    >
      <section aria-label="Summary" className="mt-[26px] grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Figure label="Books published" value="3" />
        <Figure label="Orders this month" value="18" />
        <Figure label="Awaiting fulfilment" value="4" />
        <Figure label="Owed to you" value="₦74,200" note="Held until each order completes" />
      </section>

      <div className="mt-[22px] flex flex-wrap items-start gap-5">
        <section className={`${CARD} min-w-0 flex-[999_1_420px]`} aria-label="Recent orders">
          <div className="flex items-center justify-between gap-3 border-b border-studio-line px-5 py-4">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Recent orders</h2>
            <span className="font-ui text-[13px] font-medium text-studio-brand">All orders</span>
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
            Two things left before readers can buy.
          </p>

          <div className="flex items-start gap-2.5 border-t border-studio-line py-3">
            <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-studio-good">
              <Tick tone="#ffffff" size={12} weight={3} />
            </span>
            <p className="font-ui text-sm text-studio-muted line-through">
              Upload your print files
            </p>
          </div>
          {[
            ["Set a price for each country", "Open pricing"],
            ["Put the button on your site", "Get the code"],
          ].map(([task, cta]) => (
            <div key={task} className="flex items-start gap-2.5 border-t border-studio-line py-3">
              <span className="mt-px size-5 shrink-0 rounded-full border-[1.5px] border-studio-edge" />
              <div className="min-w-0">
                <p className="font-ui text-sm font-medium text-studio-ink">{task}</p>
                <span className="mt-1 inline-block font-ui text-[13px] font-medium text-studio-brand">
                  {cta}
                </span>
              </div>
            </div>
          ))}
        </section>
      </div>
    </StudioFrame>
  );
}

// 2.
export function Books() {
  const books = [
    {
      title: "Urokojin, Vol. 1",
      spec: "6.625 × 10.25in full colour comic · 32 pages",
      state: "On sale in 2 countries",
      tone: "good",
      retail: "₦9,500",
      actions: ["Pricing", "Embed"],
    },
    {
      title: "Atlas Veyron",
      spec: "6 × 9in B&W paperback · 180 pages",
      state: "Needs a price before it can sell",
      tone: "warn",
      retail: "Not set",
      actions: ["Set a price"],
      primary: true,
    },
    {
      title: "The Vantaverse: First Chaos",
      spec: "5.5 × 8.5in B&W paperback · 240 pages",
      state: "Draft, files not uploaded",
      tone: "muted",
      retail: "Not set",
      actions: ["Finish it"],
    },
  ];

  return (
    <StudioFrame
      here="Your books"
      title="Your books"
      lead="Everything you have listed, and where each one stands."
      action={
        <span className={BTN}>
          <Plus />
          Add a book
        </span>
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
                <p className="font-ui text-xs text-studio-muted">Retail</p>
                <p
                  className={`mt-1 font-ui text-lg font-semibold ${
                    book.retail === "Not set"
                      ? "text-studio-muted"
                      : "tabular-nums text-studio-ink"
                  }`}
                >
                  {book.retail}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                {book.actions.map((action, at) => (
                  <span key={action} className={book.primary && at === 0 ? BTN : BTN_QUIET}>
                    {action}
                  </span>
                ))}
              </div>
            </article>
          );
        })}
      </section>
    </StudioFrame>
  );
}

// 3.
export function AddBook() {
  const next = [
    "You set a price per country, at or above the floor we compute.",
    "You paste one line of code on your own site.",
    "A reader buys without leaving your page.",
    "A printer near them prints and delivers it.",
    "Your share is released 48 hours after delivery.",
  ];

  return (
    <StudioFrame here="Add a book" title="Add a book" lead="Four things, then it can be priced.">
      <div className="mt-[26px] flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_460px] flex-col gap-[18px]">
          <section className={`${CARD} p-[22px]`} aria-label="Details">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Details</h2>
            <p className="mb-[18px] mt-1 font-ui text-[13px] text-studio-muted">
              What a reader sees before they buy.
            </p>

            <div className="mb-4">
              <label className={LABEL} htmlFor="c-title">
                Title
              </label>
              <input id="c-title" className={FIELD} defaultValue="Urokojin, Vol. 1" />
            </div>
            <div className="mb-4">
              <label className={LABEL} htmlFor="c-desc">
                Description
              </label>
              <textarea
                id="c-desc"
                rows={3}
                className={`${FIELD} resize-y py-3`}
                defaultValue="What was left behind when the First Chaos struck the first laws of reality."
              />
            </div>
            <div className="flex flex-wrap gap-4">
              <div className="min-w-0 flex-[999_1_240px]">
                <span className={LABEL}>Format</span>
                <div className={`${FIELD} flex items-center`}>
                  6.625 × 10.25in full colour comic
                </div>
                <p className="mt-1.5 font-ui text-xs text-studio-muted">
                  Printers quote per format. This cannot change after an order exists.
                </p>
              </div>
              <div className="min-w-0 flex-[1_1_140px]">
                <label className={LABEL} htmlFor="c-pages">
                  Page count
                </label>
                <input id="c-pages" className={FIELD} defaultValue="32" />
              </div>
            </div>
          </section>

          <section className={`${CARD} p-[22px]`} aria-label="Print files">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Print files</h2>
            <p className="mb-[18px] mt-1 font-ui text-[13px] text-studio-muted">
              Held privately. Only the printer handling your order sees them, through a link that
              expires.
            </p>
            <div className="mb-3 flex items-center gap-3.5 rounded-[10px] border border-studio-line bg-studio-paper p-3.5">
              <Tick size={20} />
              <div className="min-w-0 flex-[999_1_auto]">
                <p className="font-ui text-sm font-medium text-studio-ink">
                  urokojin-interior.pdf
                </p>
                <p className="mt-0.5 font-ui text-xs text-studio-muted">32 pages · 48.2 MB</p>
              </div>
              <span className={BTN_QUIET}>Replace</span>
            </div>
            <label className={LABEL} htmlFor="c-cover">
              Cover PDF
            </label>
            <div className={`${FIELD} flex items-center text-studio-muted`}>
              Choose a file&hellip;
            </div>
            <p className="mt-1.5 font-ui text-xs text-studio-muted">
              Full wrap, with bleed. We check the trim size against the format above.
            </p>
          </section>

          <section className={`${CARD} p-[22px]`} aria-label="Rights">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Rights</h2>
            <p className="mb-4 mt-1 font-ui text-[13px] text-studio-muted">
              We record this with a timestamp when you save.
            </p>
            <div className="flex items-start gap-3">
              <span className="mt-px size-5 shrink-0 rounded border border-studio-edge bg-studio-card" />
              <span className="font-ui text-sm leading-relaxed">
                I own the print rights for the territories I enable, and I can show that if asked.
              </span>
            </div>
          </section>

          <div className="flex flex-wrap gap-3">
            <span className={BTN}>Save and set a price</span>
            <span className={BTN_QUIET}>Save as draft</span>
          </div>
        </div>

        <aside className={`${CARD} min-w-0 flex-[1_1_280px] p-5`} aria-label="What happens next">
          <h2 className="font-ui text-[15px] font-semibold text-studio-ink">What happens next</h2>
          <ol className="mt-3.5 list-decimal pl-[18px] font-ui text-[13px] leading-[1.7]">
            {next.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </aside>
      </div>
    </StudioFrame>
  );
}

// 4. The screen the whole feature turns on: six numbers on one line.
export function Pricing() {
  return (
    <StudioFrame
      here="Regional pricing"
      title="Regional pricing"
      lead="Urokojin, Vol. 1 · 6.625 × 10.25in full colour comic, 32 pages"
    >
      <div
        role="note"
        className="mt-[22px] flex items-start gap-3 rounded-[10px] border border-studio-note-line border-l-4 border-l-studio-warn bg-studio-note-soft px-4 py-3.5"
      >
        <Clock size={18} />
        <p className="font-ui text-[13px] leading-relaxed text-studio-note-ink">
          <strong className="text-studio-warn">Every cost below is a placeholder.</strong> No real
          printer quotes exist yet, so the floor cannot be trusted and nothing here should be
          published.
        </p>
      </div>

      <section aria-label="Prices by country" className={`${CARD} mt-5 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr>
                {["Country", "Printing", "Delivery", "Fees", "Floor", "Your price", "You keep"].map(
                  (head, at) => (
                    <th key={head} scope="col" className={`${TH} ${at ? NUM : ""}`}>
                      {head}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className={TD}>
                  <span className="font-medium text-studio-ink">Nigeria</span>
                  <span className="block font-ui text-xs text-studio-muted">
                    NGN · Paystack · 2 to 4 days
                  </span>
                </td>
                <td className={`${TD} ${NUM}`}>₦3,200</td>
                <td className={`${TD} ${NUM}`}>₦1,500</td>
                <td className={`${TD} ${NUM}`}>₦1,250</td>
                <td className={`${TD} ${NUM} font-semibold text-studio-ink`}>₦5,950</td>
                <td className={`${TD} ${NUM}`}>
                  <span className={`${FIELD} inline-flex w-[118px] items-center justify-end`}>
                    9,500
                  </span>
                </td>
                <td className={`${TD} ${NUM} font-semibold text-studio-good`}>₦3,550</td>
              </tr>
              <tr>
                <td className={TD}>
                  <span className="font-medium text-studio-ink">United Kingdom</span>
                  <span className="block font-ui text-xs text-studio-muted">
                    GBP · Stripe · 3 to 5 days
                  </span>
                </td>
                <td className={`${TD} ${NUM}`}>£4.10</td>
                <td className={`${TD} ${NUM}`}>£2.90</td>
                <td className={`${TD} ${NUM}`}>£1.05</td>
                <td className={`${TD} ${NUM} font-semibold text-studio-ink`}>£8.05</td>
                <td className={`${TD} ${NUM}`}>
                  <span
                    className={`${FIELD} inline-flex w-[118px] items-center justify-end border-studio-bad outline outline-2 outline-studio-bad outline-offset-[-1px]`}
                  >
                    7.50
                  </span>
                </td>
                <td className={`${TD} ${NUM} text-studio-muted`}>&mdash;</td>
              </tr>
              <tr>
                <td colSpan={7} className="border-b border-studio-line px-4 pb-3.5">
                  <p
                    role="alert"
                    className="flex items-center gap-2 font-ui text-[13px] font-medium text-studio-bad"
                  >
                    <Clock size={15} tone="currentColor" />
                    £7.50 is below the £8.05 floor. At this price every sale loses money, so it
                    cannot be saved.
                  </p>
                </td>
              </tr>
              <tr>
                <td className={`${TD} border-b-0`}>
                  <span className="font-medium text-studio-muted">Ghana</span>
                  <span className="block font-ui text-xs text-studio-muted">No printer yet</span>
                </td>
                <td className={`${TD} border-b-0 text-studio-muted`} colSpan={5}>
                  Readers here join a waiting list instead of ordering.
                </td>
                <td className={`${TD} ${NUM} border-b-0`}>
                  <span className={BTN_QUIET}>Notify me</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-center gap-3.5">
        <span className={BTN}>Save prices</span>
        <p className="font-ui text-[13px] text-studio-muted">
          The floor is printing, delivery, card fees and the platform fee.
        </p>
      </div>
    </StudioFrame>
  );
}

// 5.
export function Embed() {
  const snippet = `<script src="https://checkout.vantaorigin.com/embed.js" async></script>

<button data-vanta-book="bk_8f2a41">Buy this book</button>`;

  return (
    <StudioFrame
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
            <div className="flex flex-wrap gap-2.5 border-t border-studio-line pt-4">
              <input className={`${FIELD} min-w-0 flex-[999_1_220px]`} placeholder="yoursite.com" />
              <span className={BTN_QUIET}>Add site</span>
            </div>
            <p className="mt-2.5 font-ui text-xs text-studio-muted">
              A subdomain is a separate site, which is why shop.vantaorigin.com is queued even
              though vantaorigin.com is approved.
            </p>
          </section>

          <section className={`${CARD} p-[22px]`} aria-label="The code">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-ui text-base font-semibold text-studio-ink">
                Paste this where the button should sit
              </h2>
              <span className={BTN}>Copy code</span>
            </div>
            <pre className="m-0 overflow-x-auto rounded-[10px] bg-studio-ink p-4 font-code text-[13px] leading-[1.7] text-studio-code-ink">
              <code>{snippet}</code>
            </pre>
            <p className="mt-3.5 font-ui text-[13px] text-studio-muted">
              The code carries the book&rsquo;s id and nothing else. It never carries a price:
              that is worked out on our side when the order is made.
            </p>
          </section>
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
              <p className="mt-3 font-ui text-sm font-semibold text-studio-ink">
                Urokojin, Vol. 1
              </p>
              <p className="mt-0.5 font-ui text-xs text-studio-muted">by Ola Oriola</p>
              <div className="mt-3.5 border-t border-studio-line pt-3.5">
                {[
                  ["Book", "₦9,500"],
                  ["Delivery, Lagos", "₦1,500"],
                ].map(([k, v]) => (
                  <div key={k} className="mb-1.5 flex justify-between font-ui text-[13px]">
                    <span>{k}</span>
                    <span className="tabular-nums">{v}</span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-studio-line pt-2 font-ui text-sm font-semibold text-studio-ink">
                  <span>Total</span>
                  <span className="tabular-nums">₦11,000</span>
                </div>
              </div>
              <p className="mt-3 font-ui text-xs text-studio-muted">
                Arrives in 2 to 4 days. Printed in Nigeria, so there is nothing to pay at customs.
              </p>
              <div className="mt-3 flex min-h-[40px] items-center justify-center rounded-[10px] bg-studio-brand font-ui text-sm font-semibold text-white">
                Pay ₦11,000
              </div>
            </div>
          </div>
        </aside>
      </div>
    </StudioFrame>
  );
}

// 6.
export function Orders() {
  const rows = [
    ["VO-1043", "Urokojin, Vol. 1", "Lagos, NG", "In production", "warn", "₦11,000", "₦4,100"],
    ["VO-1042", "Atlas Veyron", "Abuja, NG", "Shipped", "info", "₦12,400", "₦4,100"],
    ["VO-1040", "Urokojin, Vol. 1", "Ibadan, NG", "Inspection, 31h left", "brand", "₦11,000", "₦4,100"],
    ["VO-1038", "Atlas Veyron", "Leeds, UK", "Damage reported", "bad", "£14.20", "On hold"],
    ["VO-1037", "Urokojin, Vol. 1", "Lagos, NG", "Completed", "good", "₦11,000", "₦4,100"],
  ];

  return (
    <StudioFrame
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
        {[
          ["All", 18, true],
          ["In production", 4],
          ["Shipped", 3],
          ["Inspection window", 2],
          ["Disputed", 1],
          ["Completed", 8],
        ].map(([name, count, on]) => (
          <span
            key={name}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 font-ui text-[13px] font-medium ${
              on
                ? "border-studio-brand bg-studio-brand-soft text-studio-brand"
                : "border-studio-edge bg-studio-card text-studio-body"
            }`}
          >
            {name} <span className="tabular-nums">{count}</span>
          </span>
        ))}
      </div>

      <section aria-label="Orders" className={`${CARD} mt-4 overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse">
            <thead>
              <tr>
                {["Order", "Book", "Where", "Status", "Total", "Your share"].map((head, at) => (
                  <th key={head} scope="col" className={`${TH} ${at > 3 ? NUM : ""}`}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([ref, book, where, state, tone, total, share]) => {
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
                    <td
                      className={`${TD} ${NUM} ${share === "On hold" ? "text-studio-muted" : ""}`}
                    >
                      {share}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <p className="mt-4 font-ui text-[13px] leading-relaxed text-studio-muted">
        A share moves from held to due 48 hours after delivery, if nobody has reported a problem.
        Payouts are made by hand while this is new, so tell us if one is late.
      </p>
    </StudioFrame>
  );
}
