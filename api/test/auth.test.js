// The whole sign-up, verify, sign-in and reset flow against a real Postgres
// (PGlite: the same engine compiled to WebAssembly, so no container needed).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";

const dataDir = ".pglite-auth-test";
process.env.DATABASE_URL = `pglite://${dataDir}`;
process.env.NODE_ENV = "test";
process.env.EMAIL_DRIVER = "console";

const { buildApp } = await import("../src/app.js");
const { migrate } = await import("../src/db/migrate.js");
const { endConnection } = await import("../src/db/client.js");

let app;
// The code sign-up sent: asking for another one straight away is refused.
let signUpCode;
const account = { email: "creator@vantaorigin.test", password: "supersecret1", username: "creator" };

before(async () => {
  await migrate();
  app = await buildApp();
});

after(async () => {
  await app.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

const cookieFrom = (res) => {
  const header = res.headers["set-cookie"];
  const first = Array.isArray(header) ? header[0] : header;
  return first ? first.split(";")[0] : "";
};

test("sign up creates an account and signs the creator in", async () => {
  const res = await app.inject({ method: "POST", url: "/auth/signup", payload: account });
  assert.equal(res.statusCode, 201);

  const body = res.json();
  assert.equal(body.user.email, account.email);
  assert.equal(body.user.username, "@creator");
  assert.equal(body.user.emailVerified, false);
  assert.match(body.devCode, /^\d{4}$/);
  signUpCode = body.devCode;

  const me = await app.inject({
    method: "GET",
    url: "/auth/me",
    headers: { cookie: cookieFrom(res) },
  });
  assert.equal(me.json().user.email, account.email);
});

test("the same email cannot be used twice", async () => {
  const res = await app.inject({ method: "POST", url: "/auth/signup", payload: account });
  assert.equal(res.statusCode, 409);
});

test("a wrong code is refused and the right one verifies the email", async () => {
  const signIn = await app.inject({
    method: "POST",
    url: "/auth/signin",
    payload: { email: account.email, password: account.password },
  });
  const cookie = cookieFrom(signIn);

  // Another code cannot be had yet, so the one from sign-up is the live one.
  const tooSoon = await app.inject({
    method: "POST",
    url: "/auth/resend-code",
    headers: { cookie },
  });
  assert.equal(tooSoon.statusCode, 429);
  assert.ok(tooSoon.json().retryAfter > 0);

  const code = signUpCode;

  const wrong = await app.inject({
    method: "POST",
    url: "/auth/verify-email",
    headers: { cookie },
    payload: { code: code === "0000" ? "1111" : "0000" },
  });
  assert.equal(wrong.statusCode, 400);

  const right = await app.inject({
    method: "POST",
    url: "/auth/verify-email",
    headers: { cookie },
    payload: { code },
  });
  assert.equal(right.statusCode, 200);

  const me = await app.inject({ method: "GET", url: "/auth/me", headers: { cookie } });
  assert.equal(me.json().user.emailVerified, true);
});

test("a wrong password is refused", async () => {
  const res = await app.inject({
    method: "POST",
    url: "/auth/signin",
    payload: { email: account.email, password: "not-the-password" },
  });
  assert.equal(res.statusCode, 401);
  assert.match(res.json().error, /incorrect/i);
});

test("signing out ends the session", async () => {
  const signIn = await app.inject({
    method: "POST",
    url: "/auth/signin",
    payload: { email: account.email, password: account.password },
  });
  const cookie = cookieFrom(signIn);

  await app.inject({ method: "POST", url: "/auth/signout", headers: { cookie } });

  const me = await app.inject({ method: "GET", url: "/auth/me", headers: { cookie } });
  assert.equal(me.json().user, null);
});

test("a forgotten password can be reset with the emailed code", async () => {
  const forgot = await app.inject({
    method: "POST",
    url: "/auth/forgot-password",
    payload: { email: account.email },
  });
  const code = forgot.json().devCode;

  const check = await app.inject({
    method: "POST",
    url: "/auth/check-reset-code",
    payload: { email: account.email, code },
  });
  assert.equal(check.statusCode, 200);

  const reset = await app.inject({
    method: "POST",
    url: "/auth/reset-password",
    payload: { email: account.email, code, password: "brand-new-pass" },
  });
  assert.equal(reset.statusCode, 200);

  const oldPassword = await app.inject({
    method: "POST",
    url: "/auth/signin",
    payload: { email: account.email, password: account.password },
  });
  assert.equal(oldPassword.statusCode, 401);

  const newPassword = await app.inject({
    method: "POST",
    url: "/auth/signin",
    payload: { email: account.email, password: "brand-new-pass" },
  });
  assert.equal(newPassword.statusCode, 200);
});

test("an unknown email still answers ok, so accounts stay private", async () => {
  const res = await app.inject({
    method: "POST",
    url: "/auth/forgot-password",
    payload: { email: "nobody@vantaorigin.test" },
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().devCode, undefined);
});

// Signing in with the name you chose, not the address somebody else chose
// for you. A print shop never types an email: the invitation goes to the
// address on their application, and the end of it asks for a username and a
// password. Those are the two things they have.
const invited = {
  email: "shop@vantaorigin.test",
  password: "supersecret1",
  username: "PrintShop",
};

test("an account can be signed in to by username as well as by email", async () => {
  const made = await app.inject({ method: "POST", url: "/auth/signup", payload: invited });
  assert.equal(made.statusCode, 201);
  assert.equal(made.json().user.username, "@PrintShop");

  const byEmail = await app.inject({
    method: "POST",
    url: "/auth/signin",
    payload: { email: invited.email, password: invited.password },
  });
  assert.equal(byEmail.statusCode, 200);

  const byUsername = await app.inject({
    method: "POST",
    url: "/auth/signin",
    payload: { email: "@PrintShop", password: invited.password },
  });
  assert.equal(byUsername.statusCode, 200);
  assert.equal(byUsername.json().user.email, invited.email);
});

test("the @ and the capitals are optional in a username", async () => {
  for (const typed of ["PrintShop", "@printshop", "printshop", " @PRINTSHOP "]) {
    const res = await app.inject({
      method: "POST",
      url: "/auth/signin",
      payload: { email: typed, password: invited.password },
    });
    assert.equal(res.statusCode, 200, `${typed} did not sign in`);
    assert.equal(res.json().user.email, invited.email);
  }
});

test("a username nobody holds answers exactly like a wrong password", async () => {
  const unknown = await app.inject({
    method: "POST",
    url: "/auth/signin",
    payload: { email: "@nobody_at_all", password: invited.password },
  });
  const wrong = await app.inject({
    method: "POST",
    url: "/auth/signin",
    payload: { email: invited.username, password: "not-the-password" },
  });

  assert.equal(unknown.statusCode, 401);
  assert.equal(wrong.statusCode, 401);
  // The same words both ways. A different message either way would say
  // whether the name exists, which is the thing this form must not say.
  assert.equal(unknown.json().error, wrong.json().error);
});

test("an address is never read as a username, or the other way round", async () => {
  // normaliseHandle would turn this into "@shop@vantaorigin.test", which no
  // username can be, so it must not find the account by the handle route.
  const asHandle = await app.inject({
    method: "POST",
    url: "/auth/signin",
    payload: { email: "@shop@vantaorigin.test", password: invited.password },
  });
  assert.equal(asHandle.statusCode, 401);
});
