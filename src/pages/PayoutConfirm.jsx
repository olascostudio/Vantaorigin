// Where the link in the payout email lands.
//
// Public, and that is the point. The person opening this is in their
// mailbox, which is the thing being proved; asking them to sign in as
// well would mean a link that fails on the phone they read mail on, and
// would prove nothing extra, since the session is exactly what this is
// guarding against.
//
// It does not confirm on load. A link that fires the moment it is fetched
// is a link a mail scanner can fire, and some of them follow every URL in
// every message before a person has seen it. So the page says what is
// about to happen and waits to be pressed.
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { usePageMeta } from "../data/pageMeta";
import { confirmPayoutChange, said } from "../data/payouts.js";
import logoMark from "../assets/landing/hero/logo-mark.svg";

const CARD = "rounded-2xl border border-white/10 bg-night-card";
const BTN =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] bg-studio-brand px-[18px] font-ui text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50";
const BTN_QUIET =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] border border-white/20 px-4 font-ui text-sm font-medium text-neutral-200 transition-colors hover:bg-white/5";

export default function PayoutConfirm() {
  const [params] = useSearchParams();
  const token = params.get("t") ?? "";

  // "asking" | "sending" | "done" | one sentence of trouble
  const [state, setState] = useState(token ? "asking" : "That link is not complete.");
  const [done, setDone] = useState(null);

  usePageMeta({
    title: "Confirm your payout account",
    description: "Confirm the account VantaOrigin should send your money to.",
    noindex: true,
  });

  // A token in the address bar is worth keeping out of the browser's
  // history and out of any analytics that reads the URL. The page has it
  // in memory by now and does not need it on display.
  useEffect(() => {
    if (!token) return;
    window.history.replaceState({}, "", window.location.pathname);
  }, [token]);

  async function confirm() {
    setState("sending");
    try {
      setDone(await confirmPayoutChange(token));
      setState("done");
    } catch (error) {
      setState(said(error, "That did not go through. Please try again."));
    }
  }

  const where = done?.scope === "printer" ? "/print/payouts" : "/studio/payouts";

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-white/10 px-5 py-4 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <img src={logoMark} alt="" className="h-7 w-auto" aria-hidden="true" />
          <span className="font-ui text-base font-bold text-white">VantaOrigin</span>
        </Link>
      </header>

      <main className="mx-auto max-w-[620px] px-5 pb-24 pt-16 sm:px-8">
        {state === "done" ? (
          <>
            <h1 className="font-ui text-3xl font-bold text-white sm:text-[40px]">
              That is where we will send it
            </h1>
            <p className="mt-3 font-ui text-base leading-relaxed text-neutral-400">
              Your money now goes to {done.bankName}, the account ending {done.last4}. Nothing else
              is needed from you.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={where} className={BTN}>
                See your payout account
              </Link>
              <Link to="/" className={BTN_QUIET}>
                Back to VantaOrigin
              </Link>
            </div>
          </>
        ) : (
          <>
            <h1 className="font-ui text-3xl font-bold text-white sm:text-[40px]">
              Confirm where your money goes
            </h1>
            <p className="mt-3 font-ui text-base leading-relaxed text-neutral-400">
              You asked us to send your VantaOrigin payments to a different account. Nothing has
              changed yet. Press the button and it takes effect; close this page and it does not.
            </p>

            <section className={`${CARD} mt-7 p-5`} aria-label="Before you confirm">
              <p className="font-ui text-sm leading-relaxed text-neutral-300">
                If you did not ask for this, do not press it. Change your password straight away
                and tell us at{" "}
                <a
                  href="mailto:hello@vantaorigin.com"
                  className="font-semibold text-white underline underline-offset-4"
                >
                  hello@vantaorigin.com
                </a>
                . Your money has not moved.
              </p>
            </section>

            {state !== "asking" && state !== "sending" && (
              <p role="alert" className="mt-6 font-ui text-sm font-medium text-night-bad">
                {state}
              </p>
            )}

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                className={BTN}
                onClick={confirm}
                disabled={!token || state === "sending"}
              >
                {state === "sending" ? "Confirming..." : "Yes, use the new account"}
              </button>
              <Link to="/" className={BTN_QUIET}>
                Not now
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
