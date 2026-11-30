// One book, built to the mockup canvas.
//
// Details, print files, rights, and the button that puts it on sale. The
// price table is not here: it has its own screen now, because the mockup
// separates "what this book is" from "what it costs in each country", and
// those are two different sittings.
//
// Nothing is worked out in this browser. Every figure comes from the engine
// the checkout uses, so what a creator is promised and what they are paid
// cannot drift apart.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { usePrivatePage } from "../data/pageMeta";
import { Skeleton } from "../components/Loading.jsx";
import {
  acceptRights,
  buyLink,
  deleteBook,
  loadBook,
  loadFormats,
  money,
  publishBook,
  quoteBook,
  saveBook,
  unpublishBook,
} from "../data/books";
import StudioShell, {
  BTN,
  BTN_QUIET,
  CARD,
  FIELD,
  LABEL,
} from "../components/StudioShell.jsx";

const RIGHTS_VERSION = "2026-11-24";

const NEXT = [
  "You set a price per country, at or above the floor we work out.",
  "You sign that the work is yours to sell.",
  "You put it on sale and copy the link.",
  "A reader buys a printed copy from that link.",
  "A printer makes it and sends it to them.",
  "Your share is released once the order completes.",
];

export default function StudioBook() {
  const { publicId } = useParams();
  const navigate = useNavigate();

  const [book, setBook] = useState(null);
  const [formats, setFormats] = useState([]);
  const [quote, setQuote] = useState(null);
  const [problem, setProblem] = useState("");
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState(null);

  usePrivatePage();

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadBook(publicId), quoteBook(publicId), loadFormats()])
      .then(([one, prices, shapes]) => {
        if (cancelled) return;
        setBook(one);
        setQuote(prices);
        setFormats(shapes.formats);
        setDraft({
          title: one.title,
          description: one.description ?? "",
          pageCount: String(one.pageCount),
        });
      })
      .catch((error) => !cancelled && setProblem(error.message || "We could not find that book."));
    return () => {
      cancelled = true;
    };
  }, [publicId]);

  const run = async (work, note) => {
    setBusy(true);
    setProblem("");
    setSaid("");
    try {
      const next = await work();
      if (next) setBook(next);
      if (note) setSaid(note);
      return true;
    } catch (error) {
      setProblem(error.message || "That did not save.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveDetails = (event) => {
    event.preventDefault();
    return run(
      () =>
        saveBook(publicId, {
          title: draft.title,
          description: draft.description,
          pageCount: Number(draft.pageCount),
        }),
      "Saved."
    );
  };

  const remove = async () => {
    const ok = await run(async () => {
      await deleteBook(publicId);
      return null;
    });
    if (ok) navigate("/studio/books");
  };

  if (problem && !book) {
    return (
      <StudioShell title="We could not find that book" lead={problem}>
        <Link to="/studio/books" className={`${BTN} mt-6`}>
          Back to your books
        </Link>
      </StudioShell>
    );
  }

  if (!book || !draft) {
    return (
      <StudioShell title="Loading...">
        <Skeleton className="mt-[26px] h-64 w-full rounded-xl" />
      </StudioShell>
    );
  }

  const format = formats.find((row) => row.slug === book.formatSlug);
  const priced = book.prices.length;
  const sellable = quote?.countries?.filter((place) => place.sellable).length ?? 0;
  const onSale = book.status === "on_sale";

  return (
    <StudioShell
      title={book.title}
      lead={`${format?.name ?? book.formatSlug} · ${book.pageCount} pages · ${
        onSale ? "on sale" : book.status
      }`}
      action={
        onSale ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => unpublishBook(publicId), "Taken off sale.")}
            className={BTN_QUIET}
          >
            Take it off sale
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => publishBook(publicId), "It is on sale.")}
            className={BTN}
          >
            Put it on sale
          </button>
        )
      }
    >
      {problem && (
        <p
          role="alert"
          className="mt-6 rounded-[10px] border border-studio-warn/30 bg-studio-warn-soft px-4 py-3 font-ui text-sm text-studio-warn"
        >
          {problem}
        </p>
      )}
      {said && !problem && (
        <p className="mt-6 rounded-[10px] border border-studio-good/30 bg-studio-good-soft px-4 py-3 font-ui text-sm text-studio-good">
          {said}
        </p>
      )}

      <div className="mt-[26px] flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_460px] flex-col gap-[18px]">
          <form onSubmit={saveDetails} className={`${CARD} p-[22px]`} aria-label="Details">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Details</h2>
            <p className="mb-[18px] mt-1 font-ui text-[13px] text-studio-muted">
              What a reader sees before they buy.
            </p>

            <div className="mb-4">
              <label className={LABEL} htmlFor="title">
                Title
              </label>
              <input
                id="title"
                className={FIELD}
                required
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              />
            </div>

            <div className="mb-4">
              <label className={LABEL} htmlFor="description">
                Description
              </label>
              <textarea
                id="description"
                rows={3}
                className={`${FIELD} resize-y py-3`}
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              />
            </div>

            <div className="flex flex-wrap gap-4">
              <div className="min-w-0 flex-[999_1_240px]">
                <span className={LABEL}>Format</span>
                <p className="flex min-h-[44px] items-center rounded-[10px] border border-studio-line bg-studio-paper px-3.5 font-ui text-sm text-studio-body">
                  {format?.name ?? book.formatSlug}
                </p>
                <p className="mt-1.5 font-ui text-xs text-studio-muted">
                  Printers quote per format, so this cannot change once an order exists.
                </p>
              </div>
              <div className="min-w-0 flex-[1_1_140px]">
                <label className={LABEL} htmlFor="pages">
                  Page count
                </label>
                <input
                  id="pages"
                  className={FIELD}
                  type="number"
                  min="1"
                  required
                  value={draft.pageCount}
                  onChange={(event) => setDraft({ ...draft, pageCount: event.target.value })}
                />
              </div>
            </div>

            <button type="submit" disabled={busy} className={`${BTN} mt-5`}>
              {busy ? "Saving..." : "Save details"}
            </button>
          </form>

          {/* The mockup shows an uploaded interior and a cover field. There
              is no upload yet: the table exists and nothing writes to it.
              Said plainly rather than drawn as if it worked, because a
              creator who thinks they have sent us a file has not. */}
          <section className={`${CARD} p-[22px]`} aria-label="Print files">
            <h2 className="font-ui text-base font-semibold text-studio-ink">Print files</h2>
            <p className="mt-1 font-ui text-[13px] text-studio-muted">
              Held privately. Only the printer handling an order would see them, through a link
              that expires.
            </p>
            <div className="mt-4 flex items-center gap-3.5 rounded-[10px] border border-dashed border-studio-edge bg-studio-paper p-3.5">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#6b6459"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="shrink-0"
                aria-hidden="true"
              >
                <path d="M12 3v12" />
                <path d="m8 11 4 4 4-4" />
                <path d="M4 19h16" />
              </svg>
              <p className="min-w-0 font-ui text-sm text-studio-body">
                Uploading is not built yet. Until it is, we collect your print file outside the
                system when an order needs printing.
              </p>
            </div>
          </section>

          <section className={`${CARD} p-[22px]`} aria-label="Rights">
            <h2 className="font-ui text-base font-semibold text-studio-ink">
              Is this yours to sell?
            </h2>
            {book.rightsAccepted ? (
              <p className="mt-2 flex items-center gap-2 font-ui text-sm font-medium text-studio-good">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m4 12 5 5L20 7" />
                </svg>
                Signed, version {book.rightsWarrantyVersion}.
              </p>
            ) : (
              <>
                <p className="mt-2 font-ui text-sm leading-relaxed text-studio-body">
                  Before this can be sold, you have to tell us the work is yours: that you made it
                  or hold the rights to it, that selling printed copies is yours to allow, and that
                  nothing in it belongs to somebody who has not agreed.
                </p>
                <p className="mt-3 font-ui text-[13px] text-studio-muted">
                  We print what you send us. If that turns out not to be yours, it is you who sold
                  it.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => acceptRights(publicId, RIGHTS_VERSION), "Signed.")}
                  className={`${BTN} mt-5`}
                >
                  This work is mine to sell
                </button>
              </>
            )}
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <Link to={`/studio/pricing/${book.publicId}`} className={BTN_QUIET}>
              {priced ? "Change the price" : "Set a price"}
            </Link>
            <button
              type="button"
              disabled={busy}
              onClick={remove}
              className="min-h-[44px] rounded-[10px] px-4 font-ui text-sm font-medium text-studio-muted transition-colors hover:text-studio-bad"
            >
              Delete this book
            </button>
          </div>
        </div>

        <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-[18px]">
          {onSale ? (
            <section className={`${CARD} p-5`} aria-label="Its link">
              <h2 className="font-ui text-[15px] font-semibold text-studio-ink">On sale</h2>
              <p className="mt-1.5 font-ui text-[13px] text-studio-muted">
                This is the link to send people. It is the page where they buy a printed copy.
              </p>
              <code className="mt-3 block break-all rounded-lg border border-studio-line bg-studio-paper px-3 py-2 font-mono text-xs text-studio-body">
                {buyLink(book.publicId)}
              </code>
              <button
                type="button"
                className={`${BTN_QUIET} mt-3 w-full`}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(buyLink(book.publicId));
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  } catch {
                    setProblem("Your browser would not let us copy it. Select it and copy by hand.");
                  }
                }}
              >
                {copied ? "Copied" : "Copy the link"}
              </button>
            </section>
          ) : (
            <section className={`${CARD} p-5`} aria-label="Where it stands">
              <h2 className="font-ui text-[15px] font-semibold text-studio-ink">
                Where it stands
              </h2>
              <p className="mt-2 font-ui text-[13px] leading-relaxed text-studio-body">
                {!priced
                  ? "It has no price yet, so there is nothing for a reader to buy."
                  : !book.rightsAccepted
                    ? "Priced. It needs the rights warranty signed before it can go on sale."
                    : sellable
                      ? "Priced and signed. Put it on sale and you will get a link to share."
                      : "Priced and signed, but no country can sell it yet: a cost underneath it is still a guess."}
              </p>
              {priced > 0 && quote && (
                <p className="mt-3 font-ui text-[13px] text-studio-muted">
                  Priced in {priced} {priced === 1 ? "country" : "countries"}
                  {quote.countries?.[0]?.creatorMinor
                    ? `, keeping ${money(quote.countries[0].creatorMinor, quote.countries[0].currency)} a copy`
                    : ""}
                  .
                </p>
              )}
            </section>
          )}

          <section className={`${CARD} p-5`} aria-label="What happens next">
            <h2 className="font-ui text-[15px] font-semibold text-studio-ink">
              What happens next
            </h2>
            <ol className="mt-3.5 list-decimal pl-[18px] font-ui text-[13px] leading-[1.7] text-studio-body">
              {NEXT.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p className="mt-3 font-ui text-xs text-studio-muted">
              Payment is not connected yet, so an order stops before anybody is charged.
            </p>
          </section>
        </aside>
      </div>
    </StudioShell>
  );
}
