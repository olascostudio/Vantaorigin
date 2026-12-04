// The frame around a clickable prototype.
//
// Four journeys through Creator Studio, one screen at a time, with nothing
// behind them: no account, no data, no server. The point is to hand
// somebody a link and let them walk the thing before any of it is real,
// which means the chrome has to say plainly that it is a prototype. A demo
// that lets a printer believe they have signed up is worse than no demo.
//
// Public on purpose. These are for sending to people who do not have an
// account and are not going to make one to look at a mock-up.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { usePrivatePage } from "../data/pageMeta";
import logoMark from "../assets/landing/hero/logo-mark.svg";

export default function FlowPlayer({ flow }) {
  const { step } = useParams();
  const navigate = useNavigate();
  // Number("banana") is NaN, and NaN survives both Math.min and Math.max,
  // so a mistyped step used to index past the end of the array and the
  // whole page rendered blank with no error anybody could see.
  const asked = Number(step ?? 1) - 1;
  const index = Number.isFinite(asked)
    ? Math.max(0, Math.min(flow.screens.length - 1, asked))
    : 0;
  const screen = flow.screens[index];
  const [menu, setMenu] = useState(false);

  // What the person clicking has decided so far. Held here rather than in
  // each screen, because the point of a walkthrough is that a choice made
  // on one screen is still true on the next: pick the cheaper press and
  // the total three screens later has to agree.
  const [demo, setDemo] = useState(flow.start ?? {});
  const set = (patch) => setDemo((current) => ({ ...current, ...patch }));

  // A prototype is not a page we want indexed as if it were the product.
  usePrivatePage();

  const go = (to) => {
    const next = Number.isFinite(to) ? Math.max(0, Math.min(flow.screens.length - 1, to)) : 0;
    navigate(`/flows/${flow.slug}/${next + 1}`);
    setMenu(false);
  };

  useEffect(() => {
    // Left and right move between screens, but not while somebody is
    // typing in one. The handler is on the window, so without this a
    // reader writing a note to a press loses it on the first arrow key,
    // and a keyboard user moving between radio options leaves the screen.
    const typing = (target) =>
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
        Boolean(target.closest('[role="radiogroup"]')));

    const onKey = (event) => {
      if (event.defaultPrevented || typing(event.target)) return;
      if (event.key === "ArrowRight") go(index + 1);
      if (event.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const Screen = screen.render;

  return (
    <div className="flex min-h-screen flex-col bg-night-base">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-night-bar">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <Link to="/flows" className="flex shrink-0 items-center gap-2">
            <img src={logoMark} alt="" className="h-6 w-auto" aria-hidden="true" />
            <span className="font-ui text-sm font-bold text-white">
              {flow.name}
              <span className="ml-2 rounded-full bg-night-chip px-2 py-0.5 font-ui text-[11px] font-semibold text-night-chip-ink">
                prototype
              </span>
            </span>
          </Link>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              className="min-h-[40px] rounded-lg border border-white/20 px-3 font-ui text-sm font-medium text-white disabled:opacity-30"
            >
              Back
            </button>

            <button
              type="button"
              onClick={() => setMenu((open) => !open)}
              aria-expanded={menu}
              className="min-h-[40px] rounded-lg border border-white/20 px-3 font-ui text-sm font-medium text-white"
            >
              {index + 1} of {flow.screens.length}
            </button>

            <button
              type="button"
              onClick={() => go(index + 1)}
              disabled={index === flow.screens.length - 1}
              className="min-h-[40px] rounded-lg bg-night-violet px-4 font-ui text-sm font-bold text-white disabled:opacity-30"
            >
              Next
            </button>
          </div>
        </div>

        {menu && (
          <nav
            aria-label="Every screen"
            className="mx-auto max-w-[1400px] border-t border-white/10 px-4 pb-3 pt-2 sm:px-6"
          >
            <ol className="flex flex-col gap-0.5">
              {flow.screens.map((row, at) => (
                <li key={row.title}>
                  <button
                    type="button"
                    onClick={() => go(at)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left font-ui text-sm ${
                      at === index ? "bg-white/10 text-white" : "text-neutral-400 hover:bg-white/5"
                    }`}
                  >
                    <span className="w-5 shrink-0 tabular-nums text-neutral-500">{at + 1}</span>
                    {row.title}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Screen
          next={() => go(index + 1)}
          back={() => go(index - 1)}
          goTo={(title) => {
            const at = flow.screens.findIndex((row) => row.title === title);
            if (at >= 0) go(at);
          }}
          demo={demo}
          set={set}
        />
      </main>

      <footer className="border-t border-white/10 bg-night-bar px-4 py-4 sm:px-6">
        <p className="mx-auto max-w-[1400px] font-ui text-xs text-neutral-500">
          A prototype of Creator Studio. Nothing here is connected: no account is made, no money
          moves, and nothing you type is kept.{" "}
          <Link to="/flows" className="text-neutral-300 underline">
            The other journeys
          </Link>
        </p>
      </footer>
    </div>
  );
}
