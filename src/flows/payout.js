// What a withdrawal costs, worked out once.
//
// A creator's screen, a printer's screen and your approval screen all
// quote the same request, and the last time three screens each did their
// own arithmetic they disagreed by ₦600 and I only found it by reading
// all three. So the number lives here and they ask for it.
//
// Minor units throughout, as everywhere else: kobo, never a float.

// Paid by whoever is withdrawing, not by us. A flat percentage rather
// than a flat fee, because a flat fee is a tax on small creators.
export const FEE_RATE = 0.01;

// Below this the 1 percent does not cover what the transfer itself
// costs, so a ₦500 withdrawal is a small loss dressed as a service.
export const MINIMUM_MINOR = 200000;

// Nigeria charges ₦50 on an electronic transfer of ₦10,000 or more.
// It is the bank's, not ours, and the screen says so.
export const STAMP_DUTY_MINOR = 5000;
export const STAMP_DUTY_FROM_MINOR = 1000000;

const asMinor = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
};

// What somebody typed into the amount field, as kobo.
//
// Written out in full because the short version, strip everything that is
// not a digit, turns "100.00" into 10000 and asks for ₦10,000 when they
// meant ₦100. It reads the kobo after the point instead of eating it, and
// it stops at twelve naira digits so a pasted wall of numbers cannot push
// the total past where integers stay exact.
export const NAIRA_DIGITS = 12;

export const toMinor = (text) => {
  const cleaned = String(text ?? "").replace(/[^0-9.]/g, "");
  const point = cleaned.indexOf(".");
  const whole = (point === -1 ? cleaned : cleaned.slice(0, point)).slice(0, NAIRA_DIGITS);
  const part = point === -1 ? "" : cleaned.slice(point + 1).replace(/\./g, "");
  const kobo = `${part}00`.slice(0, 2);
  return Number(whole || 0) * 100 + Number(kobo);
};

export function quote(requestedMinor, { stampDuty = true } = {}) {
  const asked = asMinor(requestedMinor);
  const fee = Math.round(asked * FEE_RATE);
  const duty = stampDuty && asked >= STAMP_DUTY_FROM_MINOR ? STAMP_DUTY_MINOR : 0;
  return {
    asked,
    fee,
    duty,
    lands: Math.max(0, asked - fee - duty),
    belowMinimum: asked > 0 && asked < MINIMUM_MINOR,
  };
}

// The presets, as a share of what is actually available rather than of
// what they have earned. Asking for 100 percent of a balance with ₦8,200
// frozen inside it is how somebody ends up told no for no stated reason.
export const SHARES = [25, 50, 100];
export const shareOf = (availableMinor, percent) =>
  Math.round(asMinor(availableMinor) * (asMinor(percent) / 100));

// Whole naira, for a headline figure where the kobo would be noise.
// A fee of 1 percent lands on a half naira about half the time, so
// anywhere the rows are meant to add up, use nairaExact instead: a
// breakdown that rounds is a breakdown somebody can prove wrong.
export const nairaExact = (minor) => {
  const n = asMinor(minor);
  const major = Math.floor(n / 100).toLocaleString("en-NG");
  return `₦${major}.${String(n % 100).padStart(2, "0")}`;
};

export const naira = (minor) =>
  `₦${(asMinor(minor) / 100).toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;
