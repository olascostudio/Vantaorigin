import { useId, useState } from "react";
import { readLink } from "../../data/exploreLink";

// The link off a character to the rest of the story. The words are the same
// for everybody, because it may be a comic, a game or a series; the domain
// underneath is what tells a reader where they are going.

const PLATE =
  "flex min-h-[60px] w-full items-center justify-between gap-5 bg-white px-[18px] py-2.5 text-left text-[#1b2233] shadow-[-5px_5px_0_0_#fc187b] sm:w-fit sm:min-w-[280px] sm:max-w-[440px]";

function PlateWords({ host }) {
  return (
    <>
      <span className="min-w-0">
        <span className="block font-ui text-lg font-extrabold leading-tight">Explore more</span>{" "}
        <span className="block break-words font-ui text-sm text-[#4a546b] [overflow-wrap:anywhere]">
          on {host}
        </span>
      </span>
      <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
        <path d="M7 17 17 7M9 7h8v8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </>
  );
}

// What a reader sees. Nothing at all when there is no link.
export function ExploreButton({ link, className = "" }) {
  const { url, host } = readLink(link);
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow ugc"
      className={`${PLATE} transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6b8ff5] motion-reduce:transition-none ${className}`}
    >
      <PlateWords host={host} />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

// The edit page draws itself twice, once for phones and once for desktops,
// and hides one. What is being typed lives here, above both, so turning a
// tablet on its side does not throw it away.
export function useExploreLink(link, onSave) {
  const [draft, setDraft] = useState(null); // null: not being edited
  const [error, setError] = useState("");
  const [removed, setRemoved] = useState("");
  // Set once somebody has used it, so focus goes back to the button they
  // came from, and is never taken when the page first opens.
  const [used, setUsed] = useState(false);

  return {
    link,
    draft,
    error,
    removed,
    used,
    open: () => {
      setDraft(link || "");
      setError("");
      setRemoved("");
      setUsed(true);
    },
    type: (text) => {
      setDraft(text);
      setError("");
    },
    cancel: () => setDraft(null),
    save: () => {
      const read = readLink(draft);
      if (read.error) {
        setError(read.error);
        return;
      }
      setDraft(null);
      onSave(read.url);
    },
    remove: () => {
      setRemoved(link);
      onSave(null);
    },
    undo: () => {
      onSave(removed);
      setRemoved("");
    },
  };
}

const QUIET =
  "min-h-11 rounded-lg px-4 font-ui text-sm font-bold hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6b8ff5]";

export function ExploreLinkEditor({ editor, className = "" }) {
  const id = useId();
  const { link, draft, error, removed, used } = editor;

  if (draft !== null) {
    const preview = readLink(draft);
    return (
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          editor.save();
        }}
        className={`w-full max-w-[640px] rounded-xl border border-white/20 bg-[#1b2233] p-4 text-left sm:p-5 ${className}`}
      >
        <label htmlFor={id} className="block font-ui text-base font-bold text-white">
          Where can people find more?
        </label>
        <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row">
          <input
            id={id}
            type="url"
            inputMode="url"
            autoComplete="off"
            autoFocus
            value={draft}
            placeholder="https://yoursite.com/your-story"
            onChange={(event) => editor.type(event.target.value)}
            onKeyDown={(event) => event.key === "Escape" && editor.cancel()}
            aria-invalid={Boolean(error)}
            aria-describedby={`${id}-help`}
            className={`h-12 w-full min-w-0 shrink-0 rounded-lg sm:w-auto sm:flex-1 bg-[#2b3547] px-3.5 font-ui text-base text-white outline-none ring-1 placeholder:text-[#a3adc2] focus:ring-2 focus:ring-[#6b8ff5] ${
              error ? "ring-[#ffb4c4]" : "ring-white/25"
            }`}
          />
          <div className="flex gap-1">
            <button
              type="submit"
              className="h-12 flex-1 whitespace-nowrap rounded-lg bg-white px-5 font-ui text-sm font-bold text-[#1b2233] hover:bg-neutral-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6b8ff5] sm:flex-none"
            >
              Save link
            </button>
            <button type="button" onClick={editor.cancel} className={`${QUIET} text-white`}>
              Cancel
            </button>
          </div>
        </div>
        <p
          id={`${id}-help`}
          role="status"
          className={`mt-2 font-ui text-sm ${error ? "text-[#ffb4c4]" : "text-[#c3cadd]"}`}
        >
          {error || "Your comic, game, series or shop. It opens in a new tab."}
        </p>
        {preview.host && (
          <div className="mt-4">
            <p className="font-ui text-sm text-[#c3cadd]">What people will see</p>
            <div className={`${PLATE} mb-1 mt-2`}>
              <PlateWords host={preview.host} />
            </div>
          </div>
        )}
      </form>
    );
  }

  if (link) {
    return (
      <div className={`flex w-full flex-col gap-x-4 gap-y-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center ${className}`}>
        <ExploreButton link={link} />
        <div className="flex justify-center gap-1">
          <button type="button" autoFocus={used} onClick={editor.open} aria-label="Change the link" className={`${QUIET} bg-[#2b3547] text-white`}>
            Change
          </button>
          <button type="button" onClick={editor.remove} aria-label="Remove the link" className={`${QUIET} text-[#ffb4c4]`}>
            Remove
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full sm:w-fit ${className}`}>
      <button
        type="button"
        autoFocus={used}
        onClick={editor.open}
        className="flex min-h-[60px] w-full items-center gap-3.5 border-2 border-dashed border-[#8d96b0] bg-[#222b3c] px-[18px] py-2.5 text-left text-white hover:border-white focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6b8ff5] sm:w-fit sm:min-w-[280px]"
      >
        <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
        </svg>
        <span>
          <span className="block font-ui text-base font-bold leading-tight">Add a link</span>{" "}
          <span className="mt-0.5 block font-ui text-sm text-[#c3cadd]">Your comic, game, series or shop</span>
        </span>
      </button>
      {removed && (
        <p role="status" className="mt-1 text-left font-ui text-sm text-white">
          Link removed.
          <button type="button" onClick={editor.undo} className={`${QUIET} !px-2 text-[#a9c0ff] underline`}>
            Undo
          </button>
        </p>
      )}
    </div>
  );
}
