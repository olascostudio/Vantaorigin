import { Component, Suspense, lazy, useState } from "react";

// The rich text editor, with a way through when it does not arrive.
//
// The editor is about a megabyte and a half and is fetched the first time a
// writing screen opens. That download can fail: a slow connection, a blocked
// script, a bad moment. Before this, a failure left an empty bordered box on
// screen and said nothing at all, which looks exactly like a broken page and
// leaves no way to write.
//
// So two things. The plain HTML box is always one click away, whether or not
// the editor is working, because somebody with their article already written
// as HTML should not have to go through a toolbar to paste it. And if the
// editor does fail to load, this falls back to that box and says why, rather
// than leaving a hole.
const RichText = lazy(() => import("./RichText.jsx"));

class Rescue extends Component {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  componentDidCatch(error) {
    this.props.onBroken?.(error);
  }

  render() {
    return this.state.broken ? null : this.props.children;
  }
}

const tab = (on, light) => {
  const colours = light
    ? on
      ? "bg-[#1b2233] text-white"
      : "bg-[#f1f2f5] text-[#1b2233] hover:bg-[#e6e8ec]"
    : on
      ? "bg-white text-black"
      : "bg-white/10 text-neutral-300 hover:text-white";
  return `rounded-full px-4 py-1.5 font-ui text-sm transition-colors ${colours}`;
};

export default function Writing({
  value,
  onChange,
  folder = "blog",
  height = 560,
  placeholder = "Start writing…",
  // For creators: the same editor with fewer buttons and no HTML box, since
  // somebody writing to their readers has no reason to meet either.
  simple = false,
  // For the white admin pages.
  light = false,
  onPicture,
  label,
}) {
  const [wanted, setWanted] = useState("rich");
  const [broken, setBroken] = useState(false);

  // A failed editor is not a choice, so it overrides whatever was picked.
  const showing = broken ? "html" : wanted;

  if (simple && broken) {
    return (
      <div role="alert" className="rounded-xl border border-white/20 p-5">
        <p className="font-ui text-base font-bold text-white">The editor didn’t load</p>
        <p className="mt-1 font-ui text-sm leading-relaxed text-neutral-300">
          Go back to save your draft, then reload the page.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className={`mb-2 items-center gap-2 ${simple ? "hidden" : "flex"}`}>
        <button
          type="button"
          onClick={() => setWanted("rich")}
          aria-pressed={showing === "rich"}
          disabled={broken}
          className={`${tab(showing === "rich", light)} disabled:opacity-40`}
        >
          Write
        </button>
        <button
          type="button"
          onClick={() => setWanted("html")}
          aria-pressed={showing === "html"}
          className={tab(showing === "html", light)}
        >
          Paste HTML
        </button>
      </div>

      {broken && (
        <p role="alert" className={`mb-2 font-ui text-sm ${light ? "text-[#9b1c44]" : "text-[#ffb4c4]"}`}>
          The editor would not load, so here is the plain box instead. Your writing is safe;
          paste or type HTML and save as normal. Reloading the page often fixes the editor.
        </p>
      )}

      {showing === "html" ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          spellCheck={false}
          style={{ height }}
          placeholder="<h2>A heading</h2>&#10;<p>And a paragraph under it.</p>"
          aria-label="The article, as HTML"
          className={`w-full resize-y rounded-xl border p-4 font-mono text-[13px] leading-relaxed focus:border-primary focus:outline-none ${
            light
              ? "border-[#e6e8ec] bg-white text-[#1b2233]"
              : "border-white/15 bg-[#0b0f18] text-neutral-200"
          }`}
        />
      ) : (
        <Rescue onBroken={() => setBroken(true)}>
          <Suspense
            fallback={
              <div
                className="flex flex-col items-center justify-center gap-2 text-center"
                style={{ height }}
              >
                <p className={`font-ui text-base ${light ? "text-[#1b2233]" : "text-white"}`}>Getting the editor ready…</p>
                <p className={`font-ui text-sm ${light ? "text-[#677181]" : "text-neutral-400"}`}>
                  {simple
                    ? "This can take a moment the first time."
                    : "It is a large download the first time. Paste HTML works straight away."}
                </p>
              </div>
            }
          >
            <RichText
              value={value}
              onChange={onChange}
              folder={folder}
              height={height}
              placeholder={placeholder}
              simple={simple}
              light={light}
              onPicture={onPicture}
              label={label}
            />
          </Suspense>
        </Rescue>
      )}
    </div>
  );
}
