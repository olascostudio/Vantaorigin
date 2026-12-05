// A print shop applying to work with us, from the browser's side.
//
// NOT CONNECTED. There is no printer application route on the API yet, so
// this keeps the application in the browser. It is shaped like the real
// thing on purpose: the three calls below are the three the API will need.
//
// A draft is saved as they move between steps. Six steps of typing is a
// long time to lose to a stray refresh or a dead phone, and a shop that
// has to start again mostly does not.

const KEY = "vantaorigin.printer-application";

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

export async function submitApplication(form) {
  const next = {
    draft: null,
    sent: { ...form, at: new Date().toISOString() },
  };
  write(next);
  return next;
}

export async function startOver() {
  write({ draft: null, sent: null });
  return { draft: null, sent: null };
}
