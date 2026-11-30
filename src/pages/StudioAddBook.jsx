// Add a book, built to the mockup canvas.
//
// Its own screen rather than a form that unfolds inside the list, because
// the design treats it as a sitting of its own and because the right hand
// column is doing real work: somebody adding their first book does not yet
// know what happens after they press save, and that is the question the
// aside answers.
//
// The format rule is shown before it is broken rather than after. A comic
// stops at 64 pages and a saddle stitched book folds in fours, and being
// told that while choosing beats being refused once you have typed.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { usePrivatePage } from "../data/pageMeta";
import { Skeleton } from "../components/Loading.jsx";
import { createBook, loadFormats } from "../data/books";
import StudioShell, { BTN, BTN_QUIET, CARD, FIELD, LABEL } from "../components/StudioShell.jsx";

const NEXT = [
  "You set a price per country, at or above the floor we work out.",
  "You sign that the work is yours to sell.",
  "You put it on sale and copy the link.",
  "A reader buys a printed copy from that link.",
  "A printer makes it and sends it to them.",
  "Your share is released once the order completes.",
];

export default function StudioAddBook() {
  const navigate = useNavigate();

  const [formats, setFormats] = useState(null);
  const [form, setForm] = useState({ title: "", description: "", formatSlug: "", pageCount: "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  usePrivatePage();

  useEffect(() => {
    let cancelled = false;
    loadFormats()
      .then((shapes) => {
        if (cancelled) return;
        setFormats(shapes.formats);
        if (shapes.formats.length) {
          setForm((current) => ({ ...current, formatSlug: shapes.formats[0].slug }));
        }
      })
      .catch((error) => !cancelled && setProblem(error.message || "We could not load the formats."));
    return () => {
      cancelled = true;
    };
  }, []);

  const chosen = formats?.find((format) => format.slug === form.formatSlug);

  const send = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem("");
    try {
      const made = await createBook({
        title: form.title,
        description: form.description,
        formatSlug: form.formatSlug,
        pageCount: Number(form.pageCount),
      });
      navigate(`/studio/books/${made.publicId}`);
    } catch (error) {
      // The server holds the real rule. Its sentence beats anything guessed
      // here, so it is shown as written.
      setProblem(error.message || "That did not save.");
      setBusy(false);
    }
  };

  return (
    <StudioShell title="Add a book" lead="Four things, then it can be priced.">
      {problem && (
        <p
          role="alert"
          className="mt-6 rounded-[10px] border border-studio-warn/30 bg-studio-warn-soft px-4 py-3 font-ui text-sm text-studio-warn"
        >
          {problem}
        </p>
      )}

      {!formats ? (
        <Skeleton className="mt-[26px] h-80 w-full rounded-xl" />
      ) : (
        <div className="mt-[26px] flex flex-wrap items-start gap-5">
          <form
            onSubmit={send}
            className="flex min-w-0 flex-[999_1_460px] flex-col gap-[18px]"
          >
            <section className={`${CARD} p-[22px]`} aria-label="Details">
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
                  autoFocus
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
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
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                />
              </div>

              <div className="flex flex-wrap gap-4">
                <div className="min-w-0 flex-[999_1_240px]">
                  <label className={LABEL} htmlFor="format">
                    Format
                  </label>
                  <select
                    id="format"
                    className={FIELD}
                    value={form.formatSlug}
                    onChange={(event) => setForm({ ...form, formatSlug: event.target.value })}
                  >
                    {formats.map((format) => (
                      <option key={format.slug} value={format.slug}>
                        {format.name}
                      </option>
                    ))}
                  </select>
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
                    inputMode="numeric"
                    min="1"
                    required
                    value={form.pageCount}
                    onChange={(event) => setForm({ ...form, pageCount: event.target.value })}
                  />
                  {chosen && (
                    <p className="mt-1.5 font-ui text-xs text-studio-muted">
                      {chosen.minPages} to {chosen.maxPages} pages
                      {chosen.binding === "saddle" && ", in fours"}.
                    </p>
                  )}
                </div>
              </div>
            </section>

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
                  Uploading is not built yet. You can add the book now and send the file when an
                  order needs printing.
                </p>
              </div>
            </section>

            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={busy} className={BTN}>
                {busy ? "Saving..." : "Save and set a price"}
              </button>
              <Link to="/studio/books" className={BTN_QUIET}>
                Cancel
              </Link>
            </div>
          </form>

          <aside className={`${CARD} min-w-0 flex-[1_1_280px] p-5`} aria-label="What happens next">
            <h2 className="font-ui text-[15px] font-semibold text-studio-ink">
              What happens next
            </h2>
            <ol className="mt-3.5 list-decimal pl-[18px] font-ui text-[13px] leading-[1.7] text-studio-body">
              {NEXT.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p className="mt-3 font-ui text-xs text-studio-muted">
              Nothing is charged to anybody yet: payment is not connected, so an order stops before
              a card is involved.
            </p>
          </aside>
        </div>
      )}
    </StudioShell>
  );
}
