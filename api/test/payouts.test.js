// Where somebody's money is sent.
//
// The property worth all of these tests is one sentence: getting into the
// login is not enough to move where the money goes. Everything below is
// an attempt to break that sentence. A session asking for a change must
// not be able to confirm its own change; a link must work once and then
// not; a stale link must die when a newer one is issued; and one person's
// scope must never reach another's.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";

const dataDir = ".pglite-payouts-test";
process.env.DATABASE_URL = `pglite://${dataDir}`;
process.env.NODE_ENV = "test";
process.env.EMAIL_DRIVER = "console";
process.env.ADMIN_EMAILS = "boss@vantaorigin.test";
process.env.SITE_URL = "https://www.vantaorigin.test";

const { buildApp } = await import("../src/app.js");
const { migrate } = await import("../src/db/migrate.js");
const { endConnection, db, schema } = await import("../src/db/client.js");
// The console transport prints each letter. Reading it back is how a
// test sees what landed in somebody's inbox.
const letters = [];
const realLog = console.log;
console.log = (...args) => {
  const line = args.join(" ");
  if (line.startsWith("\n--- email ---")) letters.push(line);
};
const lastLetter = () => letters[letters.length - 1] ?? "";
const clearLetters = () => letters.splice(0, letters.length);
const { eq } = await import("drizzle-orm");
const { AGREEMENT_VERSION } = await import("../src/distribution/print-agreement.js");

let app;
let creator;
let creatorId;
let printer;
let printerId;
let outsider;

const cookieFrom = (res) => {
  const header = res.headers["set-cookie"];
  const first = Array.isArray(header) ? header[0] : header;
  return first ? first.split(";")[0] : "";
};

const signUp = async (email, username) => {
  const res = await app.inject({
    method: "POST",
    url: "/auth/signup",
    payload: { email, username, password: "supersecret1" },
  });
  return cookieFrom(res);
};

const idFor = async (email) => {
  const [row] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  return row.id;
};

// A creator who may be paid. Signing up is not enough: the payout routes
// ask whether this person is in the studio, and a verified address is what
// everybody else in this file has.
const joinStudio = async (email) => {
  const userId = await idFor(email);
  await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, userId));
  await db.insert(schema.studioMembers).values({ userId }).onConflictDoNothing();
  return userId;
};

const ACCOUNT = {
  scope: "creator",
  kind: "person",
  fullName: "Ola Oriola",
  nin: "12345678901",
  bankName: "Guaranty Trust Bank",
  accountNumber: "0123456789",
  accountName: "ORIOLA, OLA",
};
const SECOND = { ...ACCOUNT, bankName: "Kuda", accountNumber: "9988776655" };

const get = (url, cookie) => app.inject({ method: "GET", url, headers: { cookie } });
const post = (url, cookie, payload) =>
  app.inject({ method: "POST", url, headers: { cookie }, payload });
const put = (url, cookie, payload) =>
  app.inject({ method: "PUT", url, headers: { cookie }, payload });
const del = (url, cookie) => app.inject({ method: "DELETE", url, headers: { cookie } });

// The token is never stored, so the only place to read one is the letter
// we just sent. Which is the right place: if it is not in the email, the
// person cannot confirm either.
const linkFromLastEmail = () => {
  const found = lastLetter().match(/payouts\/confirm\?t=([A-Za-z0-9_-]+)/);
  return found ? decodeURIComponent(found[1]) : null;
};

// And the same token as the route reports it in development, which is
// what the screens will read.
const tokenIn = (res) => {
  const url = res.json().devConfirmUrl;
  return url ? decodeURIComponent(url.split("t=")[1]) : null;
};

before(async () => {
  // The data directory is cleared in after(), never here: client.js opens
  // PGlite at import time, so removing it now deletes the files out from
  // under a database that is already running.
  await migrate();
  app = await buildApp();
  await db.update(schema.users).set({ emailVerifiedAt: new Date() });

  creator = await signUp("creator@vantaorigin.test", "creatorone");
  creatorId = await idFor("creator@vantaorigin.test");
  // Signing up puts them in Studio by itself now, so this is belt and
  // braces rather than the thing that does it. Left in rather than deleted
  // because this file should not quietly depend on signup's side effect to
  // say what it is about: a creator with a payout account is in Studio.
  await db.insert(schema.studioMembers).values({ userId: creatorId }).onConflictDoNothing();

  printer = await signUp("printer@vantaorigin.test", "printerone");
  printerId = await idFor("printer@vantaorigin.test");
  const [shop] = await db
    .insert(schema.printers)
    .values({ name: "iPrints", countryCode: "NG" })
    .returning();
  await db
    .insert(schema.printerUsers)
    .values({ userId: printerId, printerId: shop.id, agreementVersion: AGREEMENT_VERSION });

  outsider = await signUp("nobody@vantaorigin.test", "nobodyhere");
});

after(async () => {
  console.log = realLog;
  await app?.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

test("a signed-out visitor is asked to sign in", async () => {
  const res = await get("/me/payout-account?scope=creator", "");
  assert.equal(res.statusCode, 401);
});

test("somebody with neither studio nor a shop is told nothing exists", async () => {
  // Every account has Studio now, so there is no such person by default
  // and one has to be made. Taking the row away is exactly how somebody is
  // put outside, which is the reason the gate was kept when Studio opened:
  // there is somewhere to say no on the day there is a reason to.
  const outsiderId = await idFor("nobody@vantaorigin.test");
  await db.delete(schema.studioMembers).where(eq(schema.studioMembers.userId, outsiderId));

  for (const scope of ["creator", "printer"]) {
    const res = await get(`/me/payout-account?scope=${scope}`, outsider);
    assert.equal(res.statusCode, 404, scope);
  }

  // And putting it back lets them in again, so the door is a door.
  await db.insert(schema.studioMembers).values({ userId: outsiderId }).onConflictDoNothing();
  assert.equal((await get("/me/payout-account?scope=creator", outsider)).statusCode, 200);
});

test("the scope has to be one of the two", async () => {
  assert.equal((await get("/me/payout-account?scope=martian", creator)).statusCode, 400);
  assert.equal((await get("/me/payout-account", creator)).statusCode, 400);
});

test("nothing is there before anything is saved", async () => {
  const res = await get("/me/payout-account?scope=creator", creator);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { account: null, pending: null });
});

test("the first account takes effect at once, with no email", async () => {
  clearLetters();
  const res = await post("/me/payout-account", creator, ACCOUNT);
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().account.accountNumber, "0123456789");
  assert.equal(res.json().pending, null);
  assert.equal(letters.length, 0, "a first account is not a change and needs no letter");
});

test("a second attempt at a first account is refused rather than overwriting", async () => {
  const res = await post("/me/payout-account", creator, SECOND);
  assert.equal(res.statusCode, 409);
  const after = await get("/me/payout-account?scope=creator", creator);
  assert.equal(after.json().account.accountNumber, "0123456789");
});

test("what it refuses, before anybody's money is involved", async () => {
  const bad = [
    [{ ...ACCOUNT, scope: "creator", accountNumber: "012345678" }, "accountNumber"],
    [{ ...ACCOUNT, accountNumber: "+234 801 234 5678" }, "accountNumber"],
    [{ ...ACCOUNT, nin: "1234567890" }, "nin"],
    [{ ...ACCOUNT, fullName: "" }, "fullName"],
    [{ ...ACCOUNT, kind: "company", companyName: "", rcNumber: "RC 1" }, "companyName"],
    [{ ...ACCOUNT, kind: "company", companyName: "Vanta Ltd", rcNumber: "" }, "rcNumber"],
    [{ ...ACCOUNT, bankName: "" }, "bankName"],
    [{ ...ACCOUNT, accountName: "" }, "accountName"],
    [{ ...ACCOUNT, fullName: "a".repeat(141) }, "fullName"],
    [{ ...ACCOUNT, kind: "goat" }, "kind"],
  ];
  for (const [payload, field] of bad) {
    const res = await put("/me/payout-account", creator, payload);
    assert.equal(res.statusCode, 400, JSON.stringify(payload).slice(0, 60));
    if (field !== "kind") assert.equal(res.json().field, field);
  }
});

// The pasted phone number. Ten digits taken off the front of it is a real
// account number belonging to somebody else.
test("an over-length account number is reported, never trimmed into a valid one", async () => {
  const res = await put("/me/payout-account", creator, {
    ...ACCOUNT,
    accountNumber: "+234 801 234 5678",
  });
  assert.equal(res.statusCode, 400);
  assert.match(res.json().error, /10 digits. This one has 13/);
});

test("asking for a change does not move the money", async () => {
  clearLetters();
  const res = await put("/me/payout-account", creator, SECOND);
  assert.equal(res.statusCode, 200);

  const { account, pending } = res.json();
  assert.equal(account.accountNumber, "0123456789", "still the old account");
  assert.equal(pending.accountNumber, "9988776655");
  assert.ok(pending.id, "the change has a name");

  assert.equal(letters.length, 1);
  assert.match(lastLetter(), /Confirm where your VantaOrigin payments go/);
  assert.match(lastLetter(), /to: creator@vantaorigin.test/);
  // The route offers the same link in development, which is what the
  // screens read while there is no inbox to open.
  assert.equal(tokenIn(res), linkFromLastEmail());
});

test("the letter names the new account and warns the person who did not ask", async () => {
  const last = lastLetter();
  assert.match(last, /Kuda, ending 6655/);
  assert.match(last, /If this was not you/);
  assert.match(last, /has not moved/);
  // And it carries no account number in full.
  assert.ok(!last.includes("9988776655"), "the full number does not travel by email");
});

// The sentence the whole file exists for.
test("a signed-in session cannot confirm its own change", async () => {
  const tried = await Promise.all([
    post("/me/payout-account/confirm?scope=creator", creator, {}),
    post("/me/payout-account/confirm", creator, {}),
    put("/me/payout-account/confirm", creator, {}),
  ]);
  for (const res of tried) {
    assert.ok(res.statusCode === 404 || res.statusCode === 400, `got ${res.statusCode}`);
  }
  // And the money has not moved.
  const after = await get("/me/payout-account?scope=creator", creator);
  assert.equal(after.json().account.accountNumber, "0123456789");
});

test("the link in the email moves it, once", async () => {
  const token = linkFromLastEmail();
  assert.ok(token, "the letter carries a link");

  const first = await app.inject({
    method: "POST",
    url: "/payouts/confirm",
    payload: { token },
  });
  assert.equal(first.statusCode, 200);
  assert.deepEqual(first.json(), {
    confirmed: true,
    scope: "creator",
    bankName: "Kuda",
    last4: "6655",
  });

  const now = await get("/me/payout-account?scope=creator", creator);
  assert.equal(now.json().account.accountNumber, "9988776655");
  assert.equal(now.json().pending, null);

  // Twice is not allowed.
  const again = await app.inject({ method: "POST", url: "/payouts/confirm", payload: { token } });
  assert.equal(again.statusCode, 400);
  assert.match(again.json().error, /expired or has already been used/);
});

test("a link nobody issued is refused in the same words", async () => {
  const res = await app.inject({
    method: "POST",
    url: "/payouts/confirm",
    payload: { token: "a".repeat(40) },
  });
  assert.equal(res.statusCode, 400);
  assert.match(res.json().error, /expired or has already been used/);
});

test("a second request retires the first link", async () => {
  clearLetters();
  await put("/me/payout-account", creator, { ...ACCOUNT, accountNumber: "1111111111" });
  const stale = linkFromLastEmail();

  await put("/me/payout-account", creator, { ...ACCOUNT, accountNumber: "2222222222" });
  const fresh = linkFromLastEmail();
  assert.notEqual(stale, fresh);

  const old = await app.inject({ method: "POST", url: "/payouts/confirm", payload: { token: stale } });
  assert.equal(old.statusCode, 400, "the superseded link is dead");

  const current = await app.inject({ method: "POST", url: "/payouts/confirm", payload: { token: fresh } });
  assert.equal(current.statusCode, 200);
  const now = await get("/me/payout-account?scope=creator", creator);
  assert.equal(now.json().account.accountNumber, "2222222222");
});

test("an expired link does not work", async () => {
  await put("/me/payout-account", creator, { ...ACCOUNT, accountNumber: "3333333333" });
  const token = linkFromLastEmail();

  await db
    .update(schema.payoutAccountChanges)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where(eq(schema.payoutAccountChanges.userId, creatorId));

  const res = await app.inject({ method: "POST", url: "/payouts/confirm", payload: { token } });
  assert.equal(res.statusCode, 400);
  const now = await get("/me/payout-account?scope=creator", creator);
  assert.equal(now.json().account.accountNumber, "2222222222", "unmoved");
});

test("a change can be called off, and the link dies with it", async () => {
  await put("/me/payout-account", creator, { ...ACCOUNT, accountNumber: "4444444444" });
  const token = linkFromLastEmail();

  const off = await del("/me/payout-account/change?scope=creator", creator);
  assert.equal(off.statusCode, 200);
  assert.equal(off.json().pending, null);
  assert.equal(off.json().account.accountNumber, "2222222222");

  const res = await app.inject({ method: "POST", url: "/payouts/confirm", payload: { token } });
  assert.equal(res.statusCode, 400, "a cancelled change cannot be confirmed by its old link");
});

test("sending the letter again issues a new link and retires the old", async () => {
  clearLetters();
  await put("/me/payout-account", creator, { ...ACCOUNT, accountNumber: "5555555555" });
  const first = linkFromLastEmail();

  const again = await post("/me/payout-account/resend?scope=creator", creator, {});
  assert.equal(again.statusCode, 200);
  const second = linkFromLastEmail();
  assert.notEqual(first, second);
  assert.equal(letters.length, 2);

  assert.equal(
    (await app.inject({ method: "POST", url: "/payouts/confirm", payload: { token: first } })).statusCode,
    400
  );
  assert.equal(
    (await app.inject({ method: "POST", url: "/payouts/confirm", payload: { token: second } })).statusCode,
    200
  );
});

test("there is nothing to resend when nothing is waiting", async () => {
  const res = await post("/me/payout-account/resend?scope=creator", creator, {});
  assert.equal(res.statusCode, 409);
});

test("a creator and a print shop keep separate accounts", async () => {
  const shopAccount = {
    ...ACCOUNT,
    scope: "printer",
    kind: "company",
    fullName: "",
    nin: "",
    companyName: "iPrints Nigeria Limited",
    rcNumber: "RC 1234567",
    accountNumber: "7777777777",
    accountName: "IPRINTS NIGERIA LIMITED",
  };
  const made = await post("/me/payout-account", printer, shopAccount);
  assert.equal(made.statusCode, 200);
  assert.equal(made.json().account.accountNumber, "7777777777");
  assert.equal(made.json().account.kind, "company");

  // The creator's is untouched, and the printer cannot reach the creator's.
  const theirs = await get("/me/payout-account?scope=creator", creator);
  assert.equal(theirs.json().account.accountNumber, "5555555555");

  // A print shop has Studio too now, so asking for the creator scope is no
  // longer a 404. What matters was never the status: it is that the shop
  // gets its own empty creator account and not a sight of somebody else's.
  const crossed = await get("/me/payout-account?scope=creator", printer);
  assert.equal(crossed.statusCode, 200);
  assert.deepEqual(crossed.json(), { account: null, pending: null });

  const other = await get("/me/payout-account?scope=printer", creator);
  assert.equal(other.statusCode, 404, "a creator does not work for a shop");
});

test("a company keeps no person fields, and a person keeps no company fields", async () => {
  const held = await get("/me/payout-account?scope=printer", printer);
  const account = held.json().account;
  assert.equal(account.fullName, "");
  assert.equal(account.nin, "");
  assert.equal(account.companyName, "iPrints Nigeria Limited");

  const mine = (await get("/me/payout-account?scope=creator", creator)).json().account;
  assert.equal(mine.companyName, "");
  assert.equal(mine.rcNumber, "");
  assert.equal(mine.fullName, "Ola Oriola");
});

test("a bank code cannot be set from outside", async () => {
  await post("/me/payout-account", printer, { ...ACCOUNT, scope: "printer" }).catch(() => {});
  await put("/me/payout-account", printer, {
    ...ACCOUNT,
    scope: "printer",
    kind: "company",
    companyName: "iPrints Nigeria Limited",
    rcNumber: "RC 1234567",
    accountNumber: "8888888888",
    accountName: "IPRINTS NIGERIA LIMITED",
    bankCode: "058",
  });
  const [change] = await db
    .select()
    .from(schema.payoutAccountChanges)
    .where(eq(schema.payoutAccountChanges.userId, printerId));
  assert.equal(change.bankCode, null, "a wrong code is a payment into somebody else's account");
});

test("one person's link cannot confirm another person's change", async () => {
  // The printer has a change waiting from the test above. Its token
  // belongs to the printer, and confirming it must not touch the creator.
  const before = (await get("/me/payout-account?scope=creator", creator)).json().account;
  const token = linkFromLastEmail();
  await app.inject({ method: "POST", url: "/payouts/confirm", payload: { token } });

  const after = (await get("/me/payout-account?scope=creator", creator)).json().account;
  assert.equal(after.accountNumber, before.accountNumber);
  assert.equal(
    (await get("/me/payout-account?scope=printer", printer)).json().account.accountNumber,
    "8888888888"
  );
});

// Two holes a reviewer found after the above was written.

// EMAIL_DRIVER defaults to "console". A deployment that forgets to set it
// sends no mail at all and hands the confirm link back to the session that
// asked for the change, so the session alone could move where the money
// goes and the mailbox this whole design rests on would never be opened.
// One missing environment variable should not be able to do that, so the
// affordance is gated on NODE_ENV as well, and the NODE_ENV half is the
// one that has to hold.
test("the development shortcut is not offered in production, whatever the driver says", async () => {
  const { config } = await import("../src/config.js");
  const held = config.NODE_ENV;

  // A fresh account to change, so this does not disturb the cases above.
  const them = await signUp("gate@vantaorigin.test", "gatetest");
  await joinStudio("gate@vantaorigin.test");
  await post("/me/payout-account", them, ACCOUNT);

  try {
    config.NODE_ENV = "production";
    const res = await put("/me/payout-account", them, { ...SECOND, accountNumber: "1212121212" });
    assert.equal(res.statusCode, 200, "the change is still requested");

    const said = res.json();
    assert.equal(said.devConfirmUrl, undefined, "and the link is not handed back");
    assert.ok(
      !JSON.stringify(said).includes("payouts/confirm"),
      "nor anywhere else in the answer"
    );

    // The email still carries it, which is the whole point.
    assert.ok(linkFromLastEmail(), "the link is in the letter, where it belongs");
  } finally {
    config.NODE_ENV = held;
  }
});

// Honest about what these two cover.
//
// The real hole was the gap between reading the change and writing the
// account: nothing guarded the write, so a cancel or a resend landing in
// between was applied anyway. The route now claims the row with a
// conditional update first and only proceeds if it won.
//
// Neither test below reaches inside that gap. This one cancels before the
// confirm starts, so it exercises the read check that already existed; the
// next one fires two confirms at once, and PGlite runs them one after the
// other, so it cannot lose either. Both pass against the unguarded version.
// They are here as regression cover for behaviour that must stay true, not
// as proof of the fix, which is reasoned rather than demonstrated. Forcing
// the interleave needs a seam in the route that does not exist yet.
test("a change cancelled after the link was opened is not applied", async () => {
  const them = await signUp("race@vantaorigin.test", "racetest");
  await joinStudio("race@vantaorigin.test");
  await post("/me/payout-account", them, ACCOUNT);

  const asked = await put("/me/payout-account", them, { ...SECOND, accountNumber: "7777777777" });
  const token = tokenIn(asked);
  assert.ok(token);

  // They change their mind, by the other door, before the link is used.
  assert.equal((await del("/me/payout-account/change?scope=creator", them)).statusCode, 200);

  const tried = await app.inject({
    method: "POST",
    url: "/payouts/confirm",
    payload: { token },
  });
  assert.equal(tried.statusCode, 400, "a cancelled change cannot be confirmed");

  const now = (await get("/me/payout-account?scope=creator", them)).json();
  assert.equal(now.account.accountNumber, ACCOUNT.accountNumber, "the money did not move");
  assert.equal(now.pending, null);
});

// One link is one change. See the note above on what this can and cannot
// catch in this environment.
test("two confirms of the same link move the money once", async () => {
  const them = await signUp("twice@vantaorigin.test", "twicetest");
  await joinStudio("twice@vantaorigin.test");
  await post("/me/payout-account", them, ACCOUNT);

  const asked = await put("/me/payout-account", them, { ...SECOND, accountNumber: "6666666666" });
  const token = tokenIn(asked);

  const both = await Promise.all([
    app.inject({ method: "POST", url: "/payouts/confirm", payload: { token } }),
    app.inject({ method: "POST", url: "/payouts/confirm", payload: { token } }),
  ]);

  const won = both.filter((res) => res.statusCode === 200);
  assert.equal(won.length, 1, `exactly one should win, got ${both.map((r) => r.statusCode)}`);

  const now = (await get("/me/payout-account?scope=creator", them)).json();
  assert.equal(now.account.accountNumber, "6666666666");
  assert.equal(now.pending, null);
});
