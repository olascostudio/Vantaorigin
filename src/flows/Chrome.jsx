// The frames the prototype screens sit in, drawn once.
//
// Three parties, three chromes: a creator works in a rail, a printer works
// in a bar, and the admin uses the real admin's own shell. Repeating any of
// them per screen is how two screens drift apart.
import logoMark from "../assets/landing/hero/logo-mark.svg";

export const CARD = "rounded-xl border border-studio-line bg-studio-card";
export const TH =
  "border-b border-studio-line px-4 py-[11px] text-left font-ui text-xs font-semibold text-studio-muted";
export const TD = "border-b border-studio-line px-4 py-[14px] font-ui text-sm text-studio-body";
export const NUM = "text-right tabular-nums";
export const BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] bg-studio-brand px-[18px] font-ui text-sm font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40";
export const BTN_QUIET =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] border border-studio-edge bg-studio-card px-4 font-ui text-sm font-medium text-studio-body";
export const FIELD =
  "w-full box-border min-h-[44px] rounded-[10px] border border-studio-edge bg-studio-card px-3.5 font-ui text-sm text-studio-ink";
export const LABEL = "mb-1.5 block font-ui text-[13px] font-semibold text-studio-ink";
export const H1 = "font-studio text-[30px] font-bold tracking-[-0.02em] text-studio-ink";
export const LEAD = "mt-1.5 font-ui text-sm text-studio-muted";

const NAV = [
  { group: "Overview", items: ["Dashboard"] },
  { group: "Books", items: ["Your books", "Add a book"] },
  { group: "Selling", items: ["Regional pricing", "Embed code"] },
  { group: "Earnings", items: ["Orders", "Payments"] },
];

// Which walkthrough screen each rail item is a picture of. An item with
// no screen behind it is dimmed rather than left looking pressable,
// because a nav item that does nothing reads as broken.
export const RAIL_SCREEN = {
  Dashboard: "Your dashboard",
  "Your books": "Your books",
  "Add a book": "Adding a book",
  "Regional pricing": "Pricing it per country",
  "Embed code": "Putting it on your own site",
  Orders: "Your orders",
  Payments: "Request a payment",
};

// A creator's rail, and it navigates: every item here is a screen in this
// same walkthrough, so clicking one should take you to it.
export function Rail({ here, goTo }) {
  return (
    <aside className="box-border hidden w-[272px] shrink-0 border-r border-studio-line bg-studio-card px-3.5 pb-7 pt-[22px] lg:block">
      <span className="flex items-center gap-2.5 px-2.5 pb-1">
        <img src={logoMark} alt="" className="h-[30px] w-auto" aria-hidden="true" />
        <span className="font-studio text-[17px] font-bold leading-tight tracking-[-0.01em] text-studio-ink">
          VantaOrigin
          <span className="block font-ui text-[11px] font-semibold uppercase tracking-[0.07em] text-studio-brand">
            Creator Studio
          </span>
        </span>
      </span>

      {NAV.map((block) => (
        <div key={block.group}>
          <p className="mb-1.5 mt-[22px] px-3 font-ui text-[11px] font-semibold uppercase tracking-[0.07em] text-studio-muted">
            {block.group}
          </p>
          <div className="flex flex-col gap-0.5">
            {block.items.map((name) => {
              const to = RAIL_SCREEN[name];
              const style = `flex min-h-[44px] w-full items-center rounded-[10px] px-3 text-left font-ui text-sm font-medium ${
                name === here ? "bg-studio-brand-soft text-studio-brand" : "text-studio-body"
              }`;
              return to && goTo ? (
                <button
                  key={name}
                  type="button"
                  aria-current={name === here ? "page" : undefined}
                  onClick={() => goTo(to)}
                  className={`${style} transition-colors hover:bg-studio-paper hover:text-studio-ink`}
                >
                  {name}
                </button>
              ) : (
                <span key={name} className={style}>
                  {name}
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </aside>
  );
}

export function StudioFrame({ here, title, lead, action, goTo, children }) {
  return (
    <div className="flex min-h-[720px] flex-wrap items-stretch bg-studio-paper font-ui text-studio-body">
      <Rail here={here} goTo={goTo} />
      <main className="box-border min-w-0 flex-[999_1_560px] px-5 pb-12 pt-[34px] sm:px-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className={H1}>{title}</h1>
            {lead && <p className={LEAD}>{lead}</p>}
          </div>
          {action}
        </header>
        {children}
      </main>
    </div>
  );
}

// A printer's bar. No rail: a print shop has three screens, not twelve, and
// a sidebar for three screens is furniture.
export function PrinterFrame({ who = "Printfactory, Anthony", wide, children }) {
  return (
    <div className="min-h-[720px] bg-studio-paper font-ui text-studio-body">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-studio-line bg-studio-card px-5 py-3.5 sm:px-7">
        <span className="inline-flex items-center gap-2.5">
          <img src={logoMark} alt="" className="h-[30px] w-auto" aria-hidden="true" />
          <span className="font-studio text-[17px] font-bold tracking-[-0.01em] text-studio-ink">
            VantaOrigin <span className="text-studio-muted">for printers</span>
          </span>
        </span>
        {who && <span className="font-ui text-sm text-studio-muted">{who}</span>}
      </header>
      <main
        className={`mx-auto px-5 pb-14 pt-7 sm:px-7 ${wide ? "max-w-[1040px]" : "max-w-[760px]"}`}
      >
        {children}
      </main>
    </div>
  );
}

// The admin's own shell, as a picture. The real one is a React page with
// state; this is what it looks like with a given tab open.
const ADMIN_NAV = [
  { group: "At a glance", items: ["Overview"] },
  { group: "Watching", items: ["Reports", "Characters"] },
  {
    group: "Selling books",
    items: ["Where we sell", "Coverage", "Readers waiting", "Presses", "Creators selling"],
  },
  {
    group: "Orders",
    items: ["Fulfilment queue", "Shops waiting on you", "Refunds", "Payment requests", "Payouts"],
  },
  { group: "Complaints", items: ["Rights complaints", "Reviews"] },
];

// Four of the admin's sections are screens in this walkthrough. The rest
// are the real admin's and have no drawing behind them, so they are dimmed
// rather than left looking pressable: a nav item that does nothing reads
// as broken, and the fix for that is to look unavailable, not to be wired
// to nowhere.
export const ADMIN_SCREEN = {
  Overview: "Distribution",
  "Where we sell": "Where we sell",
  Coverage: "Can we actually print?",
  "Readers waiting": "Readers waiting",
  Presses: "Presses",
  Refunds: "Money back",
  "Rights complaints": "A rights complaint",
  Reviews: "A review that needs you",
  "Creators selling": "Creators selling",
  "Fulfilment queue": "Orders that went wrong",
  "Shops waiting on you": "Shops waiting on you",
  "Payment requests": "Payment requests",
  Payouts: "Payouts",
};

export function AdminFrame({ here, title, lead, action, goTo, children }) {
  return (
    <div className="flex min-h-[720px] flex-wrap items-stretch bg-office-paper font-ui text-office-body">
      <aside className="box-border hidden w-[248px] shrink-0 border-r border-office-line bg-white px-3 pb-7 pt-5 lg:block">
        <span className="flex items-center gap-2.5 px-2 pb-3">
          <img src={logoMark} alt="" className="h-7 w-auto" aria-hidden="true" />
          <span className="font-ui text-base font-bold text-office-ink">Admin</span>
        </span>
        {ADMIN_NAV.map((block) => (
          <div key={block.group}>
            <p className="px-3 pb-2 pt-4 font-ui text-[11px] font-bold uppercase tracking-wider text-office-label">
              {block.group}
            </p>
            <div className="flex flex-col gap-0.5">
              {block.items.map((name) => {
                const to = ADMIN_SCREEN[name];
                const base = "flex min-h-[42px] w-full items-center rounded-xl px-3 text-left font-ui text-sm";
                if (!to || !goTo) {
                  return (
                    <span
                      key={name}
                      title="Not part of this walkthrough"
                      className={`${base} font-medium italic text-office-muted`}
                    >
                      {name}
                    </span>
                  );
                }
                return (
                  <button
                    key={name}
                    type="button"
                    aria-current={name === here ? "page" : undefined}
                    onClick={() => goTo(to)}
                    className={`${base} transition-colors ${
                      name === here
                        ? "bg-office-ink font-bold text-white"
                        : "font-medium text-office-body hover:bg-office-paper"
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </aside>

      <main className="box-border min-w-0 flex-[999_1_560px] px-5 pb-12 pt-8 sm:px-9">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-ui text-[28px] font-bold text-office-ink">{title}</h1>
            {lead && <p className="mt-1.5 font-ui text-sm text-office-muted">{lead}</p>}
          </div>
          {action}
        </header>
        {children}
      </main>
    </div>
  );
}

// An admin card, in the admin's own lighter palette rather than the
// studio's warm paper.
export const A_CARD = "rounded-xl border border-office-line bg-white";
export const A_TH =
  "border-b border-office-line px-4 py-2.5 text-left font-ui text-xs font-semibold text-office-muted";
export const A_TD = "border-b border-office-line px-4 py-3.5 font-ui text-sm text-office-body";
export const A_BTN =
  "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-studio-brand px-4 font-ui text-sm font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40";
export const A_BTN_QUIET =
  "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-studio-edge bg-white px-4 font-ui text-sm font-medium text-office-body transition-opacity disabled:cursor-not-allowed disabled:opacity-40";
