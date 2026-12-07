// A print shop's payout account.
//
// The same component as the creator's, on the same warm paper. The
// vocabulary below is what every printer page draws with, so the portal,
// the invitation and the application all look like one place.
//
// It was the marketing site's dark background until now, which put a
// working surface on the colour the config itself says is not one: a
// print shop filling in a form is working, not reading an advertisement.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { usePrivatePage } from "../data/pageMeta";
import { Skeleton } from "../components/Loading.jsx";
import logoMark from "../assets/landing/hero/logo-mark.svg";
import { CARD, BTN, BTN_QUIET, FIELD, LABEL } from "../components/StudioShell.jsx";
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
  // The same five the studio draws with, rather than a second copy of
  // them. Two palettes for one shared form is how a control ends up
  // readable on one page and not on the other.
  CARD,
  BTN,
  BTN_QUIET,
  FIELD,
  LABEL,
  heading: "font-ui text-base font-semibold text-studio-ink",
  note: "text-studio-muted",
  hint: "text-studio-muted",
  // On paper the studio's own pair measures 6.47:1 and 7.09:1, past the
  // 4.5:1 floor, so a warning whose whole job is to stop a payout
  // bouncing is in a colour somebody can actually read.
  bad: "text-studio-bad",
  warn: "text-studio-warn",
  strong: "text-studio-ink",
  divider: "border-studio-line",
  chosen: "border-studio-brand bg-studio-brand-soft outline outline-1 outline-studio-brand",
  unchosen: "border-studio-edge bg-studio-card hover:bg-studio-paper",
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
    <div className="min-h-screen bg-studio-paper">
      <header className="border-b border-studio-line px-5 py-4 sm:px-8">
        <Link to="/print" className="flex items-center gap-2.5">
          <img src={logoMark} alt="" className="h-7 w-auto" aria-hidden="true" />
          <span className="font-ui text-base font-bold text-studio-ink">
            VantaOrigin <span className="text-studio-muted">for printers</span>
          </span>
        </Link>
      </header>

      <main className="mx-auto max-w-[820px] px-5 pb-24 pt-10 sm:px-8">
        <h1 className="font-ui text-3xl font-bold text-studio-ink sm:text-[40px]">Getting paid</h1>
        <p className="mt-2 font-ui text-base text-studio-muted">
          Where your money goes, and who we are paying when we send it.
        </p>

        {problem && (
          <p
            role="alert"
            className="mt-6 rounded-[10px] border border-studio-bad/40 bg-studio-card px-4 py-3 font-ui text-sm text-studio-bad"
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
