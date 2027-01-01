// Where a creator emails the people who subscribed.
//
// Two steps, the way anybody already knows email: write it, then check it
// and send it. The first screen is labelled boxes. The second is the email
// as it will arrive, with who it goes to beside the button that sends it, so
// nobody sends something they have not looked at.
//
// Nothing in here talks to the API. Everything arrives as props and leaves
// through `actions`, so the screen can be shown, tested and argued about
// before a single email can go out.
import { useEffect, useId, useRef, useState } from "react";
import Writing from "../Writing.jsx";

const PILL =
  "inline-flex min-h-[48px] items-center justify-center rounded-full px-6 font-ui text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-40";
const PRIMARY = `${PILL} bg-primary text-white hover:opacity-90`;
const QUIET = `${PILL} border border-white/20 text-white hover:bg-white/10`;
const TEXT =
  "min-h-[44px] font-ui text-sm font-bold text-neutral-300 underline-offset-4 hover:text-white hover:underline";
const LABEL = "block font-ui text-sm font-bold text-white";
const FIELD =
  "mt-2 min-h-[52px] w-full min-w-0 rounded-xl border border-white/20 bg-black/30 px-4 py-3 font-ui text-base text-white outline-none placeholder:text-neutral-500 focus:border-white/60";

const people = (n) => `${n.toLocaleString()} ${n === 1 ? "subscriber" : "subscribers"}`;
const emails = (n) => `${n} ${n === 1 ? "email" : "emails"}`;

const shortDay = (value) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "";

const safeLink = (value) => /^https:\/\/[^\s.]+\.[^\s]+$/i.test(String(value || "").trim());

// The editor leaves tags behind when everything is deleted, so an empty
// message is one with no words and no picture rather than an empty string.
const isEmpty = (html) =>
  !/<img\b/i.test(html) && !String(html).replace(/<[^>]*>|&nbsp;/g, "").trim();

const blank = () => ({
  id: null,
  status: "draft",
  subject: "",
  body: "",
  character: null,
  highlight: null,
  button: null,
});

function Dialog({ title, onClose, children }) {
  const box = useRef(null);
  const name = useId();
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const before = document.activeElement;
    box.current?.focus();
    const onKey = (event) => {
      if (event.key === "Escape") return close.current();
      if (event.key !== "Tab") return undefined;
      const stops = [...box.current.querySelectorAll("button:not(:disabled), a[href], input")];
      if (!stops.length) return undefined;
      const first = stops[0];
      const last = stops[stops.length - 1];
      const at = document.activeElement;
      if (event.shiftKey && (at === first || at === box.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && at === last) {
        event.preventDefault();
        first.focus();
      }
      return undefined;
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-6"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={name}
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-[460px] overflow-y-auto rounded-t-2xl border border-white/10 bg-line p-6 outline-none sm:rounded-2xl sm:p-7"
      >
        <h2 id={name} className="font-ui text-xl font-bold text-white">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

function Portrait({ name, url, size, round = "rounded-lg" }) {
  return url ? (
    <img src={url} alt="" className={`${size} ${round} shrink-0 object-cover`} />
  ) : (
    <span
      aria-hidden="true"
      className={`${size} ${round} flex shrink-0 items-center justify-center bg-office-ink font-ui text-lg font-bold text-white`}
    >
      {[...name][0]?.toUpperCase()}
    </span>
  );
}

const MESSAGE_STYLE = `
  body { margin: 0; color: #39435a; font: 16px/1.7 Helvetica, Arial, sans-serif; overflow-wrap: anywhere; }
  h2, h3, h4 { color: #1b2233; line-height: 1.3; margin: 1.4em 0 .4em; }
  h2 { font-size: 22px } h3 { font-size: 18px } h4 { font-size: 16px }
  p { margin: 0 0 1em } a { color: #df1871; font-weight: 700 }
  ul, ol { margin: 0 0 1em; padding-left: 22px }
  img { max-width: 100%; height: auto; border-radius: 12px }
  blockquote { margin: 1.2em 0; padding-left: 16px; border-left: 3px solid #df1871; font-style: italic }
  body > :first-child { margin-top: 0 } body > :last-child { margin-bottom: 0 }
`;

// What was written, in a frame that cannot run anything. It is HTML somebody
// typed or pasted, so it is never put on our own page as it stands. The frame
// is as tall as its contents, and is measured again as pictures arrive.
function Message({ html }) {
  const frame = useRef(null);
  const [height, setHeight] = useState(120);

  useEffect(() => {
    const measure = () => {
      const body = frame.current?.contentDocument?.body;
      // Another tab is open and this one is hidden, so everything is 0 tall.
      if (!frame.current?.clientWidth) return;
      if (body) setHeight(Math.ceil(body.getBoundingClientRect().height) + 2);
    };
    const settle = () => {
      measure();
      frame.current?.contentDocument
        ?.querySelectorAll("img")
        .forEach((img) => img.addEventListener("load", measure));
    };
    const node = frame.current;
    node?.addEventListener("load", settle);
    // Its width changes with the window, and when a hidden tab is shown again.
    // Measured a frame later, once the words inside have wrapped again.
    let soon = 0;
    const watch =
      window.ResizeObserver &&
      new ResizeObserver(() => {
        cancelAnimationFrame(soon);
        soon = requestAnimationFrame(measure);
      });
    if (node) watch?.observe(node);
    settle();
    return () => {
      node?.removeEventListener("load", settle);
      watch?.disconnect();
      cancelAnimationFrame(soon);
    };
  }, [html]);

  return (
    <iframe
      ref={frame}
      title="Your message"
      sandbox="allow-same-origin"
      srcDoc={`<style>${MESSAGE_STYLE}</style>${html}`}
      style={{ height }}
      className="mt-5 block w-full"
    />
  );
}

// The email as it will arrive. Only ever looked at, never typed on.
function Letter({ letter, creator }) {
  return (
    <article aria-label="Your email" className="overflow-hidden rounded-2xl bg-white">
      <div className="flex items-center gap-3 border-b border-office-line px-5 py-4 sm:px-8">
        <Portrait name={creator.name} url={creator.avatarUrl} size="h-10 w-10" round="rounded-full" />
        <span className="min-w-0 truncate font-ui text-base font-bold text-office-ink">{creator.name}</span>
      </div>
      <div className="px-5 py-7 sm:px-8 sm:py-9">
        <h3 className="break-words font-ui text-2xl font-bold leading-tight text-office-ink">
          {letter.subject}
        </h3>
        <Message html={letter.body} />
        {letter.character && (
          <div className="mt-6 flex items-center gap-4 rounded-xl border border-office-line p-3">
            <Portrait name={letter.character.name} url={letter.character.imageUrl} size="h-16 w-16" />
            <span className="min-w-0">
              <span className="block truncate font-ui text-base font-bold text-office-ink">
                {letter.character.name}
              </span>
              <span className="block font-ui text-sm text-office-muted">Meet this character</span>
            </span>
          </div>
        )}
        {letter.highlight && (
          <div className="mt-6 rounded-xl border border-office-line p-3">
            {letter.highlight.imageUrl && (
              <img src={letter.highlight.imageUrl} alt="" className="mb-3 w-full rounded-lg" />
            )}
            <p className="break-words px-1 font-ui text-base font-bold text-office-ink">
              {letter.highlight.title}
            </p>
            {letter.highlight.text && (
              <p className="mt-1 break-words px-1 font-ui text-[15px] leading-relaxed text-office-body">
                {letter.highlight.text}
              </p>
            )}
            <p className="mt-1.5 px-1 pb-1 font-ui text-sm text-office-muted underline">See the highlight</p>
          </div>
        )}
        {letter.button && (
          <a
            href={letter.button.url}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-flex min-h-[48px] items-center rounded-full bg-primary px-7 font-ui text-base font-bold text-white"
          >
            {letter.button.text}
          </a>
        )}
      </div>
      <p className="border-t border-office-line bg-office-paper px-5 py-5 text-center font-ui text-[13px] leading-relaxed text-office-muted">
        You subscribed to {creator.name} on VantaOrigin. <span className="underline">Unsubscribe</span>
      </p>
    </article>
  );
}

function LinkForm({ onAdd, onCancel }) {
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [problem, setProblem] = useState("");
  const id = useId();

  return (
    <form
      className="mt-3 flex flex-col gap-4 rounded-xl border border-white/15 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!text.trim()) return setProblem("Add the words for the button.");
        if (!safeLink(url)) return setProblem("Use a full link that starts with https://");
        return onAdd({ text: text.trim(), url: url.trim() });
      }}
    >
      <div>
        <label htmlFor={`${id}-text`} className={LABEL}>
          Button text
        </label>
        <input
          id={`${id}-text`}
          className={FIELD}
          placeholder="Read chapter four"
          maxLength={40}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <div>
        <label htmlFor={`${id}-url`} className={LABEL}>
          Link
        </label>
        <input
          id={`${id}-url`}
          className={FIELD}
          placeholder="https://"
          inputMode="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
      </div>
      {problem && (
        <p role="alert" className="font-ui text-sm text-red-400">
          {problem}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" className={PRIMARY}>
          Add button
        </button>
        <button type="button" className={QUIET} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// Things that can go under the message. What has been added shows as
// a line that can be taken off again; what has not shows as a button.
function Extras({ letter, characters, highlights, onChange }) {
  const [open, setOpen] = useState(""); // "character" | "highlight" | "link"

  const added = [
    letter.character && ["character", "Character", letter.character.name],
    letter.highlight && ["highlight", "Highlight", letter.highlight.title],
    letter.button && ["button", "Button", letter.button.text],
  ].filter(Boolean);

  return (
    <div>
      <p className={LABEL}>
        Add below your message <span className="font-normal text-neutral-400">(optional)</span>
      </p>
      {added.length > 0 && (
        <ul className="mt-2 divide-y divide-white/10 border-y border-white/10">
          {added.map(([field, kind, name]) => (
            <li key={field} className="flex items-center gap-3 py-1 font-ui text-sm">
              <span className="w-20 shrink-0 text-neutral-400">{kind}</span>
              <span className="min-w-0 flex-1 truncate text-white">{name}</span>
              <button
                type="button"
                aria-label={`Remove ${kind.toLowerCase()}`}
                className={TEXT}
                onClick={() => onChange({ [field]: null })}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {!letter.character && (
          <button
            type="button"
            className={QUIET}
            aria-expanded={open === "character"}
            onClick={() => setOpen(open === "character" ? "" : "character")}
          >
            Character
          </button>
        )}
        {!letter.highlight && (
          <button
            type="button"
            className={QUIET}
            aria-expanded={open === "highlight"}
            onClick={() => setOpen(open === "highlight" ? "" : "highlight")}
          >
            Highlight
          </button>
        )}
        {!letter.button && (
          <button
            type="button"
            className={QUIET}
            aria-expanded={open === "link"}
            onClick={() => setOpen(open === "link" ? "" : "link")}
          >
            Button
          </button>
        )}
      </div>
      {open === "character" && (
        <div className="mt-3 rounded-xl border border-white/15 p-4">
          <p className={LABEL}>Which character?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {characters.map((character) => (
              <button
                key={character.id}
                type="button"
                className={QUIET}
                onClick={() => {
                  onChange({ character });
                  setOpen("");
                }}
              >
                {character.name}
              </button>
            ))}
            {!characters.length && (
              <p className="font-ui text-sm text-neutral-400">You have no public characters yet.</p>
            )}
          </div>
        </div>
      )}
      {open === "highlight" && (
        <div className="mt-3 rounded-xl border border-white/15 p-4">
          <p className={LABEL}>Which highlight?</p>
          {highlights.length ? (
            <ul className="-mx-2 mt-2 max-h-[300px] overflow-y-auto">
              {highlights.map((highlight) => (
                <li key={highlight.id}>
                  <button
                    type="button"
                    className="flex min-h-[64px] w-full items-center gap-3 rounded-lg p-2 text-left font-ui text-sm font-bold text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
                    onClick={() => {
                      onChange({ highlight });
                      setOpen("");
                    }}
                  >
                    <Portrait name={highlight.title} url={highlight.imageUrl} size="h-12 w-12" />
                    <span className="min-w-0 flex-1 truncate">{highlight.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 font-ui text-sm text-neutral-400">You have no highlights yet.</p>
          )}
        </div>
      )}
      {open === "link" && (
        <LinkForm
          onCancel={() => setOpen("")}
          onAdd={(button) => {
            onChange({ button });
            setOpen("");
          }}
        />
      )}
    </div>
  );
}

function Premium({ allowance, onClose, onInterest }) {
  const [asked, setAsked] = useState(false);
  const [problem, setProblem] = useState("");
  return (
    <Dialog title="Reach more of your readers" onClose={onClose}>
      <table className="mt-5 w-full text-left font-ui text-sm">
        <thead>
          <tr className="text-neutral-400">
            <th className="pb-2 font-normal">
              <span className="sr-only">Limit</span>
            </th>
            <th className="pb-2 pr-5 font-normal">Free</th>
            <th className="pb-2 font-bold text-white">Premium</th>
          </tr>
        </thead>
        <tbody className="text-neutral-300">
          <tr className="border-t border-white/10">
            <th className="py-3 pr-3 font-normal">Emails a month</th>
            <td className="py-3 pr-5">{allowance.free.updates}</td>
            <td className="py-3 font-bold text-white">{allowance.premium.updates}</td>
          </tr>
          <tr className="border-t border-white/10">
            <th className="py-3 pr-3 font-normal">Subscribers per email</th>
            <td className="py-3 pr-5">{allowance.free.reach.toLocaleString()}</td>
            <td className="py-3 font-bold text-white">{allowance.premium.reach.toLocaleString()}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-4 font-ui text-sm text-neutral-400">Premium isn’t open yet.</p>
      {problem && (
        <p role="alert" className="mt-3 font-ui text-sm text-red-400">
          {problem}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          className={PRIMARY}
          disabled={asked}
          onClick={async () => {
            setProblem("");
            try {
              await onInterest();
              setAsked(true);
            } catch (error) {
              setProblem(error.message || "That did not save. Try again.");
            }
          }}
        >
          {asked ? "You’re on the list" : "Tell me when it opens"}
        </button>
        <button type="button" className={QUIET} onClick={onClose}>
          Close
        </button>
      </div>
    </Dialog>
  );
}

// `open` is false until there is a sending service behind this. Writing and
// drafts work either way.
export default function Emails({
  creator,
  characters = [],
  highlights = [],
  updates,
  audience,
  allowance,
  paused,
  open = true,
  actions,
}) {
  const [screen, setScreen] = useState("list"); // "list" | "write" | "check" | "read"
  const [letter, setLetter] = useState(null);
  const [dialog, setDialog] = useState(""); // "premium" | "delete"
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState(null);
  const [asked, setAsked] = useState(false); // Next was pressed with a box empty
  const id = useId();

  const left = Math.max(allowance.limit - allowance.used, 0);
  const reached = Math.min(audience, allowance.reach);
  const missed = audience - reached;
  const noSubject = !letter?.subject.trim();
  const noBody = !letter || isEmpty(letter.body);

  const go = (next, carried = letter) => {
    setScreen(next);
    setLetter(carried);
    kept.current = carried?.id ? print(carried) : "";
    setNote("");
    setProblem("");
    setAsked(false);
    if (next !== "list") setSent(null);
    window.scrollTo?.(0, 0);
  };

  const run = async (name, work) => {
    if (busy) return;
    setBusy(name);
    setProblem("");
    setNote("");
    try {
      await work();
    } catch (error) {
      setProblem(error.message || "That did not work. Try again.");
    } finally {
      setBusy("");
    }
  };

  // Moving on or going back keeps the draft, so there is no save button to
  // forget. Nothing written means nothing to keep.
  const keep = async () => {
    if (noSubject && noBody && !letter.id) return letter;
    // A picture sits in the text as raw data until its upload finishes.
    if (/<img[^>]+src="(data|blob):/i.test(letter.body) && !actions.keepsLocalPictures) {
      throw new Error("Your picture is still uploading. Try again in a moment.");
    }
    const saved = await actions.save(letter);
    return { ...letter, id: saved.id, body: saved.body ?? letter.body };
  };

  // Leaving the page any other way keeps it too. `latest` is what the way
  // out reads, since by then this screen is already going.
  const latest = useRef({});
  latest.current = { letter, busy, writing: screen === "write", save: actions.save };
  const kept = useRef("");
  const print = (of) => of && JSON.stringify([of.subject, of.body, of.character?.id, of.highlight?.id, of.button]);

  useEffect(() => {
    const unsaved = () => {
      const now = latest.current;
      if (!now.writing || now.busy || !now.letter || print(now.letter) === kept.current) return null;
      if (!now.letter.subject.trim() && isEmpty(now.letter.body)) return null;
      return now;
    };
    const warn = (event) => unsaved() && event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      const now = unsaved();
      if (now) Promise.resolve(now.save(now.letter)).catch(() => {});
    };
  }, []);

  const change = (part) => setLetter((now) => ({ ...now, ...part }));

  const next = () => {
    if (noSubject || noBody) {
      setAsked(true);
      if (noSubject) document.getElementById(`${id}-subject`)?.focus();
      return;
    }
    run("save", async () => go("check", await keep()));
  };

  const cannotSend = !open
    ? "Sending isn’t open yet. This one is saved in your drafts."
    : paused
    ? "Sending is paused, so this can’t go out yet. It’s saved in your drafts."
    : !left
      ? `You’ve sent all ${allowance.limit} emails for this month. This one is saved, and you can send it from ${shortDay(allowance.resetsOn)}.`
      : !audience
        ? "You have no subscribers yet. This one is saved in your drafts."
        : "";

  const trouble = problem && (
    <p role="alert" className="mt-4 font-ui text-sm text-red-400">
      {problem}
    </p>
  );

  const premium = dialog === "premium" && (
    <Premium allowance={allowance} onClose={() => setDialog("")} onInterest={actions.premiumInterest} />
  );

  if (screen === "write") {
    return (
      <div className="max-w-[680px]">
        <button
          type="button"
          className={TEXT}
          disabled={Boolean(busy)}
          onClick={() =>
            run("save", async () => {
              await keep();
              go("list", null);
            })
          }
        >
          Back to emails
        </button>
        <h2 className="mt-2 font-ui text-2xl font-bold text-white">Write your email</h2>
        <p className="mt-1 font-ui text-sm text-neutral-400">
          To: <span className="font-bold text-white">{people(reached)}</span>
        </p>

        <div className="mt-6 flex flex-col gap-6">
          <div>
            <label htmlFor={`${id}-subject`} className={LABEL}>
              Subject
            </label>
            <input
              id={`${id}-subject`}
              className={FIELD}
              maxLength={120}
              placeholder="Chapter four is here"
              value={letter.subject}
              aria-invalid={asked && noSubject}
              onChange={(event) => change({ subject: event.target.value })}
            />
            {asked && noSubject && (
              <p role="alert" className="mt-2 font-ui text-sm text-red-400">
                Add a subject.
              </p>
            )}
          </div>

          <div>
            <p className={`${LABEL} mb-2`}>Message</p>
            <Writing
              simple
              label="Message"
              height={420}
              placeholder="What’s happening in your world?"
              value={letter.body}
              onChange={(body) => change({ body })}
              onPicture={actions.picture}
            />
            {asked && noBody && (
              <p role="alert" className="mt-2 font-ui text-sm text-red-400">
                Write a message.
              </p>
            )}
          </div>

          <Extras letter={letter} characters={characters} highlights={highlights} onChange={change} />
        </div>

        {trouble}
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
          <button type="button" className={`${PRIMARY} w-full sm:w-auto`} disabled={Boolean(busy)} onClick={next}>
            Next: check your email
          </button>
          {letter.id && (
            <button type="button" className={TEXT} onClick={() => setDialog("delete")}>
              Delete draft
            </button>
          )}
        </div>

        {dialog === "delete" && (
          <Dialog title="Delete this draft?" onClose={() => !busy && setDialog("")}>
            <p className="mt-3 font-ui text-sm text-neutral-400">You can’t get it back.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                className={PRIMARY}
                disabled={Boolean(busy)}
                onClick={() =>
                  run("delete", async () => {
                    await actions.remove(letter);
                    setDialog("");
                    go("list", null);
                  })
                }
              >
                Delete draft
              </button>
              <button type="button" className={QUIET} onClick={() => setDialog("")}>
                Keep it
              </button>
            </div>
          </Dialog>
        )}
      </div>
    );
  }

  if (screen === "check") {
    return (
      <div className="max-w-[680px]">
        <button type="button" className={TEXT} disabled={Boolean(busy)} onClick={() => go("write")}>
          Back to writing
        </button>
        <h2 className="mt-2 font-ui text-2xl font-bold text-white">Check and send</h2>
        <p className="mt-1 font-ui text-sm text-neutral-400">This is what your subscribers will see.</p>

        <div className="mt-6">
          <Letter letter={letter} creator={creator} />
        </div>

        <div className="mt-6 rounded-2xl border border-white/15 p-5 sm:p-6">
          {cannotSend ? (
            <p className="font-ui text-base leading-relaxed text-white">{cannotSend}</p>
          ) : (
            <>
              <p className="font-ui text-base font-bold text-white">Goes to {people(reached)}</p>
              {missed > 0 && (
                <p className="mt-1 font-ui text-sm leading-relaxed text-neutral-300">
                  You have {audience.toLocaleString()}. {allowance.plan === "free" ? "Free" : "Premium"}{" "}
                  emails reach your first {allowance.reach.toLocaleString()}.
                </p>
              )}
              <p className="mt-1 font-ui text-sm leading-relaxed text-neutral-400">
                You can’t undo this. You’ll have {emails(left - 1)} left this month.
              </p>
            </>
          )}
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            {!cannotSend && (
              <button
                type="button"
                className={PRIMARY}
                disabled={Boolean(busy)}
                onClick={() =>
                  run("send", async () => {
                    const result = await actions.send(letter);
                    const subject = letter.subject;
                    go("list", null);
                    setSent({ subject, count: result.count });
                  })
                }
              >
                {busy === "send" ? "Sending…" : `Send to ${people(reached)}`}
              </button>
            )}
            {open && (
              <button
                type="button"
                className={QUIET}
                disabled={Boolean(busy)}
                onClick={() =>
                  run("test", async () => {
                    await actions.test(letter);
                    setNote("Sent. Check your own inbox.");
                  })
                }
              >
                {busy === "test" ? "Sending…" : "Send only to me first"}
              </button>
            )}
          </div>
          {allowance.plan === "free" && (missed > 0 || !left) && !paused && open && (
            <button type="button" className={`${TEXT} mt-2 underline`} onClick={() => setDialog("premium")}>
              See Premium
            </button>
          )}
          <p role="status" className="mt-2 font-ui text-sm text-emerald-400">
            {note}
          </p>
          {trouble}
        </div>
        {premium}
      </div>
    );
  }

  if (screen === "read") {
    return (
      <div className="max-w-[680px]">
        <button type="button" className={TEXT} onClick={() => go("list", null)}>
          Back to emails
        </button>
        <p className="mb-5 mt-2 font-ui text-base text-neutral-300">
          {letter.status === "sending"
            ? `On its way to ${people(letter.count)}`
            : `Sent ${shortDay(letter.sentAt)} to ${people(letter.count)}`}
        </p>
        <Letter letter={letter} creator={creator} />
        <button
          type="button"
          className={`${QUIET} mt-6`}
          onClick={() =>
            go("write", {
              ...letter,
              id: null,
              status: "draft",
              sentAt: null,
              // As it is today, since that is what will be sent. Gone if it was deleted.
              highlight: highlights.find((one) => one.id === letter.highlight?.id) ?? null,
            })
          }
        >
          Write a new one from this
        </button>
      </div>
    );
  }

  const drafts = updates.filter((row) => row.status === "draft");
  const gone = updates.filter((row) => row.status !== "draft");

  return (
    <div>
      {sent && (
        <div role="status" className="mb-8 rounded-2xl bg-white p-6">
          <p className="font-ui text-xl font-bold text-office-ink">Your email is on its way</p>
          <p className="mt-1 break-words font-ui text-base text-office-body">
            “{sent.subject}” is going to {people(sent.count)}.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-ui text-2xl font-bold text-white">Email your subscribers</h2>
          <p className="mt-1 font-ui text-sm leading-relaxed text-neutral-400">
            {!open
              ? "Sending opens soon. Write now and keep it in your drafts."
              : left
              ? `You can send ${left}${left < allowance.limit ? " more" : ""} ${left === 1 ? "email" : "emails"} this month.`
              : `You’ve sent all ${allowance.limit} emails for this month. You get more on ${shortDay(allowance.resetsOn)}.`}
          </p>
        </div>
        <button type="button" className={`${PRIMARY} shrink-0`} onClick={() => go("write", blank())}>
          Write an email
        </button>
      </div>

      {allowance.plan === "free" && !paused && (
        <button type="button" className={`${TEXT} mt-1 underline`} onClick={() => setDialog("premium")}>
          Send more with Premium
        </button>
      )}

      {paused && (
        <div role="alert" className="mt-6 rounded-xl border border-white/20 p-5">
          <p className="font-ui text-base font-bold text-white">Sending is paused</p>
          <p className="mt-1 font-ui text-sm leading-relaxed text-neutral-300">
            Too many of your last emails bounced or were marked as spam. You can still write drafts.{" "}
            <a href="/contact" className="font-bold text-white underline underline-offset-4">
              Contact us
            </a>
          </p>
        </div>
      )}

      {[
        ["Drafts", drafts, "write"],
        ["Sent", gone, "read"],
      ].map(
        ([label, rows, where]) =>
          rows.length > 0 && (
            <section key={label} className="mt-9">
              <h3 className="font-ui text-base font-bold text-white">{label}</h3>
              <ul className="mt-2 divide-y divide-white/10 border-y border-white/10">
                {rows.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() => go(where, { ...blank(), ...row })}
                      className="flex min-h-[64px] w-full items-center justify-between gap-4 py-4 text-left hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                    >
                      <span className="min-w-0">
                        <span className="block break-words font-ui text-base font-bold text-white">
                          {row.subject || "No subject yet"}
                        </span>
                        <span className="mt-0.5 block font-ui text-sm text-neutral-400">
                          {row.status === "draft"
                            ? `Last edited ${shortDay(row.updatedAt)}`
                            : row.status === "sending"
                              ? `On its way to ${people(row.count)}`
                              : `Sent ${shortDay(row.sentAt)} to ${people(row.count)}`}
                        </span>
                      </span>
                      <span className="shrink-0 font-ui text-sm font-bold text-neutral-300">
                        {row.status === "draft" ? "Edit" : "View"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
      )}
      {premium}
    </div>
  );
}
