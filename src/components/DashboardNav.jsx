import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import logoMark from "../assets/landing/hero/logo-mark.svg";
import logoWordmark from "../assets/landing/hero/logo-wordmark.svg";
import { useAuth } from "../data/AuthContext.jsx";
import { amIAdmin } from "../data/admin";
import VerifyBanner from "./VerifyBanner.jsx";
import BetaBanner from "./BetaBanner.jsx";
import TermsBanner from "./TermsBanner.jsx";

const LINKS = [
  { label: "Discover", to: "/discover" },
  { label: "Creators’ Hub", to: "/creators-hub" },
  { label: "Marketplace", to: "/marketplace" },
  { label: "Blog", to: "/blog" },
  { label: "Community", to: "/community" },
];

// This bar is on the public pages too: the blog, discover, a character, the
// marketplace. Somebody arriving from a search result has no account, and was
// shown a profile bubble reading "A" that led to a sign-in screen, with
// nothing anywhere on the page offering to make them one. So it has a
// signed-out face: a way in, and a way to start.
//
// Admin is asked once per page load, and only while signed in: an ordinary
// creator gets false and never sees the link.
//
// Studio is the other way round. Every account has it, so the link is
// there for anybody signed in and nothing is asked of the server to
// decide that. It was reachable only from the admin bar before, which
// meant an invited creator had to be sent their own front door.
// overBanner: sit the bar on top of whatever the page puts underneath it,
// instead of above it. The hub uses it so the logo and the profile banner
// share the same 76px rather than taking 76px each, which on a phone was
// most of the first screenful spent on chrome. The page opts in, because
// this bar is also on nine pages that have no banner to sit on.
export default function DashboardNav({ active = "Discover", overBanner = false }) {
  const [admin, setAdmin] = useState(false);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const name = user?.firstName || user?.username || "A";
  const initial = name.replace("@", "").charAt(0).toUpperCase();
  const avatar = user?.avatarUrl;

  useEffect(() => {
    if (!user) {
      setAdmin(false);
      return undefined;
    }
    let cancelled = false;
    amIAdmin().then((yes) => !cancelled && setAdmin(yes));
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Close the menu after navigating, and on Escape.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // The notice strips, which never overlap anything: a change to the terms
  // or an unconfirmed address has to push the page down, not sit on top of
  // it. When the bar is over a banner they go above the bar instead, which
  // is where a site-wide notice usually lives anyway.
  const strips = (
    <>
      <VerifyBanner />
      {/* The terms changed and this person has not agreed to the new
          wording. Above the beta notice: one is a change to the contract,
          the other is a request for an opinion. */}
      <TermsBanner />
      {/* This bar is on the open pages as well as the workspace. The banner
          takes itself off the private ones. */}
      <BetaBanner />
    </>
  );

  return (
    <header className={`relative z-30 ${overBanner ? "" : "bg-black"}`}>
      {overBanner && strips}
      <div
        className={`flex h-[76px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-12 ${
          // A scrim, because the logo and the menu button now sit on
          // somebody's artwork and have to stay legible over all of it.
          overBanner ? "bg-black/45" : ""
        }`}
      >
        <Link
          to={user ? "/discover" : "/"}
          className="flex shrink-0 items-center gap-2.5"
          aria-label="VantaOrigin home"
        >
          <img src={logoMark} alt="" className="h-[35px] w-[33.892px]" />
          <img src={logoWordmark} alt="" className="hidden h-[20.7px] w-[131.216px] sm:block" />
        </Link>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-7 font-ui text-base xl:gap-[50px]">
            {LINKS.map(({ label, to }) => (
              <li key={label}>
                <NavLink
                  to={to}
                  className={`whitespace-nowrap ${
                    label === active ? "font-medium text-primary" : "text-white hover:opacity-80"
                  }`}
                  aria-current={label === active ? "page" : undefined}
                >
                  {label}
                </NavLink>
              </li>
            ))}
            {user && (
              <li>
                <NavLink
                  to="/studio/dashboard"
                  className={
                    active === "Studio" ? "font-medium text-primary" : "text-white hover:opacity-80"
                  }
                  aria-current={active === "Studio" ? "page" : undefined}
                >
                  Studio
                </NavLink>
              </li>
            )}
            {admin && (
              <li>
                <NavLink
                  to="/admin"
                  className={active === "Admin" ? "font-medium text-primary" : "text-white hover:opacity-80"}
                  aria-current={active === "Admin" ? "page" : undefined}
                >
                  Admin
                </NavLink>
              </li>
            )}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          {user ? (
            <Link
              to="/settings"
              aria-label="Your profile and settings"
              className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-secondary to-primary ring-2 ring-white"
            >
              {avatar ? (
                <img src={avatar} alt="" className="size-full object-cover" />
              ) : (
                <span className="font-ui text-base font-bold text-white">{initial}</span>
              )}
            </Link>
          ) : (
            <>
              <Link
                to="/signin"
                className="hidden font-ui text-sm text-white transition-opacity hover:opacity-80 sm:block lg:hidden xl:block"
              >
                Sign in
              </Link>
              <Link
                to="/auth"
                className="bg-primary px-3.5 py-2.5 font-ui text-xs font-semibold text-white shadow-block transition-transform hover:-translate-y-0.5 sm:px-5 sm:py-3 sm:text-sm"
              >
                Create your page
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="dashboard-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="flex size-11 items-center justify-center rounded-lg text-white hover:bg-white/10 lg:hidden"
          >
            <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {open ? (
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {!overBanner && strips}

      {/* Phones and tablets: the same links, folded away until asked for */}
      {open && (
        <nav
          id="dashboard-menu"
          aria-label="Main"
          className="absolute inset-x-0 top-[76px] border-t border-white/10 bg-black px-4 pb-4 shadow-xl lg:hidden"
        >
          <ul className="flex flex-col font-ui text-lg">
            {LINKS.map(({ label, to }) => (
              <li key={label}>
                <NavLink
                  to={to}
                  onClick={() => setOpen(false)}
                  className={`block rounded-lg px-3 py-4 ${
                    label === active ? "font-bold text-primary" : "text-white hover:bg-white/5"
                  }`}
                  aria-current={label === active ? "page" : undefined}
                >
                  {label}
                </NavLink>
              </li>
            ))}
            {user && (
              <li>
                <Link
                  to="/studio/dashboard"
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-4 text-white hover:bg-white/5"
                >
                  Studio
                </Link>
              </li>
            )}
            {admin && (
              <li>
                <Link
                  to="/admin"
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-4 text-white hover:bg-white/5"
                >
                  Admin
                </Link>
              </li>
            )}
            {user ? (
              <li>
                <Link
                  to="/settings"
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-4 text-white hover:bg-white/5"
                >
                  Settings
                </Link>
              </li>
            ) : (
              <li>
                <Link
                  to="/signin"
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-4 text-white hover:bg-white/5"
                >
                  Sign in
                </Link>
              </li>
            )}
            {user && (
              <li>
                <button
                  type="button"
                  onClick={async () => {
                    setOpen(false);
                    await signOut();
                    navigate("/signin");
                  }}
                  className="block w-full rounded-lg px-3 py-4 text-left text-[#f2415f] hover:bg-white/5"
                >
                  Log out
                </button>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
