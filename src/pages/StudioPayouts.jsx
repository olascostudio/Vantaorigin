// A creator's payout account, in the studio's warm paper.
import { useEffect, useState } from "react";
import { usePrivatePage } from "../data/pageMeta";
import { Skeleton } from "../components/Loading.jsx";
import StudioShell, { CARD, BTN, BTN_QUIET, FIELD, LABEL } from "../components/StudioShell.jsx";
import PayoutAccountForm from "../components/PayoutAccountForm.jsx";
import {
  loadPayoutAccount,
  savePayoutAccount,
  requestPayoutChange,
  cancelPayoutChange,
  confirmPayoutChange,
  said,
} from "../data/payouts.js";

export const STUDIO_UI = {
  CARD,
  BTN,
  BTN_QUIET,
  FIELD,
  LABEL,
  heading: "font-ui text-base font-semibold text-studio-ink",
  note: "text-studio-muted",
  hint: "text-studio-muted",
  bad: "text-studio-bad",
  warn: "text-studio-warn",
  strong: "text-studio-ink",
  divider: "border-studio-line",
  chosen: "border-studio-brand bg-studio-brand-soft outline outline-1 outline-studio-brand",
  unchosen: "border-studio-edge bg-studio-card hover:bg-studio-paper",
};

export default function StudioPayouts() {
  const [held, setHeld] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  usePrivatePage();

  useEffect(() => {
    let cancelled = false;
    loadPayoutAccount("creator")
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
      setHeld(await job("creator", details));
    } catch (error) {
      setProblem(said(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <StudioShell
      title="Payout account"
      lead="Where your money goes, and who we are paying when we send it."
    >
      {problem && (
        <p
          role="alert"
          className="mt-6 rounded-[10px] border border-studio-bad/30 bg-studio-bad/5 px-4 py-3 font-ui text-sm text-studio-bad"
        >
          {problem}
        </p>
      )}

      {/* Studio is open to every account now, and a creator can price a
          book, put it on sale and be bought. Asking for the money is the
          one step that does not exist yet, so this says so here, where
          somebody has just finished typing their bank details and is
          looking for the button. Saying nothing would let them hunt. */}
      <p className="mt-6 rounded-[10px] border border-studio-note-line bg-studio-note-soft px-4 py-3 font-ui text-sm text-studio-note-ink">
        Keep this up to date: it is where your earnings will be sent. Asking for a payment is
        not something you can do yet, so nothing is waiting on you here once it is saved.
      </p>

      {!held ? (
        <div className="mt-6 flex flex-col gap-4">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : (
        <PayoutAccountForm
          ui={STUDIO_UI}
          account={held.account}
          pending={held.pending}
          defaultKind="person"
          busy={busy}
          onSave={run(savePayoutAccount)}
          onRequestChange={run(requestPayoutChange)}
          onCancelChange={() => run(cancelPayoutChange)()}
          onConfirmChange={(asked) => run(confirmPayoutChange)(asked)}
        />
      )}
    </StudioShell>
  );
}
