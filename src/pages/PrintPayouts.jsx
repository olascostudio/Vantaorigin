// A print shop's payout account.
//
// The same component as the creator's, in the print portal's dark chrome.
// The vocabulary below is what PrintPortal already draws with, so this
// page looks like the one it is reached from rather than like the studio.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { usePrivatePage } from "../data/pageMeta";
import { Skeleton } from "../components/Loading.jsx";
import logoMark from "../assets/landing/hero/logo-mark.svg";
import PayoutAccountForm from "../components/PayoutAccountForm.jsx";
import {
  loadPayoutAccount,
  savePayoutAccount,
  requestPayoutChange,
  cancelPayoutChange,
  confirmPayoutChange,
  said,
} from "../data/payouts.js";

export const PRINT_UI = {
  CARD: "rounded-2xl border border-white/10 bg-night-card",
  BTN: "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] bg-studio-brand px-[18px] font-ui text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50",
  BTN_QUIET:
    "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] border border-white/20 px-4 font-ui text-sm font-medium text-neutral-200 transition-colors hover:bg-white/5 disabled:opacity-50",
  // studio-brand as a focus ring measures 1.44:1 against this field's
  // fill, where 3:1 is the floor. night-focus is the same violet, light
  // enough to be seen on a dark surface: 5.6:1.
  FIELD:
    "w-full box-border min-h-[44px] rounded-[10px] border border-white/15 bg-white/5 px-3.5 font-ui text-base text-white outline-none placeholder:text-neutral-500 focus:border-night-focus focus:outline focus:outline-2 focus:outline-night-focus focus:outline-offset-[-1px]",
  LABEL: "mb-1.5 block font-ui text-sm font-semibold text-white",
  heading: "font-ui text-base font-semibold text-white",
  note: "text-neutral-400",
  hint: "text-neutral-400",
  // The studio's own bad and warn are 2.19:1 and 2.00:1 on this card: a
  // warning whose whole job is to stop a payout bouncing, in a colour
  // nobody can read. These are 8.8:1 and 7.3:1. The light page keeps the
  // studio pair, where they measure 6.47:1 and 7.09:1 on white.
  bad: "text-night-bad",
  warn: "text-night-warn",
  strong: "text-white",
  divider: "border-white/10",
  chosen: "border-night-focus bg-studio-brand/25 outline outline-1 outline-night-focus",
  unchosen: "border-white/15 bg-white/5 hover:bg-white/10",
};

export default function PrintPayouts() {
  const [held, setHeld] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  usePrivatePage();

  useEffect(() => {
    let cancelled = false;
    loadPayoutAccount("printer")
      .then((found) => !cancelled && setHeld(found))
      .catch((error) => !cancelled && setProblem(said(error, "We could not load it.")));
    return () => {
      cancelled = true;
    };
  }, []);

  const run = (job) => async (details) => {
    setBusy(true);
    setProblem("");
    try {
      setHeld(await job("printer", details));
    } catch (error) {
      // Only our own messages reach the screen. A TypeError from a
      // corrupted store used to be shown to the printer verbatim.
      setProblem(said(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-white/10 px-5 py-4 sm:px-8">
        <Link to="/print" className="flex items-center gap-2.5">
          <img src={logoMark} alt="" className="h-7 w-auto" aria-hidden="true" />
          <span className="font-ui text-base font-bold text-white">
            VantaOrigin <span className="text-neutral-400">for printers</span>
          </span>
        </Link>
      </header>

      <main className="mx-auto max-w-[820px] px-5 pb-24 pt-10 sm:px-8">
        <h1 className="font-ui text-3xl font-bold text-white sm:text-[40px]">Getting paid</h1>
        <p className="mt-2 font-ui text-base text-neutral-400">
          Where your money goes, and who we are paying when we send it.
        </p>

        {problem && (
          <p
            role="alert"
            className="mt-6 rounded-[10px] border border-night-bad/40 bg-night-bad/10 px-4 py-3 font-ui text-sm text-night-bad"
          >
            {problem}
          </p>
        )}

        {!held ? (
          <div className="mt-6 flex flex-col gap-4">
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="h-48 w-full rounded-2xl" />
          </div>
        ) : (
          <PayoutAccountForm
            ui={PRINT_UI}
            account={held.account}
            pending={held.pending}
            defaultKind="company"
            busy={busy}
            onSave={run(savePayoutAccount)}
            onRequestChange={run(requestPayoutChange)}
            onCancelChange={() => run(cancelPayoutChange)()}
            onConfirmChange={(asked) => run(confirmPayoutChange)(asked)}
          />
        )}

        <Link to="/print" className={`${PRINT_UI.BTN_QUIET} mt-8`}>
          Back to your jobs
        </Link>
      </main>
    </div>
  );
}
