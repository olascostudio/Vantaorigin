// Where somebody's money goes, from the browser's side.
//
// Connected. This was localStorage while there was no route behind it;
// there is one now, and the six calls below are the six the API serves.
//
// One thing changed shape in the move, and it is the important one.
// Confirming is no longer something a signed-in session can do. The
// prototype had a "Confirm it now" button standing in for a link that did
// not exist yet, and keeping it once the link existed would have given
// away the only thing the email is for: somebody who gets into the login
// can see the account and ask to change it, and still cannot move the
// money, because they would need the mailbox too. So `confirmPayoutChange`
// takes a token out of an email, and the screen offers "send it again"
// where the button used to be.
//
// `scope` is "creator" or "printer". One person can be both, and they are
// not obliged to be paid into the same place for each.
import { api, ApiError } from "./api.js";

// Our own messages are written for whoever is reading the screen. A
// TypeError is not, and one reached a printer verbatim as "Cannot create
// property 'printer' on number '5'". Only what we wrote gets shown.
export class PayoutTrouble extends Error {
  constructor(message) {
    super(message);
    this.name = "PayoutTrouble";
  }
}

export const said = (error, fallback = "We could not save that.") =>
  error instanceof PayoutTrouble || error instanceof ApiError ? error.message : fallback;

const blank = { account: null, pending: null };

// The API answers with exactly the shape the screen draws, so there is no
// translation here on purpose: a mapping layer is somewhere for the two
// to drift apart. What this does check is that the answer is the shape it
// claims to be, because a page handed something else sat on its skeleton
// for ever with no error to show, which looks like a slow network.
const isRecord = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const held = (answer) =>
  isRecord(answer)
    ? {
        account: isRecord(answer.account) ? answer.account : null,
        pending: isRecord(answer.pending) ? answer.pending : null,
      }
    : blank;

const where = (scope) => `/me/payout-account?scope=${encodeURIComponent(scope)}`;

export async function loadPayoutAccount(scope) {
  return held(await api.get(where(scope)));
}

// The first one. Nothing to confirm it against, so it takes effect at
// once, and no letter is sent.
export async function savePayoutAccount(scope, details) {
  return held(await api.post("/me/payout-account", { ...details, scope }));
}

// Changing one that exists. This only asks: the money keeps going to the
// old account until the link in the email is opened.
export async function requestPayoutChange(scope, details) {
  return held(await api.put("/me/payout-account", { ...details, scope }));
}

export async function cancelPayoutChange(scope) {
  return held(await api.delete(`/me/payout-account/change?scope=${encodeURIComponent(scope)}`));
}

// The letter again, with a fresh link. The old one stops working, which
// is the right way round: the most recent letter is the live one.
export async function resendPayoutEmail(scope) {
  return held(
    await api.post(`/me/payout-account/resend?scope=${encodeURIComponent(scope)}`, {})
  );
}

// What the link in the email does. No session needed: the person opening
// it is in their mailbox, which is the thing being proved.
export async function confirmPayoutChange(token) {
  return api.post("/payouts/confirm", { token });
}
