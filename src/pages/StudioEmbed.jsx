// The embed code, built to the mockup canvas.
//
// The point of the whole feature in one screen: a creator sells a printed
// book from their own page, and the reader never leaves it. So the code is
// one script tag and one button, and it carries the book's id and nothing
// else. Never a price: a price that travels through somebody else's page is
// a price somebody else can edit.
//
// The preview on the right is drawn from this book's real quote, so a
// creator sees the figures a reader will actually be shown rather than a
// picture of some other book.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { usePrivatePage } from "../data/pageMeta";
import { Skeleton } from "../components/Loading.jsx";
import { buyLink, listBooks, money, quoteBook } from "../data/books";
import StudioShell, { BTN, BTN_QUIET, CARD, FIELD, LABEL } from "../components/StudioShell.jsx";

const snippetFor = (publicId) =>
  `<script src="${window.location.origin}/embed.js" async></script>\n\n<button data-vanta-book="${publicId}">Buy this book</button>`;

function Copyable({ label, text, quiet }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={quiet ? BTN_QUIET : BTN}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? "Copied" : label}
    </button>
  );
}

export default function StudioEmbed() {
  const [books, setBooks] = useState(null);
  const [chosen, setChosen] = useState(null);
  const [quote, setQuote] = useState(null);
  const [problem, setProblem] = useState("");

  usePrivatePage();

  useEffect(() => {
    let cancelled = false;
    listBooks()
      .then((list) => {
        if (cancelled) return;
        setBooks(list.books);
        if (list.books.length) setChosen(list.books[0].publicId);
      })
      .catch((error) => !cancelled && setProblem(error.message || "We could not load your books."));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!chosen) return;
    let cancelled = false;
    quoteBook(chosen)
      .then((prices) => !cancelled && setQuote(prices))
      .catch(() => !cancelled && setQuote(null));
    return () => {
      cancelled = true;
    };
  }, [chosen]);

  const book = books?.find((row) => row.publicId === chosen);
  const place = quote?.countries?.find((row) => !row.unavailable);

  return (
    <StudioShell
      title="Embed code"
      lead="One line on your own site. The reader never leaves it."
    >
      {problem && (
        <p
          role="alert"
          className="mt-6 rounded-[10px] border border-studio-warn/30 bg-studio-warn-soft px-4 py-3 font-ui text-sm text-studio-warn"
        >
          {problem}
        </p>
      )}

      {books && books.length === 0 ? (
        <div className={`${CARD} mt-[26px] border-dashed px-6 py-14 text-center`}>
          <p className="font-ui text-base text-studio-body">Nothing to embed yet.</p>
          <p className="mx-auto mt-1.5 max-w-[400px] font-ui text-sm text-studio-muted">
            Add a book and put it on sale, and the code to paste on your own site appears here.
          </p>
          <Link to="/studio/books" className={`${BTN} mt-5`}>
            Add a book
          </Link>
        </div>
      ) : !books ? (
        <Skeleton className="mt-[26px] h-64 w-full rounded-xl" />
      ) : (
        <>
          {books.length > 1 && (
            <div className="mt-[22px] flex flex-wrap items-center gap-3">
              <label className="font-ui text-sm font-semibold text-studio-ink" htmlFor="which">
                Book
              </label>
              <select
                id="which"
                className={`${FIELD} w-auto min-w-[260px]`}
                value={chosen ?? ""}
                onChange={(event) => setChosen(event.target.value)}
              >
                {books.map((row) => (
                  <option key={row.publicId} value={row.publicId}>
                    {row.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="mt-[26px] flex flex-wrap items-start gap-5">
            <div className="flex min-w-0 flex-[999_1_460px] flex-col gap-[18px]">
              <section className={`${CARD} p-[22px]`} aria-label="Your sites">
                <h2 className="font-ui text-base font-semibold text-studio-ink">
                  Where the button may appear
                </h2>
                <p className="mb-[18px] mt-1 font-ui text-[13px] text-studio-muted">
                  The checkout is meant to open only on sites you have named. Anywhere else it is
                  blocked, which is what stops somebody else embedding your book.
                </p>

                <div className="flex items-center gap-3 border-t border-studio-line py-3.5">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#15803d"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="shrink-0"
                    aria-hidden="true"
                  >
                    <path d="m4 12 5 5L20 7" />
                  </svg>
                  <span className="min-w-0 flex-[999_1_auto] font-ui text-sm font-medium text-studio-ink">
                    {window.location.host}
                  </span>
                  <span className="font-ui text-[13px] font-medium text-studio-good">Approved</span>
                </div>

                <div className="flex flex-wrap gap-2.5 border-t border-studio-line pt-4">
                  <label className={`${LABEL} sr-only`} htmlFor="domain">
                    Add a site
                  </label>
                  <input
                    id="domain"
                    className={`${FIELD} min-w-0 flex-[999_1_220px]`}
                    placeholder="yoursite.com"
                    disabled
                  />
                  <button type="button" className={BTN_QUIET} disabled>
                    Add site
                  </button>
                </div>
                <p className="mt-2.5 font-ui text-xs text-studio-muted">
                  Naming your own site is not built yet, so for now the button works on
                  VantaOrigin&rsquo;s own pages only. A subdomain counts as a separate site.
                </p>
              </section>

              <section className={`${CARD} p-[22px]`} aria-label="The code">
                <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-ui text-base font-semibold text-studio-ink">
                    Paste this where the button should sit
                  </h2>
                  {book && <Copyable label="Copy code" text={snippetFor(book.publicId)} />}
                </div>
                <pre className="m-0 overflow-x-auto rounded-[10px] bg-studio-ink p-4 font-code text-[13px] leading-[1.7] text-studio-code-ink">
                  <code>{book ? snippetFor(book.publicId) : ""}</code>
                </pre>
                <p className="mt-3.5 font-ui text-[13px] text-studio-muted">
                  The code carries the book&rsquo;s id and nothing else. It never carries a price:
                  that is worked out on our side when the order is made.
                </p>
              </section>

              <section className={`${CARD} p-[22px]`} aria-label="If scripts are blocked">
                <h2 className="font-ui text-base font-semibold text-studio-ink">
                  If your site will not take scripts
                </h2>
                <p className="mb-3.5 mt-1 font-ui text-[13px] text-studio-muted">
                  Link straight to the checkout page we host. Same price, same delivery.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <code className="min-w-0 flex-[999_1_280px] overflow-x-auto whitespace-nowrap rounded-[10px] border border-studio-line bg-studio-paper px-3.5 py-3 font-code text-[13px] text-studio-body">
                    {book ? buyLink(book.publicId) : ""}
                  </code>
                  {book && <Copyable quiet label="Copy link" text={buyLink(book.publicId)} />}
                </div>
              </section>
            </div>

            <aside className={`${CARD} min-w-0 flex-[1_1_300px] p-5`} aria-label="Preview">
              <h2 className="font-ui text-[15px] font-semibold text-studio-ink">
                What a reader sees
              </h2>
              <p className="mb-4 mt-1 font-ui text-[13px] text-studio-muted">
                On your page, over your page.
              </p>

              <div className="rounded-xl border border-studio-line bg-studio-paper p-3.5">
                <div className="rounded-[10px] border border-studio-line bg-studio-card p-4">
                  <div
                    className="h-[92px] rounded-lg border border-studio-line bg-studio-shelf"
                    aria-hidden="true"
                  />
                  <p className="mt-3 font-ui text-sm font-semibold text-studio-ink">
                    {book?.title ?? "Your book"}
                  </p>

                  {place ? (
                    <>
                      <div className="mt-3.5 border-t border-studio-line pt-3.5">
                        <div className="mb-1.5 flex justify-between font-ui text-[13px] text-studio-body">
                          <span>Book</span>
                          <span className="tabular-nums">
                            {money(place.retailMinor ?? place.floorMinor, place.currency)}
                          </span>
                        </div>
                        <div className="mb-1.5 flex justify-between font-ui text-[13px] text-studio-body">
                          <span>Delivery</span>
                          <span className="tabular-nums">
                            {money(place.deliveryMinor, place.currency)}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-studio-line pt-2 font-ui text-sm font-semibold text-studio-ink">
                          <span>Total</span>
                          <span className="tabular-nums">
                            {money(
                              (place.retailMinor ?? place.floorMinor) + place.deliveryMinor,
                              place.currency
                            )}
                          </span>
                        </div>
                      </div>

                      {place.estDaysMin && (
                        <p className="mt-3 font-ui text-xs text-studio-muted">
                          Arrives in {place.estDaysMin} to {place.estDaysMax} days.
                        </p>
                      )}

                      <div className="mt-3 flex min-h-[40px] items-center justify-center rounded-[10px] bg-studio-brand font-ui text-sm font-semibold text-white">
                        Pay{" "}
                        {money(
                          (place.retailMinor ?? place.floorMinor) + place.deliveryMinor,
                          place.currency
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="mt-3 font-ui text-[13px] text-studio-muted">
                      Set a price and this fills in with the real figures a reader would see.
                    </p>
                  )}

                  <p className="mt-2.5 font-ui text-[11px] leading-snug text-studio-muted">
                    Nothing can be charged yet: payment is not connected, so an order stops before
                    anybody&rsquo;s card is involved.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </>
      )}
    </StudioShell>
  );
}
