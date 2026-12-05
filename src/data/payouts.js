// Where somebody's money goes, from the browser's side.
//
// NOT CONNECTED. There is no payout route on the API yet and no column
// anywhere for a NIN, a TIN or an RC number, so this keeps the account in
// the browser instead. It is shaped like the real thing on purpose: the
// four calls below are the four the API will need, so connecting it is
// this file and nothing else.
//
// localStorage rather than component state so the four states a payout
// account can be in survive a refresh and can actually be looked at.

import { ApiError } from "./api.js";

const KEY = "vantaorigin.payout";

// Our own messages are written for whoever is reading the screen. A
// TypeError is not, and one reached a printer verbatim as "Cannot create
// property 'printer' on number '5'". Only what we wrote gets shown, and
// `said` already knows about ApiError so it keeps working once these
// calls are the real ones.
export class PayoutTrouble extends Error {
  constructor(message) {
    super(message);
    this.name = "PayoutTrouble";
  }
}

export const said = (error, fallback = "We could not save that.") =>
  error instanceof PayoutTrouble || error instanceof ApiError ? error.message : fallback;

// A plain object and nothing else. `JSON.parse` is happy to hand back
// null, a number, a string or an array, and every one of those gets past
// a bare try/catch and then throws somewhere further in: indexing null
// threw on load, and assigning to a number threw on save, after the
// person had filled the whole form. The guard belongs here, once.
const isRecord = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const read = () => {
  try {
    const held = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    return isRecord(held) ? held : {};
  } catch {
    // A half-written or hand-edited value is not worth a crash on a
    // settings page. Start again rather than take the page down.
    return {};
  }
};

const write = (all) => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Private browsing, or a full quota. The screen has the value it
    // needs either way; only the next page load loses it.
  }
};

const blank = { account: null, pending: null };

// Which change, as opposed to when it was asked for. The first attempt at
// this used the timestamp, and two changes requested inside the same
// millisecond carried the same one, so the guard below passed for a
// change nobody had looked at. A time is not an identifier.
const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

// `scope` is "creator" or "printer". One person can be both, and they are
// not obliged to be paid into the same place for each.
//
// The shape is checked rather than only the nullishness: `?? blank` lets
// "", 0 and false through, and a page handed one of those sits on its
// skeleton for ever with no error to show, which is the worst of the
// failures because it looks like a slow network.
export async function loadPayoutAccount(scope) {
  const held = read()[scope];
  if (!isRecord(held)) return blank;
  return {
    account: isRecord(held.account) ? held.account : null,
    pending: isRecord(held.pending) ? held.pending : null,
  };
}

// The first one. Nothing to confirm against, so it takes effect at once.
export async function savePayoutAccount(scope, details) {
  const all = read();
  all[scope] = { account: { ...details, since: new Date().toISOString() }, pending: null };
  write(all);
  return all[scope];
}

// Changing an account that already exists. This is the one the withdraw
// screen promises: "Changing it asks you to confirm by email first." The
// money keeps going to the old account until the email is answered, so
// somebody who takes over the login cannot quietly redirect a payout.
export async function requestPayoutChange(scope, details) {
  const all = read();
  const held = all[scope] ?? blank;
  all[scope] = {
    ...held,
    pending: { ...details, id: newId(), asked: new Date().toISOString() },
  };
  write(all);
  return all[scope];
}

export async function cancelPayoutChange(scope) {
  const all = read();
  // Nothing waiting means nothing to call off. Writing the key anyway
  // left a junk record behind for any scope somebody passed by mistake.
  if (!isRecord(all[scope])) return blank;
  all[scope] = { ...all[scope], pending: null };
  write(all);
  return all[scope];
}

// What the link in the email does. There is no email yet, so the screen
// offers this directly and says so.
//
// `id` names WHICH change is being confirmed, and it is not optional.
// Without it this confirmed whatever happened to be in storage at the
// moment of the click, which is a different thing from what the person
// was looking at: request a change in a second tab, click Confirm in the
// first under the old number, and the money went to the new one. A real
// email link carries a token for one change for exactly this reason, so
// the signature has to have somewhere to put it.
export async function confirmPayoutChange(scope, id) {
  const all = read();
  const held = isRecord(all[scope]) ? all[scope] : blank;
  if (!isRecord(held.pending)) return held;
  if (!id || held.pending.id !== id) {
    throw new PayoutTrouble(
      "That was not the change waiting on this account. Look at what is below and confirm again.",
    );
  }
  // Neither the id nor the stamp belongs on a settled account.
  const { id: which, asked, ...details } = held.pending;
  all[scope] = { account: { ...details, since: new Date().toISOString() }, pending: null };
  write(all);
  return all[scope];
}
