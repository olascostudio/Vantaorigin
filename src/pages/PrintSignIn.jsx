// The print partner's own way in.
//
// A shop accepts an invitation, chooses a username and a password, and from
// then on has exactly one thing it wants: its job queue. Sending it to the
// general sign-in screen was wrong twice over. That screen is written for
// creators, down to the artwork and the sentence about keeping your creative
// hub up to date, and when it is finished it puts everybody in the creators
// hub. A print shop that signed in there was told, in effect, that it had
// joined something it had not joined.
//
// So this is a separate door at /printers, in the portal's own clothes, and
// it ends where the shop was going. It is the same account underneath, and
// the same POST /auth/signin: what differs is who the page is addressed to
// and where it lets out.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../data/AuthContext.jsx";
import { loadMyPrinter } from "../data/printer";
import { usePrivatePage } from "../data/pageMeta";
import logoMark from "../assets/landing/hero/logo-mark.svg";

const FIELD =
  "w-full box-border min-h-[48px] rounded-xl border border-studio-edge bg-studio-card px-4 py-3 font-ui text-base text-studio-ink outline-none placeholder:text-studio-muted focus:border-studio-brand focus:ring-2 focus:ring-[#a855f7]/40";
const LABEL = "block font-ui text-sm font-bold text-studio-ink mb-1.5";

// Signed in, but on an account with no shop behind it. Worth its own words:
// the password was right, so "incorrect" would send somebody hunting for a
// mistake they did not make.
const NOT_A_PRINTER =
  "You are signed in, but this account does not print for us. If you were sent an invitation, open that link first. If your shop has applied and not heard back, we are still reading it.";

export default function PrintSignIn() {
  const navigate = useNavigate();
  const { signIn, user, loading } = useAuth();

  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  // Never a search result: the portal is not a public page and neither is
  // the door to it.
  usePrivatePage();

  // Whether this account prints for us is the API's answer, not something
  // the sign-in reply says, so it is a second call either way.
  const intoThePortal = async () => {
    try {
      await loadMyPrinter();
    } catch (error) {
      if (error.status === 404) {
        setProblem(NOT_A_PRINTER);
        setBusy(false);
        return;
      }
      // Anything else is our problem, not theirs, and the portal says so
      // better than this page can.
    }
    navigate("/print", { replace: true });
  };

  // Already signed in and came here anyway: do not make them type what the
  // browser already proved.
  useEffect(() => {
    if (!loading && user) intoThePortal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user]);

  const send = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem("");

    try {
      await signIn({ email: account.trim(), password });
      await intoThePortal();
    } catch (error) {
      // The API says the same thing for a name nobody holds and a password
      // that is wrong, and so does this.
      setProblem(error.message || "That did not go through.");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-studio-paper">
      <main className="mx-auto w-full max-w-[460px] px-5 py-16 sm:py-24">
        <Link to="/" className="flex items-center gap-2.5" aria-label="VantaOrigin home">
          <img src={logoMark} alt="" className="h-7 w-auto" aria-hidden="true" />
          <span className="font-ui text-base font-bold text-studio-ink">
            VantaOrigin <span className="text-studio-muted">for printers</span>
          </span>
        </Link>

        <h1 className="mt-10 font-ui text-2xl font-bold text-studio-ink sm:text-[28px]">
          Sign in to your print dashboard
        </h1>
        <p className="mt-2 font-ui text-base leading-relaxed text-studio-body">
          Use the username and password you chose when you accepted your invitation. Your
          email address works too.
        </p>

        <form onSubmit={send} className="mt-8">
          {/* Reserved whether or not it is filled, so the form does not jump
              the moment something goes wrong. */}
          <p
            className="min-h-[24px] font-ui text-sm leading-relaxed text-[#b4254f]"
            role={problem ? "alert" : undefined}
          >
            {problem}
          </p>

          <div className="mt-2 flex flex-col gap-4">
            <div>
              <label className={LABEL} htmlFor="account">
                Username or email address
              </label>
              <input
                id="account"
                name="account"
                className={FIELD}
                required
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="@yourshop"
                value={account}
                onChange={(event) => setAccount(event.target.value)}
              />
            </div>

            <div>
              <label className={LABEL} htmlFor="password">
                Password
              </label>
              <input
                id="password"
                name="password"
                className={FIELD}
                required
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mt-6 min-h-[48px] w-full rounded-xl bg-studio-brand px-6 font-ui text-base font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="mt-8 flex flex-col gap-2.5 border-t border-studio-line pt-6">
          <Link
            to="/forgot-password"
            className="font-ui text-sm font-bold text-studio-brand hover:underline"
          >
            Forgotten your password?
          </Link>
          {/* It sends a code to the address, so somebody who remembers only
              their username needs telling which one. */}
          <p className="font-ui text-xs leading-relaxed text-studio-muted">
            The code goes to the email address your application was sent from.
          </p>
          <p className="mt-2 font-ui text-sm text-studio-body">
            Not a print partner yet?{" "}
            <Link to="/print/apply" className="font-bold text-studio-brand hover:underline">
              Apply to print for us
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
