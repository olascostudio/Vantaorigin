import { describe, it, expect, beforeEach } from "vitest";
import {
  loadPayoutAccount,
  savePayoutAccount,
  requestPayoutChange,
  cancelPayoutChange,
  confirmPayoutChange,
  PayoutTrouble,
  said,
} from "./payouts.js";

// These five calls decide where somebody's money lands, and until this
// file existed none of them was tested: the whole feature could be made
// to redirect a payout on the spot, with no email and no confirmation,
// and all 449 tests still passed. The first test below is the one that
// would have caught it.

const KEY = "vantaorigin.payout";
const stored = () => JSON.parse(window.localStorage.getItem(KEY) ?? "null");

const FIRST = {
  kind: "person",
  fullName: "Ola Oriola",
  nin: "12345678901",
  bankName: "Guaranty Trust Bank",
  accountNumber: "0123456789",
  accountName: "ORIOLA, OLA",
};
const SECOND = { ...FIRST, bankName: "Kuda", accountNumber: "9988776655" };

beforeEach(() => {
  window.localStorage.clear();
});

describe("the first account", () => {
  it("takes effect at once, because there is nothing to confirm against", async () => {
    const held = await savePayoutAccount("creator", FIRST);
    expect(held.account.accountNumber).toBe("0123456789");
    expect(held.pending).toBeNull();
    expect(await loadPayoutAccount("creator")).toEqual(held);
  });

  it("is blank before anything is saved", async () => {
    expect(await loadPayoutAccount("creator")).toEqual({ account: null, pending: null });
  });
});

describe("changing an account that already exists", () => {
  // The reason the feature exists. Somebody who gets into the login must
  // not be able to move where the money goes.
  it("does not move the money until the change is confirmed", async () => {
    await savePayoutAccount("creator", FIRST);
    const held = await requestPayoutChange("creator", SECOND);

    expect(held.account.accountNumber).toBe("0123456789");
    expect(held.pending.accountNumber).toBe("9988776655");
    // And it survives the page being closed, which is the point of
    // keeping it outside component state.
    expect(stored().creator.account.accountNumber).toBe("0123456789");
  });

  it("moves it once confirmed, and clears what was waiting", async () => {
    await savePayoutAccount("creator", FIRST);
    const asked = (await requestPayoutChange("creator", SECOND)).pending.id;
    const held = await confirmPayoutChange("creator", asked);

    expect(held.account.accountNumber).toBe("9988776655");
    expect(held.pending).toBeNull();
    // Neither the id nor the stamp is kept on the settled account.
    expect(held.account.id).toBeUndefined();
    expect(held.account.asked).toBeUndefined();
  });

  it("can be called off, and the old account stays", async () => {
    await savePayoutAccount("creator", FIRST);
    await requestPayoutChange("creator", SECOND);
    const held = await cancelPayoutChange("creator");

    expect(held.account.accountNumber).toBe("0123456789");
    expect(held.pending).toBeNull();
  });
});

// The one the checker reproduced in a browser: the screen said one
// account and the money went to another.
describe("confirming names which change it is confirming", () => {
  it("refuses a stamp that is not the change now waiting", async () => {
    await savePayoutAccount("creator", FIRST);
    const asked = (await requestPayoutChange("creator", SECOND)).pending.id;

    // Somewhere else, a different change is requested. The screen in
    // front of the person still shows the old one.
    const THIRD = { ...FIRST, bankName: "Opay", accountNumber: "4444444444" };
    await requestPayoutChange("creator", THIRD);

    await expect(confirmPayoutChange("creator", asked)).rejects.toThrow(PayoutTrouble);
    // And nothing moved.
    const held = await loadPayoutAccount("creator");
    expect(held.account.accountNumber).toBe("0123456789");
    expect(held.pending.accountNumber).toBe("4444444444");
  });

  it("will not confirm with no stamp at all", async () => {
    await savePayoutAccount("creator", FIRST);
    await requestPayoutChange("creator", SECOND);

    await expect(confirmPayoutChange("creator")).rejects.toThrow(PayoutTrouble);
    expect((await loadPayoutAccount("creator")).account.accountNumber).toBe("0123456789");
  });

  it("does nothing when there is nothing waiting", async () => {
    await savePayoutAccount("creator", FIRST);
    const held = await confirmPayoutChange("creator", "no-such-change");
    expect(held.account.accountNumber).toBe("0123456789");
  });
});

describe("a creator and a printer are not the same account", () => {
  it("keeps each one's account and pending to itself", async () => {
    await savePayoutAccount("creator", FIRST);
    await savePayoutAccount("printer", { ...FIRST, accountNumber: "2222222222" });
    const asked = (await requestPayoutChange("creator", SECOND)).pending.id;
    await confirmPayoutChange("creator", asked);

    expect((await loadPayoutAccount("creator")).account.accountNumber).toBe("9988776655");
    expect((await loadPayoutAccount("printer")).account.accountNumber).toBe("2222222222");
    expect((await loadPayoutAccount("printer")).pending).toBeNull();
  });

  it("returns blank for a scope nobody has used, and writes nothing", async () => {
    await savePayoutAccount("creator", FIRST);
    expect(await loadPayoutAccount("martian")).toEqual({ account: null, pending: null });
    expect(await cancelPayoutChange("martian")).toEqual({ account: null, pending: null });
    expect(Object.keys(stored())).toEqual(["creator"]);
  });
});

// Every one of these took the page down or hung it on its skeleton.
describe("a store that has been corrupted or hand edited", () => {
  it("survives a stored null", async () => {
    window.localStorage.setItem(KEY, "null");
    expect(await loadPayoutAccount("creator")).toEqual({ account: null, pending: null });
    await expect(savePayoutAccount("creator", FIRST)).resolves.toBeTruthy();
  });

  it("survives a stored primitive", async () => {
    for (const junk of ["5", "true", '"text"', "[]"]) {
      window.localStorage.setItem(KEY, junk);
      expect(await loadPayoutAccount("creator")).toEqual({ account: null, pending: null });
      // This is the one that threw after the whole form had been filled.
      await expect(savePayoutAccount("printer", FIRST)).resolves.toBeTruthy();
      window.localStorage.clear();
    }
  });

  it("survives a scope holding a falsy value, rather than loading for ever", async () => {
    for (const junk of ['{"creator":""}', '{"creator":0}', '{"creator":false}']) {
      window.localStorage.setItem(KEY, junk);
      // `?? blank` let "" and 0 through, and the page took that as "still
      // loading" and showed a skeleton with no error, for ever.
      expect(await loadPayoutAccount("creator")).toEqual({ account: null, pending: null });
    }
  });

  it("survives an account that is not an object", async () => {
    window.localStorage.setItem(KEY, '{"creator":{"account":7,"pending":"soon"}}');
    expect(await loadPayoutAccount("creator")).toEqual({ account: null, pending: null });
  });

  it("survives unparseable text", async () => {
    window.localStorage.setItem(KEY, "{not json");
    expect(await loadPayoutAccount("creator")).toEqual({ account: null, pending: null });
  });
});

describe("what reaches the screen", () => {
  it("shows our own messages and hides the runtime's", () => {
    expect(said(new PayoutTrouble("Confirm it again."))).toBe("Confirm it again.");
    expect(said(new TypeError("Cannot create property 'printer' on number '5'"))).toBe(
      "We could not save that.",
    );
    expect(said(undefined, "We could not load it.")).toBe("We could not load it.");
  });
});
