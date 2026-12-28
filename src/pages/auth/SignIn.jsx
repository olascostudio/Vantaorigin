import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../data/AuthContext.jsx";
import {
  AuthShell,
  Checkbox,
  FIELD,
  GRADIENT,
  OrDivider,
  PILL,
  PasswordField,
  SocialButtons,
} from "./authUi";
import { usePrivatePage } from "../../data/pageMeta";

function ErrorMark() {
  return (
    <span
      aria-hidden="true"
      className="absolute left-full ml-8 top-1/2 hidden size-6 lg:flex -translate-y-1/2 items-center justify-center rounded-full bg-[#f2415f] font-ui text-sm font-bold text-white"
    >
      !
    </span>
  );
}

export default function SignIn() {
  // Never a search result: see usePrivatePage.
  usePrivatePage();
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, user, loading } = useAuth();
  const [remember, setRemember] = useState(true);
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  // A Google sign-in that could not be finished sends the reason back here.
  const googleProblem = new URLSearchParams(location.search).get("error");

  // Where to go afterwards. RequireAuth puts it in router state; the two
  // invitation pages navigate after a POST and can only put it in the
  // query.
  //
  // One slash, then something that is neither a slash nor a backslash. Both
  // of those begin an authority rather than a path, because a browser reads
  // a backslash as a slash: "//evil.test" and "/\evil.test" each parse to
  // https://evil.test/. Refusing only the first was the earlier mistake.
  //
  // Nobody could have been sent off the site either way, because pushState
  // will not change origin and throws instead, and the Google button hands
  // this to the API, which has always had the rule below. What a crafted
  // link did manage was to sign somebody in and then throw on the way to
  // nowhere, which is reason enough to spell it properly.
  //
  // The same rule as safeNext in api/src/routes/google.js, deliberately: it
  // is the same value, and it travels there when they use Google.
  const asked = new URLSearchParams(location.search).get("next");
  const next = typeof asked === "string" && /^\/[^/\\]/.test(asked) ? asked : null;
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(googleProblem || "");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setMessage("");
    setBusy(true);
    try {
      await signIn({ email: account.trim(), password });
      // back to wherever they were headed before being asked to sign in
      navigate(location.state?.from || next || "/creators-hub", { replace: true });
    } catch (problem) {
      // The API answers the same way for an address nobody holds, a
      // username nobody holds and a wrong password, so accounts cannot be
      // discovered from this form.
      setError("password");
      setMessage(problem.message);
    } finally {
      setBusy(false);
    }
  };

  // Already signed in: the form would only ask for what the browser has
  // proved. Not while submitting, which does its own navigating.
  if (!loading && user && !busy) {
    return <Navigate to={location.state?.from || next || "/creators-hub"} replace />;
  }

  return (
    <AuthShell>
      <h1 className="mt-[34px] text-center font-ui text-[32px] font-bold leading-[1.2] text-white sm:text-[40px]">
        Welcome back to your world, creator
      </h1>
      <p className="mt-[38px] text-center font-ui text-lg leading-[27px] text-[#f5f5f5] sm:text-[22px]">
        Continue building where you paused.
      </p>

      <form className="mt-[67px] flex flex-col items-center" onSubmit={submit} noValidate>
        <div className="flex w-full max-w-[328px] flex-col gap-[21px]">
          <div>
            <p className="mb-2 h-6 font-ui text-base text-white" role={error ? "alert" : undefined}>
              {message}
            </p>
            <div className="relative">
              <input
                className={FIELD}
                type="text"
                name="account"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={account}
                onChange={(event) => setAccount(event.target.value)}
                placeholder="Email address or username"
                aria-label="Email address or username"
                aria-invalid={error === "account"}
                required
              />
              {error === "account" && <ErrorMark />}
            </div>
          </div>

          <div className="relative">
            <PasswordField
              name="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={error === "password"}
              required
            />
            {error === "password" && <ErrorMark />}
          </div>
        </div>

        <div className="mt-[22px]">
          <Checkbox checked={remember} onChange={setRemember} label="Remember me" />
        </div>

        <button
          type="submit"
          disabled={busy}
          className={`${PILL} mt-[25px] h-16 w-full max-w-[326px] ${GRADIENT} disabled:cursor-not-allowed disabled:opacity-50`}
        >
          {busy ? "Logging in…" : "Log in"}
        </button>

        <p className="mt-4 font-ui text-base text-white">
          New here?{" "}
          <Link to="/signup" className="font-bold text-primary hover:underline">
            Create an account
          </Link>
        </p>

        <div className="mt-[21px]">
          <OrDivider />
        </div>

        <div className="mt-[24px] flex w-full flex-col items-center gap-[25px]">
          {/* Google comes back through the API, so where to land afterwards
              has to travel with the link rather than in router state. */}
          <SocialButtons label="Login" next={next || "/creators-hub"} />
        </div>

        <p className="mt-[30px] max-w-[330px] text-center font-ui text-base text-[#f5f5f5]">
          By joining you agree to the{" "}
          <Link to="/terms" className="font-bold text-primary hover:underline">
            codes
          </Link>{" "}
          of the universes.
        </p>
      </form>

      <Link
        to="/forgot-password"
        className="mt-auto pt-[100px] text-center font-ui text-base text-white hover:underline"
      >
        Forgot <span className="font-bold text-primary">Password?</span>
      </Link>
    </AuthShell>
  );
}
