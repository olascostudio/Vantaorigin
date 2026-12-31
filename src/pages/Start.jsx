import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../data/AuthContext.jsx";
import { usePageMeta } from "../data/pageMeta";
import { Checkbox, FIELD, GoogleButton, OrDivider, PasswordField, TermsNote } from "./auth/authUi";
import logoMark from "../assets/landing/hero/logo-mark.svg";
import logoWordmark from "../assets/landing/hero/logo-wordmark.svg";

// Where ads land.
//
// Nothing to read first: somebody names their character, watches the card
// take it, and the account form is the way to keep it. The name follows them
// through to the real character form.
//
// No artwork on purpose. This page is paid advertising, and the art on the
// rest of the site belongs to the people who drew it.

const NAME_LIMIT = 40;

const CARD_COLOURS = ["#6a28a8", "#b91c1c", "#1d4ed8", "#15803d", "#92400e", "#51207f"];

// The same name always gets the same colour.
const colourOf = (name) =>
  CARD_COLOURS[[...name].reduce((sum, letter) => sum + letter.codePointAt(0), 0) % CARD_COLOURS.length];

const nextFor = (name) =>
  `/creators-hub/character/new${name ? `?name=${encodeURIComponent(name)}` : ""}`;

// Google refuses to sign anybody in from the browser inside another app,
// which is where most people tapping an ad will be. No button beats one that
// ends in an error.
const insideAnApp = () =>
  /FBAN|FBAV|FB_IAB|Instagram|musical_ly|Bytedance|TikTok|Snapchat|Twitter|Pinterest|; wv\)|\bLine\//i.test(
    navigator.userAgent
  );

// One long word has to break rather than push the page off a phone.
const BREAKS = "[overflow-wrap:anywhere]";

// The box is blue once it has something in it, so being in it needs its own
// sign.
const BOX = `${FIELD} focus:ring-2 focus:ring-white`;

const BUTTON =
  "flex min-h-[60px] w-full items-center justify-center px-6 py-3 text-center font-ui text-lg font-bold text-white transition-transform hover:-translate-y-0.5 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60";

function NameCard({ name }) {
  const size =
    name.length > 22 ? "text-2xl" : name.length > 12 ? "text-[32px]" : "text-[44px] sm:text-[52px]";
  return (
    <div
      aria-hidden="true"
      data-testid="name-card"
      style={name ? { backgroundColor: colourOf(name) } : undefined}
      className={`relative flex aspect-[4/3] w-full flex-col justify-end overflow-hidden rounded-[28px] p-6 transition-colors duration-300 motion-reduce:transition-none sm:aspect-[5/6] sm:max-w-[340px] sm:p-7 lg:max-w-[280px] ${
        name ? "" : "border-2 border-dashed border-white/30"
      }`}
    >
      <span
        className={`absolute -top-8 right-2 select-none font-display text-[230px] leading-none sm:-top-10 sm:text-[330px] ${
          name ? "text-white/20" : "text-white/10"
        }`}
      >
        {name ? [...name][0].toUpperCase() : "?"}
      </span>
      <img src={logoMark} alt="" className="absolute left-6 top-6 h-7 w-auto sm:left-7 sm:top-7" />
      <span
        className={`relative ${BREAKS} font-display leading-[1.05] ${size} ${name ? "text-white" : "text-white/50"}`}
      >
        {name || "No name yet"}
      </span>
    </div>
  );
}

function JoinForm({ name, usernameRef }) {
  const navigate = useNavigate();
  const { signUp } = useAuth();
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [agreed, setAgreed] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await signUp(form);
      navigate("/signup/verify", {
        state: {
          devCode: result.devCode,
          emailSent: result.emailSent !== false,
          next: nextFor(name),
        },
      });
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col items-center gap-4">
      <input
        ref={usernameRef}
        className={BOX}
        type="text"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        value={form.username}
        onChange={set("username")}
        placeholder="Your username"
        aria-label="Your username"
        minLength={3}
        maxLength={30}
        required
      />
      <input
        className={BOX}
        type="email"
        name="email"
        autoComplete="email"
        value={form.email}
        onChange={set("email")}
        placeholder="Email address"
        aria-label="Email address"
        required
      />
      <div className="w-full">
        <PasswordField
          name="password"
          autoComplete="new-password"
          placeholder="Password, 8 or more"
          value={form.password}
          onChange={set("password")}
          minLength={8}
          required
        />
      </div>
      <Checkbox
        checked={agreed}
        onChange={setAgreed}
        label="I am 18 plus and agree to VantaOrigin's Terms of Service."
      />
      {error && (
        <p role="alert" className="text-center font-ui text-base text-[#f2415f]">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy || !agreed} className={`${BUTTON} bg-secondary`}>
        <span className={`line-clamp-2 ${BREAKS}`}>
          {busy ? "Opening the door…" : name ? `Create ${name}’s page` : "Create their page"}
        </span>
      </button>

      {!insideAnApp() && (
        <>
          <OrDivider />
          <GoogleButton label="Sign up" next={nextFor(name)} />
        </>
      )}
      <TermsNote />
    </form>
  );
}

export default function Start() {
  // Not for search results: it says what the front page says, to people who
  // came from an ad.
  usePageMeta({
    title: "Who’s been living in your head? | VantaOrigin",
    description: "Give your character a page of their own, and one link to share.",
    canonicalPath: "/start",
    noindex: true,
  });
  const user = useAuth()?.user;
  const [typed, setTyped] = useState("");
  const name = typed.trim();
  const usernameRef = useRef(null);
  const formRef = useRef(null);

  const onward = (event) => {
    event.preventDefault();
    formRef.current?.scrollIntoView?.({ block: "start" });
    usernameRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className="min-h-svh bg-auth-bg">
      <header className="mx-auto flex max-w-[1120px] items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" aria-label="VantaOrigin home" className="flex items-center gap-3">
          <img src={logoMark} alt="" className="h-[30px] w-auto" />
          <img src={logoWordmark} alt="" className="h-[18px] w-auto" />
        </Link>
        {!user && (
          <Link to="/signin" className="py-2 font-ui text-base font-semibold text-white hover:underline">
            Log in
          </Link>
        )}
      </header>

      <main className="mx-auto grid max-w-[1120px] grid-cols-[minmax(0,1fr)] gap-12 px-5 pb-16 pt-4 sm:px-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-20 lg:pt-10">
        <div>
          <h1 className="max-w-[620px] font-display text-[42px] leading-[1.05] text-white sm:text-[64px]">
            Who’s been living in your head?
          </h1>

          <form onSubmit={onward} className="mt-7 max-w-[560px]">
            <label htmlFor="character-name" className="font-ui text-lg text-neutral-200">
              Give them a name.
            </label>
            <input
              id="character-name"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              maxLength={NAME_LIMIT}
              autoComplete="off"
              enterKeyHint="next"
              className={`${BOX} mt-3 text-xl`}
            />
            <div className="mt-6">
              <NameCard name={name} />
            </div>
            {!user && (
              <button type="submit" className={`${BUTTON} mt-6 bg-secondary lg:hidden`}>
                Bring them to life
              </button>
            )}
          </form>
        </div>

        <section
          ref={formRef}
          aria-labelledby="keep-them"
          className="scroll-mt-6 lg:pt-3"
        >
          <h2 id="keep-them" className={`${BREAKS} font-ui text-[28px] font-bold leading-tight text-white`}>
            {name ? `${name} needs a home` : "They need a home"}
          </h2>
          <p className="mb-6 mt-2 font-ui text-lg text-neutral-300">
            Their own page, and one link to share it. Free.
          </p>
          {user ? (
            <Link to={nextFor(name)} className={`${BUTTON} bg-secondary`}>
              <span className={`line-clamp-2 ${BREAKS}`}>
                {name ? `Create ${name}’s page` : "Create their page"}
              </span>
            </Link>
          ) : (
            <JoinForm name={name} usernameRef={usernameRef} />
          )}
        </section>
      </main>

      <section className="border-t border-white/10">
        <ul className="mx-auto grid max-w-[1120px] gap-8 px-5 py-14 font-ui sm:px-8 md:grid-cols-3">
          {[
            ["One link", "Put it in your bio. Everyone meets them in the same place."],
            ["Readers who stay", "They subscribe. You write to them, straight to their inbox."],
            ["A whole cast", "Heroes, villains, the one who dies in chapter three."],
          ].map(([title, line]) => (
            <li key={title}>
              <h3 className="text-xl font-bold text-white">{title}</h3>
              <p className="mt-2 max-w-[320px] text-lg leading-snug text-neutral-300">{line}</p>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mx-auto flex max-w-[1120px] flex-wrap gap-x-6 gap-y-2 px-5 pb-10 font-ui text-base text-neutral-300 sm:px-8">
        {[["Terms", "/terms"], ["Privacy", "/privacy"], ["Contact", "/contact"]].map(([word, to]) => (
          <Link key={to} to={to} className="py-1 hover:text-white hover:underline">
            {word}
          </Link>
        ))}
      </footer>
    </div>
  );
}
