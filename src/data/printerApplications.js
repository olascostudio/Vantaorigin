// The queue of print shops asking to work with us, from the admin's side.
//
// The API has served this since the application form went public. Until
// now nothing read it, so applications arrived into a table nobody opened,
// which is the same as having no form at all.
import { api, ApiError } from "./api.js";

export const said = (error, fallback = "That did not go through. Please try again.") =>
  error instanceof ApiError ? error.message : fallback;

export const STATUSES = ["waiting", "approved", "declined", "all"];

export const loadApplications = (status = "waiting") =>
  api
    .get(`/admin/printer-applications?status=${encodeURIComponent(status)}`)
    .then((answer) => (Array.isArray(answer?.applications) ? answer.applications : []));

// Approving makes the shop and an invitation. The token comes back once,
// here, and is never readable again: we keep only its hash. Whoever
// approves has to send it before leaving the screen, which the panel says
// plainly rather than hiding in a tooltip.
export const decideApplication = (id, decision, note = "") =>
  api.post(`/admin/printer-applications/${id}/decide`, { decision, note });

// Naira from the kobo the API stores, for reading rather than arithmetic.
export const naira = (minor) =>
  typeof minor === "number" && Number.isFinite(minor)
    ? `₦${Math.round(minor / 100).toLocaleString("en-NG")}`
    : "";

// Our guide prices, in kobo, so a reviewer can see at a glance whether a
// shop quoted near them or a long way off. The same numbers the public
// application form shows, which is where the shop read them.
export const GUIDE_MINOR = {
  monoMinor: 1800,
  colourMinor: 5500,
  saddleMinor: 40000,
  perfectMinor: 90000,
  packMinor: 25000,
};

// How far off the guide a price is, as a percentage, positive for dearer.
// Null when there is nothing to compare, so the panel can say nothing
// rather than print a confident zero.
export const against = (minor, key) => {
  const guide = GUIDE_MINOR[key];
  if (!guide || typeof minor !== "number" || !Number.isFinite(minor)) return null;
  return Math.round(((minor - guide) / guide) * 100);
};
