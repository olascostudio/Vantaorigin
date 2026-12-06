import { describe, it, expect, vi, beforeEach } from "vitest";

// The browser's half of the payout account. The API's half is tested in
// api/test/payouts.test.js, where the security property lives; what
// matters here is that this file asks for the right thing, and that a
// page is never handed something it will sit on for ever.

const calls = [];
const answer = { value: { account: null, pending: null } };

vi.mock("./api.js", async (importActual) => {
  const real = await importActual();
  const record = (method) => (path, body) => {
    calls.push({ method, path, body });
    if (answer.value instanceof Error) return Promise.reject(answer.value);
    return Promise.resolve(answer.value);
  };
  return {
    ...real,
    api: {
      get: record("GET"),
      post: record("POST"),
      put: record("PUT"),
      delete: record("DELETE"),
      patch: record("PATCH"),
    },
  };
});

const {
  loadPayoutAccount,
  savePayoutAccount,
  requestPayoutChange,
  cancelPayoutChange,
  resendPayoutEmail,
  confirmPayoutChange,
  PayoutTrouble,
  said,
} = await import("./payouts.js");
const { ApiError } = await import("./api.js");

const ACCOUNT = {
  kind: "person",
  fullName: "Ola Oriola",
  nin: "12345678901",
  bankName: "Guaranty Trust Bank",
  accountNumber: "0123456789",
  accountName: "ORIOLA, OLA",
};

beforeEach(() => {
  calls.length = 0;
  answer.value = { account: null, pending: null };
});

describe("which door each call knocks on", () => {
  it("asks for one scope at a time, and says which", async () => {
    await loadPayoutAccount("printer");
    expect(calls).toEqual([
      { method: "GET", path: "/me/payout-account?scope=printer", body: undefined },
    ]);
  });

  // POST is the first account, PUT is a change. Sending a change to POST
  // would be asking the API to overwrite where the money goes without an
  // email, which it refuses, so getting these the wrong way round is a
  // feature that silently stops working.
  it("posts a first account and puts a change", async () => {
    await savePayoutAccount("creator", ACCOUNT);
    await requestPayoutChange("creator", ACCOUNT);

    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      "POST /me/payout-account",
      "PUT /me/payout-account",
    ]);
    for (const call of calls) expect(call.body).toEqual({ ...ACCOUNT, scope: "creator" });
  });

  it("cancels and resends against the named scope", async () => {
    await cancelPayoutChange("printer");
    await resendPayoutEmail("creator");
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      "DELETE /me/payout-account/change?scope=printer",
      "POST /me/payout-account/resend?scope=creator",
    ]);
  });

  // The whole reason the email exists. If this ever carried a scope and a
  // session instead of a token out of an inbox, being signed in would be
  // enough to move somebody's money.
  it("confirms with a token and nothing else", async () => {
    answer.value = { confirmed: true, scope: "creator", bankName: "Kuda", last4: "6655" };
    const got = await confirmPayoutChange("tok_abc");

    expect(calls).toEqual([
      { method: "POST", path: "/payouts/confirm", body: { token: "tok_abc" } },
    ]);
    expect(got.confirmed).toBe(true);
    // No session, no scope, no account id: only the thing from the email.
    expect(Object.keys(calls[0].body)).toEqual(["token"]);
  });

  it("escapes a scope rather than pasting it into the address", async () => {
    await loadPayoutAccount("creator&admin=1");
    expect(calls[0].path).toBe("/me/payout-account?scope=creator%26admin%3D1");
  });
});

describe("an answer that is not the shape it claims", () => {
  // A page handed one of these showed its skeleton for ever, with no
  // error, which reads as a slow network rather than a broken one.
  it("gives a page something it can draw, whatever comes back", async () => {
    for (const junk of [null, undefined, 5, "text", [], true]) {
      answer.value = junk;
      expect(await loadPayoutAccount("creator")).toEqual({ account: null, pending: null });
    }
  });

  it("drops an account or pending that is not an object", async () => {
    answer.value = { account: 7, pending: "soon" };
    expect(await loadPayoutAccount("creator")).toEqual({ account: null, pending: null });
  });

  it("passes a real answer through untouched", async () => {
    const pending = { ...ACCOUNT, accountNumber: "9988776655", id: "chg_1" };
    answer.value = { account: ACCOUNT, pending };
    expect(await loadPayoutAccount("creator")).toEqual({ account: ACCOUNT, pending });
  });

  it("guards every call that returns an account, not only the first", async () => {
    answer.value = "nonsense";
    expect(await savePayoutAccount("creator", ACCOUNT)).toEqual({ account: null, pending: null });
    expect(await requestPayoutChange("creator", ACCOUNT)).toEqual({ account: null, pending: null });
    expect(await cancelPayoutChange("creator")).toEqual({ account: null, pending: null });
    expect(await resendPayoutEmail("creator")).toEqual({ account: null, pending: null });
  });
});

describe("what reaches the screen", () => {
  it("shows our own messages and the API's, and hides the runtime's", () => {
    expect(said(new PayoutTrouble("Confirm it again."))).toBe("Confirm it again.");
    expect(said(new ApiError("There is no change waiting.", 409))).toBe(
      "There is no change waiting."
    );
    expect(said(new TypeError("x.trim is not a function"))).toBe("We could not save that.");
    expect(said(undefined, "We could not load it.")).toBe("We could not load it.");
  });

  it("lets a failure out rather than swallowing it into a blank account", async () => {
    answer.value = new ApiError("There is no change waiting.", 409);
    await expect(resendPayoutEmail("creator")).rejects.toThrow("There is no change waiting.");
  });
});
