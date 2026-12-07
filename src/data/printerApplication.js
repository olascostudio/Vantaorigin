// A print shop applying to work with us, from the browser's side.
//
// The submission goes to the API. The draft does not, and deliberately:
// a half-filled form is the browser's business, and posting every step to
// a public unauthenticated route would mean a table full of abandoned
// applications that somebody has to look at.
//
// A draft is kept as they move between steps because six steps of typing
// is a long time to lose to a stray refresh or a dead phone, and a shop
// that has to start again mostly does not.
import { api, ApiError } from "./api.js";

const KEY = "vantaorigin.printer-application";

export const said = (error, fallback = "That did not go through. Please try again.") =>
  error instanceof ApiError ? error.message : fallback;

const read = () => {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
};

const write = (value) => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Private browsing, or a full quota. The form still works; only the
    // draft is lost, and the screen never claims otherwise.
  }
};

// Our catalogue, fixed on purpose: a press cannot be compared to another
// one on a trim size nobody else quoted. The same list the prototype's
// printer flow draws.
export const FORMATS = [
  { slug: "a5", name: "A5", trim: "148 x 210mm", bind: "Perfect" },
  { slug: "a4", name: "A4", trim: "210 x 297mm", bind: "Saddle or perfect" },
  { slug: "comic", name: "US comic", trim: "6.625 x 10.25in", bind: "Saddle" },
  { slug: "trade", name: "Trade paperback", trim: "6 x 9in", bind: "Perfect" },
  { slug: "digest", name: "Digest", trim: "5.5 x 8.5in", bind: "Perfect" },
  { slug: "mag", name: "Magazine comic", trim: "7 x 10.5in", bind: "Saddle" },
  { slug: "letter", name: "US letter", trim: "8.5 x 11in", bind: "Perfect" },
  { slug: "square", name: "Square", trim: "8 x 8in", bind: "Perfect" },
];

export const COUNTRIES = ["Nigeria", "Ghana", "Kenya", "South Africa", "United Kingdom"];

// Our guide for Nigeria, in naira. Not a floor: paper and plate cost
// differently in Lagos and in Kano, and a shop that cannot make our
// number work should charge its own rather than quietly cut corners.
export const GUIDE = { mono: 18, colour: 55, saddle: 400, perfect: 900, pack: 250 };

export const blankApplication = () => ({
  // The shop
  tradingName: "",
  phone: "",
  email: "",
  street: "",
  area: "",
  city: "",
  country: "Nigeria",
  askFor: "",
  // Who they are
  kind: "company",
  fullName: "",
  nin: "",
  companyName: "",
  rcNumber: "",
  tin: "",
  vat: "",
  // What they run
  presses: "",
  finishing: "",
  shopNote: "",
  // What they can print
  formats: [],
  minPages: "8",
  maxPages: "320",
  paper: "",
  turnaround: "2",
  workingDays: "",
  // Their prices, as typed text so an empty field stays empty
  mono: String(GUIDE.mono),
  colour: String(GUIDE.colour),
  saddle: String(GUIDE.saddle),
  perfect: String(GUIDE.perfect),
  pack: String(GUIDE.pack),
  included: "",
});

export async function loadApplication() {
  return read() ?? { draft: null, sent: null };
}

export async function saveDraft(form) {
  const held = read() ?? { draft: null, sent: null };
  const next = { ...held, draft: { ...form, at: new Date().toISOString() } };
  write(next);
  return next;
}

// The one call that leaves the browser.
//
// What comes back is what we actually recorded, not what was typed, so
// the "what you sent" screen shows the application as it exists rather
// than as the form remembers it. If those two ever disagree, the person
// should see ours.
export async function submitApplication(form) {
  const { sent } = await api.post("/printer-applications", {
    ...form,
    // The form keeps these as text so a field can be emptied while it is
    // being typed in. The route wants numbers.
    minPages: Number(form.minPages || 0),
    maxPages: Number(form.maxPages || 0),
    turnaround: Number(form.turnaround || 0),
    mono: Number(form.mono || 0),
    colour: Number(form.colour || 0),
    saddle: Number(form.saddle || 0),
    perfect: Number(form.perfect || 0),
    pack: Number(form.pack || 0),
  });

  // The draft has served its purpose. Keeping what we sent lets the page
  // say so after a refresh without asking the API again.
  const next = { draft: null, sent: { ...form, ...sent } };
  write(next);
  return next;
}

export async function startOver() {
  write({ draft: null, sent: null });
  return { draft: null, sent: null };
}
