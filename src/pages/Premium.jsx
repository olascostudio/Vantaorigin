import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../data/AuthContext.jsx";
import { usePageMeta } from "../data/pageMeta";
import { loadInterest, registerInterest } from "../data/creatorDashboard";
import {
  checkPremium,
  goTo,
  loadPremium,
  managePremium,
  premiumOpen,
  startCheckout,
} from "../data/premium";
import logoMark from "../assets/landing/hero/logo-mark.svg";
import logoWordmark from "../assets/landing/hero/logo-wordmark.svg";

// What Premium costs and what it gives.
//
// The paying happens on Polar's pages. Until payments are switched on at the
// server, the button takes a name down instead and the page says so. The
// limits are the ones in api/src/creator-emails.js, and the prices have to
// match the two products at Polar.

const PRICES = {
  month: { price: "$5", per: "a month", note: "Billed monthly." },
  year: { price: "$50", per: "a year", note: "Two months free." },
};

const day = (value) =>
  new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

// How long to wait for the money to show up, before saying it is slow.
const LOOKS = 6;
const BETWEEN_LOOKS = 2500;

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black";
const BUTTON = `flex min-h-[60px] w-full items-center justify-center px-6 py-3 text-center font-ui text-lg font-bold ${FOCUS}`;

function Plan({ name, price, per, note, lines, children, strong = false }) {
  return (
    <section
      aria-label={name}
      className={`flex flex-col rounded-[28px] border-2 border-black p-6 text-black sm:p-8 ${strong ? "bg-[#ffd60a]" : "bg-white"}`}
    >
      <h2 className="font-ui text-xl font-bold">{name}</h2>
      <p className="mt-4 font-ui">
        <span className="font-display text-[64px] leading-none">{price}</span>{" "}
        <span className="text-lg font-semibold">{per}</span>
      </p>
      <p className="mt-2 min-h-6 font-ui text-base">{note}</p>
      <ul className="mb-8 mt-6 divide-y-2 divide-black/15 border-y-2 border-black/15 font-ui text-lg">
        {lines.map(([figure, words]) => (
          <li key={words} className="py-3">
            <strong>{figure}</strong> {words}
          </li>
        ))}
      </ul>
      <div className="mt-auto">{children}</div>
    </section>
  );
}

export default function Premium() {
  usePageMeta({
    title: "Premium | VantaOrigin",
    description: "Email more of your readers, more often. Compare the Free and Premium plans.",
    canonicalPath: "/premium",
  });
  const { user, loading } = useAuth() || {};
  const [every, setEvery] = useState("month");
  // undefined while asking, null when the answer never came. Only a plan the
  // server named is ever shown as theirs.
  const [mine, setMine] = useState();
  const [open, setOpen] = useState(false);
  // Back from paying: "waiting", then "done" or "slow".
  const [params, setParams] = useSearchParams();
  const [arriving, setArriving] = useState(params.has("paid") ? "waiting" : "");
  const [listed, setListed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  // The footer link is at the bottom of a page, and this should open at the top.
  // Braces matter: Chrome's scrollTo returns a promise, and React would take
  // that for the cleanup and crash on the way out.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    setMine(undefined);
    setListed(false);
    if (loading) return undefined;
    let cancelled = false;
    if (!user) {
      premiumOpen()
        .then((answer) => !cancelled && setOpen(answer.open))
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }
    let confirmed = false;
    const show = (answer) => {
      // A slow first answer, from before the payment, must not undo it.
      if (cancelled || confirmed) return;
      setMine(answer);
      setOpen(answer.open);
      if (answer.paid) setEvery(answer.paid.every);
    };
    loadPremium()
      .then(show)
      .catch(() => !cancelled && setMine(null));
    loadInterest()
      .then(({ features }) => !cancelled && features.includes("premium") && setListed(true))
      .catch(() => {});

    if (params.has("paid")) {
      (async () => {
        for (let look = 0; look < LOOKS && !cancelled; look += 1) {
          const answer = await checkPremium().catch(() => null);
          if (cancelled) return;
          if (answer?.plan === "premium") {
            show(answer);
            confirmed = true;
            setArriving("done");
            // So a reload, or the address sent to somebody, does not say it again.
            setParams({}, { replace: true });
            return;
          }
          await new Promise((wake) => setTimeout(wake, BETWEEN_LOOKS));
        }
        if (!cancelled) setArriving("slow");
      })();
    }
    return () => {
      cancelled = true;
    };
    // Only who is here decides this. The address is read once, on arrival.
  }, [user?.id, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Coming back with the browser's Back button can show this page exactly as
  // it was left, with the button still busy.
  useEffect(() => {
    const back = (event) => event.persisted && setBusy(false);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  const leaveFor = (ask) => async () => {
    if (busy) return;
    setBusy(true);
    setProblem("");
    try {
      goTo((await ask()).url);
    } catch (error) {
      setProblem(error.message || "That did not work. Try again.");
      setBusy(false);
    }
  };

  const putMeDown = async () => {
    if (busy || listed) return;
    setBusy(true);
    setProblem("");
    try {
      await registerInterest("premium");
      setListed(true);
    } catch (error) {
      setProblem(error.message || "That did not save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const onPremium = mine?.plan === "premium";
  const paid = mine?.paid;
  const asking = loading || (user && mine === undefined) || (user && arriving === "waiting" && !onPremium);

  const unknown = user && mine === null;

  const line = asking
    ? ""
    : unknown
      ? "We couldn’t check your plan."
    : paid && !onPremium && !paid.late
      ? "Your Premium is paused."
    : paid?.late
      ? "Your last payment didn’t go through. Update your card to keep Premium."
      : paid?.ending
        ? `You cancelled. Premium is yours until ${day(paid.until)}.`
        : paid?.until && onPremium
          ? `Renews on ${day(paid.until)}.`
          : onPremium
            ? ""
            : open
              ? "Renews until you cancel. Tax may be added at checkout."
              : "Premium opens soon. Nothing to pay yet.";

  return (
    <div className="min-h-svh bg-white">
      <header className="mx-auto flex max-w-[960px] items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" aria-label="VantaOrigin home" className={`flex items-center gap-3 ${FOCUS}`}>
          <img src={logoMark} alt="" className="h-[30px] w-auto" />
          <img src={logoWordmark} alt="" className="h-[18px] w-auto brightness-0" />
        </Link>
        <Link
          to={user ? "/creators-hub" : "/signin?next=/premium"}
          className={`${loading ? "invisible " : ""}py-2 font-ui text-base font-semibold text-black hover:underline ${FOCUS}`}
        >
          {user ? "Your hub" : "Log in"}
        </Link>
      </header>

      <main className="mx-auto max-w-[960px] px-5 pb-16 pt-6 sm:px-8 sm:pt-10">
        <h1 className="max-w-[680px] font-display text-[42px] leading-[1.05] text-black sm:text-[64px]">
          Your world is getting crowded
        </h1>
        <p className="mt-4 max-w-[520px] font-ui text-lg text-neutral-800">
          Premium lets you write to more of your readers, more often.
        </p>

        <div role="status">
          {user && arriving && !(arriving === "slow" && onPremium) && (
            <p className="mt-6 max-w-[620px] rounded-[20px] border-2 border-black p-5 font-ui text-lg font-bold text-black">
              {arriving === "waiting"
                ? "Turning on Premium…"
                : arriving === "done"
                  ? "You’re on Premium. Go make some noise."
                  : "Premium isn’t on yet. If you paid, don’t pay again. Check again in a minute, or write to us below."}
            </p>
          )}
        </div>

        <fieldset className="mt-8">
          <legend className="sr-only">How to pay</legend>
          <div className="grid max-w-[320px] grid-cols-2 rounded-full border-2 border-black p-1">
            {[["month", "Monthly"], ["year", "Yearly"]].map(([value, label]) => (
              <label
                key={value}
                className={`flex min-h-11 cursor-pointer items-center justify-center rounded-full font-ui text-base font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-black ${
                  every === value ? "bg-black text-white" : "text-black"
                }`}
              >
                <input
                  type="radio"
                  name="every"
                  value={value}
                  checked={every === value}
                  onChange={() => setEvery(value)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <Plan
            strong
            name="Premium"
            {...PRICES[every]}
            lines={[
              ["8", "emails a month"],
              ["2,000", "subscribers per email"],
              ["Everything", "in Free"],
            ]}
          >
            {asking ? (
              <div aria-hidden="true" className="min-h-[60px] bg-black" />
            ) : paid ? (
              <button
                type="button"
                onClick={leaveFor(managePremium)}
                aria-disabled={busy}
                className={`${BUTTON} bg-black text-white`}
              >
                {busy ? "Opening…" : "Manage Premium"}
              </button>
            ) : onPremium ? (
              <Link to="/creators-hub/subscribers" className={`${BUTTON} bg-black text-white`}>
                You’re on Premium
              </Link>
            ) : !user ? (
              <Link to="/signin?next=/premium" className={`${BUTTON} bg-black text-white`}>
                {open ? "Log in to upgrade" : "Log in to join the list"}
              </Link>
            ) : unknown || arriving === "slow" ? (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className={`${BUTTON} bg-black text-white`}
              >
                Check again
              </button>
            ) : open ? (
              <button
                type="button"
                onClick={leaveFor(() => startCheckout(every))}
                aria-disabled={busy}
                className={`${BUTTON} bg-black text-white aria-disabled:cursor-default`}
              >
                {busy ? "Opening…" : "Upgrade to Premium"}
              </button>
            ) : (
              <button
                type="button"
                onClick={putMeDown}
                aria-disabled={busy || listed}
                className={`${BUTTON} bg-black text-white aria-disabled:cursor-default`}
              >
                {listed ? "You’re on the list" : busy ? "Saving…" : "Tell me when it opens"}
              </button>
            )}
            {line && <p className="mt-3 text-center font-ui text-base">{line}</p>}
            <p role="status" className="sr-only">
              {listed && !open ? "You’re on the list." : ""}
            </p>
            {problem && (
              <p role="alert" className="mt-3 text-center font-ui text-base font-bold text-[#991b1b]">
                {problem}
              </p>
            )}
          </Plan>

          <Plan
            name="Free"
            price="$0"
            per="always"
            note=""
            lines={[
              ["2", "emails a month"],
              ["100", "subscribers per email"],
              ["Your page,", "your characters, one link"],
            ]}
          >
            <Link
              to={user ? "/creators-hub" : "/signup"}
              className={`${BUTTON} border-2 border-black text-black ${asking ? "invisible" : ""}`}
            >
              {!user ? "Start free" : mine?.plan === "free" ? "You’re on Free" : "Go to your hub"}
            </Link>
          </Plan>
        </div>

        <p className="mt-6 font-ui text-base text-neutral-800">
          Prices are in US dollars. Questions? Write to{" "}
          <a href="mailto:hello@vantaorigin.com" className="font-bold text-black underline">
            hello@vantaorigin.com
          </a>
          .
        </p>
      </main>

      <footer className="mx-auto flex max-w-[960px] flex-wrap gap-x-6 gap-y-2 px-5 pb-10 font-ui text-base text-neutral-800 sm:px-8">
        {[["Terms", "/terms"], ["Privacy", "/privacy"], ["Contact", "/contact"]].map(([word, to]) => (
          <Link key={to} to={to} className="py-1 hover:text-black hover:underline">
            {word}
          </Link>
        ))}
      </footer>
    </div>
  );
}
