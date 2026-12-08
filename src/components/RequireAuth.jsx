import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../data/AuthContext.jsx";
import PageSkeleton from "./Loading.jsx";

// Wraps the pages that belong to somebody signed in. While the session is
// being checked it shows nothing rather than flashing the sign-in screen.
//
// `to` is which door. The creator pages want /signin; the print portal wants
// /printers, because the shop behind it did not sign up to VantaOrigin the
// way a creator did and should not be asked to sign in as one.
export default function RequireAuth({ children, to = "/signin" }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#1b2233]">
        <PageSkeleton />
      </div>
    );
  }

  if (!user) {
    // Remember where they were going, so signing in carries on from here.
    return <Navigate to={to} replace state={{ from: location.pathname + location.search }} />;
  }

  return children;
}
