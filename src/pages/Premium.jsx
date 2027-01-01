import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../data/AuthContext.jsx";
import { usePageMeta } from "../data/pageMeta";
import { loadEmails, loadInterest, registerInterest } from "../data/creatorDashboard";
import logoMark from "../assets/landing/hero/logo-mark.svg";
import logoWordmark from "../assets/landing/hero/logo-wordmark.svg";

// What Premium costs and what it gives.
//
// Nothing is charged here yet. Until a payment provider is connected the
// button takes a name down, and the page says so, rather than pretending to
// sell something. The limits are the ones in api/src/creator-emails.js.

const PRICES = {
  month: { price: "$5", per: "a month", note: "Billed monthly." },
  year: { price: "$50", per: "a year", note: "Two months free." },
};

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
  const [plan, setPlan] = useState();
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
    setPlan(undefined);
    setListed(false);
    if (!user) return undefined;
    let cancelled = false;
    // Refused until the creator rules are accepted, whichever plan it is.
    loadEmails()
      .then((answer) => !cancelled && setPlan(answer.allowance.plan))
      .catch(() => !cancelled && setPlan(null));
    loadInterest()
      .then(({ features }) => !cancelled && features.includes("premium") && setListed(true))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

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

  const onPremium = plan === "premium";
  const asking = loading || (user && plan === undefined);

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
            ) : onPremium ? (
              <Link to="/creators-hub/subscribers" className={`${BUTTON} bg-black text-white`}>
                You’re on Premium
              </Link>
            ) : !user ? (
              <Link to="/signin?next=/premium" className={`${BUTTON} bg-black text-white`}>
                Log in to join the list
              </Link>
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
            {!onPremium && (
              <p className="mt-3 text-center font-ui text-base">Premium opens soon. Nothing to pay yet.</p>
            )}
            <p role="status" className="sr-only">
              {listed ? "You’re on the list." : ""}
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
              {!user ? "Start free" : plan === "free" ? "You’re on Free" : "Go to your hub"}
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
