// Creator Studio is open to every account.
//
// It was invitation only while it was half built. It is not any more: every
// account gets a row, and the four places an account can come into being
// all put one there. The gate stays, because open by default is a decision
// rather than the absence of one, and taking one person's row away still
// shuts the door on them. So this still asks.
//
// The answer comes from the server. A flag in the browser would be a
// suggestion, and the API refuses the same way regardless, so this only
// decides what to draw.
//
// Three answers, not two. "No" and "I could not ask" used to collapse into
// the same thing, so a network blip, a cold start or a 500 showed a real
// member the not found page with no way back. That was survivable while
// the only way in was the admin bar. It is the front door now: the footer
// and the hub both point here, so the difference has to be drawn.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { amIInStudio } from "../data/studio";

export default function RequireStudio({ children }) {
  // "asking", "in", "out", or "unreachable".
  const [answer, setAnswer] = useState("asking");
  const [tries, setTries] = useState(0);

  const askAgain = useCallback(() => {
    setAnswer("asking");
    setTries((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    amIInStudio()
      .then((said) => !cancelled && setAnswer(said.studio ? "in" : "out"))
      // GET /me/studio answers 200 with studio:false for somebody who does
      // not have it, so a thrown error never means "no". It means the
      // question did not get through.
      .catch(() => !cancelled && setAnswer("unreachable"));
    return () => {
      cancelled = true;
    };
  }, [tries]);

  // Nothing while we do not know. Flashing the page and then taking it away
  // is worse than a moment of nothing, and flashing "not found" at somebody
  // who does have access is worse again.
  if (answer === "asking") return <div className="min-h-screen bg-background" />;

  if (answer === "unreachable") {
    return (
      <div className="min-h-screen bg-background">
        <main className="mx-auto max-w-[560px] px-5 py-24 text-center">
          <h1 className="font-ui text-2xl font-bold text-white">We could not check your access</h1>
          <p className="mt-3 font-ui text-base leading-relaxed text-neutral-300">
            Something went wrong reaching VantaOrigin, so this is not a no. Try again in a moment.
          </p>
          <button
            type="button"
            onClick={askAgain}
            className="mt-6 inline-flex min-h-[44px] items-center rounded-full border border-white/25 px-6 font-ui text-base font-bold text-white transition hover:bg-white/10"
          >
            Try again
          </button>
          <div>
            <Link to="/creators-hub" className="mt-6 inline-block font-ui text-base text-[#4ea1ff]">
              Back to your hub
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (answer === "out") {
    return (
      <div className="min-h-screen bg-background">
        <main className="mx-auto max-w-[560px] px-5 py-24 text-center">
          <h1 className="font-ui text-2xl font-bold text-white">Page not found</h1>
          <p className="mt-3 font-ui text-base leading-relaxed text-neutral-300">
            This account does not have Creator Studio. If you are signed in on another account,
            this may be the wrong one.
          </p>
          <Link to="/creators-hub" className="mt-6 inline-block font-ui text-base text-[#4ea1ff]">
            Back to your hub
          </Link>
        </main>
      </div>
    );
  }

  return children;
}
