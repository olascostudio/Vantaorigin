// The frame around every admin screen.
//
// There were eight sections as a row of pills, which wrapped onto three
// lines on a narrow window and gave no hint that Newsletter, Letters,
// Announcements and Blocked are all one subject. Eight flat things of
// equal weight is the definition of cluttered: nothing is grouped, so
// everything has to be read.
//
// So: a sidebar, grouped under headings, with the group names doing the
// work the pills could not. Four groups of two or three reads as four
// things, not eight.
//
// Light, because this is a tool somebody reads numbers and addresses in
// for long stretches, often beside other light tools, and the dark panel
// it inherited from the public site was never chosen for that job.
import { useState } from "react";
import { Link } from "react-router-dom";
import logoMark from "../assets/landing/hero/logo-mark.svg";

// Measured on white, the same palette the emails use.
//   ink    #1b2233  15.9 : 1
//   body   #39435a   9.9 : 1
//   muted  #677181   4.7 : 1
// The accent only ever carries white bold text or sits behind it, never
// small grey copy.
export const PAGE = "bg-[#f6f7f9]";
export const CARD = "rounded-xl border border-[#e6e8ec] bg-white";
export const INK = "text-[#1b2233]";
export const BODY = "text-[#39435a]";
export const MUTED = "text-[#677181]";

export const GROUPS = [
  { name: "At a glance", items: ["Overview"] },
  { name: "Watching", items: ["Reports", "Creators", "Characters"] },
  { name: "Writing", items: ["Blog", "Letters", "Announcements"] },
  { name: "The list", items: ["Newsletter", "Blocked"] },
  // Distribution. The costs everything else is computed from, and the four
  // walkthroughs: clickable prototypes of each party's journey, which are
  // links rather than tabs because they are public pages meant to be sent
  // to somebody who has no account here.
  { name: "Selling books", items: ["Costs and rates", "Printer applications"] },
  {
    name: "Walkthroughs",
    items: [
      { name: "All four", to: "/flows" },
      { name: "Creator flow", to: "/flows/creator" },
      { name: "Reader flow", to: "/flows/buyer" },
      { name: "Printer flow", to: "/flows/printer" },
      { name: "Admin flow", to: "/flows/admin" },
      { name: "The Monday report", to: "/flows/weekly-report" },
    ],
  },
];

// Only the tab names. A linked item is a page of its own, never a tab.
const ALL = GROUPS.flatMap((group) => group.items.filter((item) => typeof item === "string"));
export const TABS = ALL;

function Item({ name, active, count, onPick }) {
  return (
    <button
      type="button"
      onClick={() => onPick(name)}
      aria-current={active ? "page" : undefined}
      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left font-ui text-sm transition-colors ${
        active
          ? "bg-[#1b2233] font-bold text-white"
          : "font-medium text-[#39435a] hover:bg-[#eef0f4]"
      }`}
    >
      {name}
      {count > 0 && (
        <span
          className={`ml-2 rounded-full px-2 py-0.5 font-ui text-xs font-bold ${
            active ? "bg-white/20 text-white" : "bg-[#fc187b] text-white"
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
}

// The way back out of the admin.
//
// Both of these used to sit in the sidebar alone, and the sidebar is
// hidden below lg. So on a phone the admin had no link to anywhere outside
// the admin: the logo was gone, "Back to your hub" was gone, and the drawer
// held nothing but the section list. The only way out was the browser's own
// back button. They now appear wherever the navigation does.
//
// Spelled out rather than left to the logo. A mark at the top of a sidebar
// is a brand, and people do not read it as a door.
function WayOut() {
  return (
    <div className="mt-8 flex flex-col gap-1 border-t border-[#e6e8ec] pt-5">
      <Link
        to="/creators-hub"
        className={`rounded-xl px-3 py-2 font-ui text-sm font-medium ${BODY} hover:bg-[#eef0f4] hover:text-[#1b2233]`}
      >
        Back to your hub
      </Link>
      <Link
        to="/"
        className={`rounded-xl px-3 py-2 font-ui text-sm font-medium ${BODY} hover:bg-[#eef0f4] hover:text-[#1b2233]`}
      >
        VantaOrigin home
      </Link>
    </div>
  );
}

function Nav({ tab, onPick, counts }) {
  return (
    <nav aria-label="Admin sections" className="flex flex-col gap-6">
      {GROUPS.map((group) => (
        <div key={group.name}>
          <p className="px-3 pb-2 font-ui text-[11px] font-bold uppercase tracking-wider text-[#6a717d]">
            {group.name}
          </p>
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) =>
              typeof item === "string" ? (
                <Item
                  key={item}
                  name={item}
                  active={tab === item}
                  count={counts?.[item] ?? 0}
                  onPick={onPick}
                />
              ) : (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left font-ui text-sm font-medium text-[#39435a] transition-colors hover:bg-[#eef0f4]"
                >
                  {item.name}
                  <span aria-hidden="true" className="ml-2 text-[#6a717d]">
                    &rarr;
                  </span>
                </Link>
              )
            )}
          </div>
        </div>
      ))}
    </nav>
  );
}

export default function AdminShell({ tab, onPick, counts, title, intro, children }) {
  // On a phone the sidebar is a drawer. Sitting it above the content
  // instead would put three groups of links between somebody and the thing
  // they came to read, every time.
  const [open, setOpen] = useState(false);

  const pick = (name) => {
    onPick(name);
    setOpen(false);
  };

  return (
    <div className={`min-h-screen ${PAGE}`}>
      <div className="mx-auto flex max-w-[1400px]">
        {/* Sidebar, on anything wide enough to spare the room. */}
        {/* As tall as what is in it, and no taller.

            It used to be exactly one screen and stuck to the top, which
            broke twice over once the sections outgrew a screen: first the
            extra items rendered outside the white panel and onto the
            page's black, and then, pinned inside their own scrollbox,
            they could only be reached by scrolling the sidebar on its own
            while the page stayed put. Nobody finds that scrollbar.

            Flex stretches this column to the taller of the two, so the
            white always reaches the bottom of whatever is in it, and the
            page scrolls the way a page does. */}
        <aside className="hidden w-[244px] shrink-0 border-r border-[#e6e8ec] bg-white px-4 py-6 lg:block">
          <Link to="/" className="mb-8 flex items-center gap-2 px-3">
            <img src={logoMark} alt="" className="h-7 w-auto" aria-hidden="true" />
            <span className={`font-ui text-base font-bold ${INK}`}>VantaOrigin</span>
          </Link>
          <Nav tab={tab} onPick={pick} counts={counts} />
          <WayOut />
        </aside>

        <div className="min-w-0 flex-1">
          {/* The bar across the top: where you are, and on a phone the way
              to somewhere else. */}
          <header className="sticky top-0 z-20 border-b border-[#e6e8ec] bg-[#f6f7f9]/95 px-5 py-4 backdrop-blur sm:px-8">
            <div className="flex items-center gap-3">
              {/* One tap out, without having to guess that the way home is
                  inside a drawer labelled Sections. */}
              <Link
                to="/creators-hub"
                aria-label="Back to your hub"
                className="flex shrink-0 items-center rounded-md border border-[#e6e8ec] bg-white px-2.5 py-2 lg:hidden"
              >
                <img src={logoMark} alt="" className="h-5 w-auto" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Open the admin sections"
                className="rounded-md border border-[#e6e8ec] bg-white px-3 py-2 font-ui text-sm font-bold text-[#1b2233] lg:hidden"
              >
                Sections
              </button>
              <div className="min-w-0">
                <h1 className={`truncate font-ui text-xl font-bold sm:text-2xl ${INK}`}>
                  {title}
                </h1>
                {intro && <p className={`mt-0.5 font-ui text-sm ${MUTED}`}>{intro}</p>}
              </div>
            </div>
          </header>

          <main className="px-5 pt-6 sm:px-8">{children}</main>

          {/* Creator Studio, under everything.

              Distribution works but is not open: nothing a creator can
              reach points at it, and this is the only way in. Below the
              page rather than in the sidebar, because it is not one of the
              admin's sections, it is the door to the next thing. */}
          <div className="px-5 pb-20 pt-10 sm:px-8">
            <Link
              to="/studio"
              className="flex items-center gap-4 rounded-2xl border border-[#d9c7ef] bg-[#f4effc] px-5 py-5 transition-colors hover:border-[#a855f7] hover:bg-[#eee6fa]"
            >
              <img src={logoMark} alt="" className="h-9 w-auto shrink-0" aria-hidden="true" />
              <span className="min-w-0">
                <span className={`block font-ui text-base font-bold ${INK}`}>
                  Creator Studio
                </span>
                <span className={`mt-0.5 block font-ui text-sm ${MUTED}`}>
                  Selling printed books. Working, not open yet: the pricing engine, a creator's
                  books, the checkout and the printer's portal.
                </span>
              </span>
              <svg
                viewBox="0 0 24 24"
                className="ml-auto hidden size-5 shrink-0 text-[#6a28a8] sm:block"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>

            {/* And the prototypes beside it. A different thing to the
                door above: that one opens the half-built product, this
                one opens the drawings of all of it, and the drawings are
                what you send to somebody who has no account. */}
            <Link
              to="/flows"
              className="mt-4 flex items-center gap-4 rounded-2xl border border-[#e6e8ec] bg-white px-5 py-5 transition-colors hover:border-[#908a7e]"
            >
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#1b2233] font-ui text-sm font-bold text-white"
              >
                22
              </span>
              <span className="min-w-0">
                <span className={`block font-ui text-base font-bold ${INK}`}>
                  The walkthroughs
                </span>
                <span className={`mt-0.5 block font-ui text-sm ${MUTED}`}>
                  Clickable prototypes of all four journeys, plus the Monday report. Public, no
                  sign in, made to be sent as a link.
                </span>
              </span>
              <svg
                viewBox="0 0 24 24"
                className="ml-auto hidden size-5 shrink-0 text-[#39435a] sm:block"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
          </div>
        </div>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/40 lg:hidden"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <div
            className="h-full w-[260px] overflow-y-auto bg-white px-4 py-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between px-3">
              <span className={`font-ui text-base font-bold ${INK}`}>Sections</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="rounded-md px-2 py-1 font-ui text-lg text-[#677181]"
              >
                &times;
              </button>
            </div>
            <Nav tab={tab} onPick={pick} counts={counts} />
            <WayOut />
          </div>
        </div>
      )}
    </div>
  );
}
