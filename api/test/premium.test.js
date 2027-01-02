// Paying for Premium, against a pretend Polar that answers in the shapes its
// published spec gives.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { createHmac, randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";

const dataDir = ".pglite-premium-test";
const SECRET = `whsec_${Buffer.from("a polar secret for the tests").toString("base64")}`;
Object.assign(process.env, {
  DATABASE_URL: `pglite://${dataDir}`,
  NODE_ENV: "test",
  SITE_URL: "https://www.vantaorigin.test",
  CREATOR_EMAILS: "on",
  EMAIL_DRIVER: "resend",
  RESEND_API_KEY: "test",
  API_PUBLIC_URL: "https://api.vantaorigin.test",
  POLAR_SERVER: "sandbox",
  POLAR_ACCESS_TOKEN: "test-token",
  POLAR_WEBHOOK_SECRET: SECRET,
  POLAR_PRODUCT_MONTH: "product-month",
  POLAR_PRODUCT_YEAR: "product-year",
});

const { config } = await import("../src/config.js");
const { buildApp } = await import("../src/app.js");
const { migrate } = await import("../src/db/migrate.js");
const { db, endConnection } = await import("../src/db/client.js");
const { creatorEmails, creatorMail, creatorSubscriptions, premiumGone, premiumSubscriptions, users } = await import("../src/db/schema.js");
const { queue, standing } = await import("../src/creator-emails.js");
const { catchUp, record } = await import("../src/premium.js");
const { whyClosed } = await import("../src/adapters/polar.js");

let app;
const realFetch = globalThis.fetch;
let polar; // id -> subscription, as Polar holds it
let calls;
let broken; // (method, path, body) => status, to make a call fail

let asked = 0;
const ask = (method, url, who, payload, headers = {}) =>
  app.inject({
    method,
    url,
    headers: {
      "x-forwarded-for": `10.1.${(asked += 1) >> 8}.${asked & 255}`,
      ...(who ? { cookie: who.cookie } : {}),
      ...headers,
    },
    ...(payload ? { payload } : {}),
  });

let made = 0;
const person = async () => {
  const username = `payer${(made += 1)}`;
  const email = `${username}@vantaorigin.test`;
  const res = await ask("POST", "/auth/signup", null, { email, username, password: "supersecret1" });
  const [row] = await db
    .update(users)
    .set({ emailVerifiedAt: new Date() })
    .where(eq(users.email, email))
    .returning();
  return { id: row.id, email, cookie: [res.headers["set-cookie"]].flat()[0].split(";")[0] };
};

const DAY = 86400_000;
const at = (ms) => new Date(Date.now() + ms).toISOString();
const subscribe = (who, extra = {}) => {
  const id = randomUUID();
  polar.set(id, {
    id,
    created_at: at(-DAY),
    modified_at: at(-DAY),
    status: "active",
    current_period_end: at(30 * DAY),
    cancel_at_period_end: false,
    ended_at: null,
    customer_id: `customer-${who.id}`,
    product_id: "product-month",
    metadata: { user_id: who.id },
    customer: { external_id: who.id },
    ...extra,
  });
  return id;
};
const change = (id, extra) => polar.set(id, { ...polar.get(id), modified_at: at(0), ...extra });

const hook = (id, { type = "subscription.updated", key = SECRET, age = 0, body } = {}) => {
  const raw = body ?? JSON.stringify({ type, data: { id } });
  const eventId = randomUUID();
  const stamp = String(Math.floor(Date.now() / 1000) - age);
  const secret = Buffer.isBuffer(key) ? key : Buffer.from(key.slice(6), "base64");
  return ask("POST", "/webhooks/polar", null, raw, {
    "content-type": "application/json",
    "webhook-id": eventId,
    "webhook-timestamp": stamp,
    "webhook-signature": `v1,${createHmac("sha256", secret).update(`${eventId}.${stamp}.${raw}`).digest("base64")}`,
  });
};
const mine = async (who) => (await ask("GET", "/me/premium", who)).json();

before(async () => {
  await migrate();
  app = await buildApp();
  globalThis.fetch = async (url, { method, body, headers }) => {
    // The sign-up codes. Not what is being tested here.
    if (String(url) === "https://api.resend.com/emails") return Response.json({ id: randomUUID() });
    const { origin, pathname, searchParams } = new URL(url);
    assert.equal(origin, "https://sandbox-api.polar.sh");
    assert.equal(headers.authorization, "Bearer test-token");
    const sent = body ? JSON.parse(body) : undefined;
    calls.push({ method, pathname, sent });
    const bad = broken(method, pathname, sent);
    if (bad) return Response.json({ error: "no" }, { status: bad });
    const id = pathname.match(/^\/v1\/subscriptions\/(.+)$/)?.[1];
    if (id) {
      const found = polar.get(id);
      if (!found) return Response.json({}, { status: 404 });
      if (method === "DELETE" && (found.ended_at || found.status === "unpaid")) {
        return Response.json({ error: "AlreadyCanceledSubscription", detail: "" }, { status: 403 });
      }
      if (method === "DELETE") change(id, { status: "canceled", ended_at: at(0) });
      return Response.json(polar.get(id));
    }
    if (pathname === "/v1/subscriptions/") {
      const user = searchParams.get("metadata[user_id]");
      if (!user) {
        assert.equal(searchParams.get("sorting"), "-started_at");
        return Response.json({ items: [...polar.values()] });
      }
      return Response.json({ items: [...polar.values()].filter((one) => one.metadata.user_id === user) });
    }
    if (pathname === "/v1/checkouts/") return Response.json({ url: "https://polar.test/pay" }, { status: 201 });
    if (pathname === "/v1/customer-sessions/") {
      return Response.json({ customer_portal_url: "https://polar.test/portal" }, { status: 201 });
    }
    throw new Error(`unexpected ${method} ${pathname}`);
  };
});
beforeEach(() => {
  polar = new Map();
  calls = [];
  broken = () => null;
  Object.assign(config, { POLAR_ACCESS_TOKEN: "test-token", POLAR_SERVER: "sandbox", POLAR_WEBHOOK_SECRET: SECRET });
});
after(async () => {
  globalThis.fetch = realFetch;
  await app.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

test("the button opens Polar's page for the right product, marked with whose it is", async () => {
  const who = await person();
  const res = await ask("POST", "/me/premium/checkout", who, { every: "year" });
  assert.deepEqual(res.json(), { url: "https://polar.test/pay" });
  const { sent } = calls.at(-1);
  assert.deepEqual(sent.products, ["product-year"]);
  assert.equal(sent.metadata.user_id, who.id);
  assert.equal(sent.external_customer_id, who.id);
  assert.equal(sent.customer_email, who.email);
  assert.equal(sent.success_url, "https://www.vantaorigin.test/premium?paid=1");

  await ask("POST", "/me/premium/checkout", who, { every: "month" });
  assert.deepEqual(calls.at(-1).sent.products, ["product-month"]);
  assert.equal((await ask("POST", "/me/premium/checkout", who, { every: "week" })).statusCode, 400);
  assert.equal((await ask("POST", "/me/premium/checkout", null, { every: "month" })).statusCode, 401);
});

test("an address Polar turns down is left for them to type", async () => {
  const who = await person();
  broken = (method, path, sent) => (sent?.customer_email ? 422 : null);
  assert.equal((await ask("POST", "/me/premium/checkout", who, { every: "month" })).statusCode, 200);
  assert.equal(calls.at(-1).sent.customer_email, undefined);
});

test("paying gives Premium, and the emails that come with it", async () => {
  const who = await person();
  assert.equal((await mine(who)).plan, "free");
  const id = subscribe(who);
  assert.equal((await hook(id, { type: "subscription.created" })).statusCode, 200);

  const now = await mine(who);
  assert.equal(now.plan, "premium");
  assert.equal(now.paid.every, "month");
  assert.equal(now.paid.ending, false);
  const { allowance } = await standing(who.id);
  assert.equal(allowance.limit, 8);
  assert.equal(allowance.reach, 2000);

  // Twice is the same as once.
  await hook(id);
  assert.equal((await db.select().from(premiumSubscriptions).where(eq(premiumSubscriptions.userId, who.id))).length, 1);
});

test("coming back from paying works before the webhook does", async () => {
  const who = await person();
  subscribe(who, { product_id: "product-year" });
  const res = await ask("POST", "/me/premium/check", who);
  assert.equal(res.json().plan, "premium");
  assert.equal(res.json().paid.every, "year");
});

test("nobody pays twice, even from a second tab", async () => {
  const who = await person();
  subscribe(who);
  assert.equal((await ask("POST", "/me/premium/checkout", who, { every: "month" })).statusCode, 409);
  assert.ok(!calls.some((call) => call.pathname === "/v1/checkouts/"));
});

test("cancelling keeps Premium until the time paid for runs out", async () => {
  const who = await person();
  const id = subscribe(who);
  change(id, { cancel_at_period_end: true });
  await hook(id, { type: "subscription.canceled" });
  const now = await mine(who);
  assert.equal(now.plan, "premium");
  assert.equal(now.paid.ending, true);

  change(id, { status: "canceled", ended_at: at(0) });
  await hook(id, { type: "subscription.revoked" });
  assert.deepEqual([(await mine(who)).plan, (await mine(who)).paid], ["free", null]);
  assert.equal((await standing(who.id)).allowance.limit, 2);
});

test("a failed card keeps Premium while Polar tries again, and unpaid does not", async () => {
  const who = await person();
  const id = subscribe(who, { status: "past_due" });
  await hook(id);
  assert.deepEqual([(await mine(who)).plan, (await mine(who)).paid.late], ["premium", true]);
  change(id, { status: "unpaid" });
  await hook(id);
  assert.deepEqual([(await mine(who)).plan, (await mine(who)).paid?.late], ["free", undefined]);
});

test("an older answer never overwrites a newer one", async () => {
  const who = await person();
  const id = subscribe(who);
  change(id, { status: "canceled", ended_at: at(0) });
  await hook(id);
  polar.set(id, { ...polar.get(id), status: "active", ended_at: null, modified_at: at(-DAY) });
  await hook(id);
  assert.equal((await mine(who)).plan, "free");
});

test("Premium given by hand survives a payment ending", async () => {
  const who = await person();
  await db.insert(creatorMail).values({ userId: who.id, plan: "premium" });
  const id = subscribe(who);
  await hook(id);
  change(id, { status: "canceled", ended_at: at(0) });
  await hook(id);
  assert.equal((await mine(who)).plan, "premium");
});

test("only Polar is believed", async () => {
  const who = await person();
  const id = subscribe(who);
  const wrong = [
    await hook(id, { key: Buffer.from("somebody else entirely!!") }),
    await hook(id, { age: 3600 }),
    await ask("POST", "/webhooks/polar", null, JSON.stringify({ type: "subscription.created", data: { id } }), {
      "content-type": "application/json",
    }),
  ];
  for (const res of wrong) assert.equal(res.statusCode, 401);

  // No secret is no way in, and neither is an empty or a short one.
  for (const secret of ["", "whsec_", "whsec_YQ=="]) {
    config.POLAR_WEBHOOK_SECRET = secret;
    const key = Buffer.from(secret.slice(6), "base64");
    assert.equal((await hook(id, { key })).statusCode, 401);
  }
  assert.equal((await mine(who)).plan, "free");
});

test("the older way Polar signed is read too", async () => {
  const who = await person();
  const id = subscribe(who);
  assert.equal((await hook(id, { key: Buffer.from(SECRET) })).statusCode, 200);
  assert.equal((await mine(who)).plan, "premium");
});

test("something else sold, or nobody's, gives nothing", async () => {
  const who = await person();
  const other = subscribe(who, { product_id: "a-sticker-pack" });
  const nobody = subscribe({ id: randomUUID() });
  const nonsense = subscribe(who, { metadata: { user_id: "1 OR 1=1" }, customer: null });
  for (const id of [other, nobody, nonsense]) assert.equal((await hook(id)).json().kept, false);
  assert.equal((await hook("x", { type: "order.paid" })).json().ignored, true);
  assert.equal((await mine(who)).plan, "free");
});

test("when Polar cannot be reached it is asked to try again", async () => {
  const who = await person();
  const id = subscribe(who);
  broken = () => 500;
  assert.equal((await hook(id)).statusCode, 503);
  const res = await ask("POST", "/me/premium/checkout", who, { every: "month" });
  assert.equal(res.statusCode, 502);
  assert.doesNotMatch(res.body, /token|500/i);
});

test("the card page is only for somebody who pays", async () => {
  const who = await person();
  assert.equal((await ask("POST", "/me/premium/manage", who)).statusCode, 404);
  await hook(subscribe(who));
  const res = await ask("POST", "/me/premium/manage", who);
  assert.deepEqual(res.json(), { url: "https://polar.test/portal" });
  assert.equal(calls.at(-1).sent.customer_id, `customer-${who.id}`);
});

test("a lost message is caught after the paid time runs out", async () => {
  const who = await person();
  const id = subscribe(who, { current_period_end: at(-2 * DAY) });
  await hook(id);
  // Too old to be among the newest, so only its own row can bring it up.
  const newest = globalThis.fetch;
  globalThis.fetch = (url, options) =>
    String(url).includes("sorting") ? Response.json({ items: [] }) : newest(url, options);
  change(id, { status: "canceled", ended_at: at(0) });
  await catchUp();
  assert.equal((await mine(who)).plan, "free");

  const gone = await person();
  const lost = subscribe(gone, { current_period_end: at(-2 * DAY) });
  await hook(lost);
  polar.delete(lost);
  await catchUp();
  globalThis.fetch = newest;
  assert.equal((await mine(gone)).plan, "free");
});

test("deleting an account stops the payments first, or does not happen", async () => {
  const who = await person();
  const id = subscribe(who);
  await hook(id);
  broken = (method) => (method === "DELETE" ? 500 : null);
  const refused = await ask("DELETE", "/me", who, { password: "supersecret1" });
  assert.equal(refused.statusCode, 502);
  assert.equal((await db.select().from(users).where(eq(users.id, who.id))).length, 1);

  broken = () => null;
  assert.equal((await ask("DELETE", "/me", who, { password: "supersecret1" })).statusCode, 200);
  assert.ok(polar.get(id).ended_at);
  assert.equal((await db.select().from(users).where(eq(users.id, who.id))).length, 0);

  // Somebody who never paid is not held up by Polar being down.
  const free = await person();
  broken = () => 500;
  assert.equal((await ask("DELETE", "/me", free, { password: "supersecret1" })).statusCode, 200);
});

test("a payment that lands after the account is deleted is stopped", async () => {
  const paidAfter = async (find) => {
    const who = await person();
    assert.equal((await ask("DELETE", "/me", who, { password: "supersecret1" })).statusCode, 200);
    const id = subscribe(who);
    await find(id);
    assert.ok(polar.get(id).ended_at, "still charging");
  };
  await paidAfter((id) => hook(id));
  await paidAfter(() => catchUp()); // and when that message is lost

  // Polar will not stop it yet: say so, and it asks again.
  const who = await person();
  await ask("DELETE", "/me", who, { password: "supersecret1" });
  const id = subscribe(who);
  broken = (method) => (method === "DELETE" ? 409 : null);
  assert.equal((await hook(id)).statusCode, 503);

  // An id never seen here is left alone. It may be another server's.
  broken = () => null;
  const stranger = subscribe({ id: randomUUID() });
  await hook(stranger);
  assert.equal(polar.get(stranger).ended_at, null);
});

test("an account deleted while a setting was missing is still remembered", async () => {
  const who = await person();
  const product = config.POLAR_PRODUCT_YEAR;
  config.POLAR_PRODUCT_YEAR = "";
  assert.equal((await ask("DELETE", "/me", who, { password: "supersecret1" })).statusCode, 200);
  config.POLAR_PRODUCT_YEAR = product;
  const id = subscribe(who);
  await hook(id);
  assert.ok(polar.get(id).ended_at);
});

test("a failed list does not stop the rest of the hourly look", async () => {
  const who = await person();
  const id = subscribe(who, { current_period_end: at(-2 * DAY) });
  await hook(id);
  change(id, { status: "canceled", ended_at: at(0) });
  broken = (method, path) => (path === "/v1/subscriptions/" ? 422 : null);
  await catchUp();
  assert.equal((await mine(who)).plan, "free");
});

test("deleted ids are forgotten after fourteen days", async () => {
  const old = randomUUID();
  const recent = randomUUID();
  await db.insert(premiumGone).values([{ userId: old, goneAt: new Date(Date.now() - 15 * DAY) }, { userId: recent }]);
  await catchUp();
  const left = (await db.select().from(premiumGone)).map((row) => row.userId);
  assert.ok(left.includes(recent) && !left.includes(old));
});

test("somebody Polar gave up on can leave, or buy it again", async () => {
  const who = await person();
  await hook(subscribe(who, { status: "unpaid" }));
  assert.equal((await ask("POST", "/me/premium/checkout", who, { every: "month" })).statusCode, 200);
  assert.equal((await ask("DELETE", "/me", who, { password: "supersecret1" })).statusCode, 200);
});

test("a half finished payment is stopped with the account too", async () => {
  const who = await person();
  const id = subscribe(who, { status: "incomplete" });
  await hook(id);
  assert.equal((await ask("DELETE", "/me", who, { password: "supersecret1" })).statusCode, 200);
  assert.ok(polar.get(id).ended_at);
});

test("Premium turns on by itself when every message was lost", async () => {
  const who = await person();
  subscribe(who);
  await catchUp();
  assert.equal((await mine(who)).plan, "premium");
});

test("two first messages at once leave the newer one", async () => {
  const who = await person();
  const id = subscribe(who);
  const now = polar.get(id);
  await Promise.all([record({ ...now, status: "incomplete", modified_at: at(-2 * DAY) }), record(now)]);
  assert.equal((await mine(who)).plan, "premium");
});

test("Polar being down does not hide Premium that is already on", async () => {
  const who = await person();
  await hook(subscribe(who));
  broken = () => 500;
  assert.equal((await ask("POST", "/me/premium/check", who)).json().plan, "premium");
});

test("while payments are closed, a webhook gives nothing", async () => {
  const who = await person();
  const id = subscribe(who);
  const product = config.POLAR_PRODUCT_YEAR;
  config.POLAR_PRODUCT_YEAR = "";
  assert.equal((await hook(id)).statusCode, 503);
  config.POLAR_PRODUCT_YEAR = product;
  assert.equal((await mine(who)).plan, "free");
});

test("a paying creator's third email goes, and to more than a hundred people", async () => {
  const who = await person();
  const people = await db
    .insert(users)
    .values(
      Array.from({ length: 120 }, (_, i) => ({
        email: `fan${i}@readers.test`,
        username: `fan${i}`,
        passwordHash: "x".repeat(60),
        emailVerifiedAt: new Date(),
      }))
    )
    .returning({ id: users.id });
  await db.insert(creatorSubscriptions).values(
    people.map(({ id }) => ({ creatorId: who.id, subscriberId: id, status: "subscribed", consentAt: new Date(), token: randomUUID() }))
  );
  const letter = (extra) =>
    db.insert(creatorEmails).values({ creatorId: who.id, subject: "Hi", body: "<p>Chapter four.</p>", ...extra }).returning();
  await letter({ status: "sent", queuedAt: new Date() });
  await letter({ status: "sent", queuedAt: new Date() });
  const [third] = await letter({});
  await assert.rejects(queue({ id: who.id }, third.id), /all 2 emails/);

  await hook(subscribe(who));
  await queue({ id: who.id }, third.id);
  const [sent] = await db.select().from(creatorEmails).where(eq(creatorEmails.id, third.id));
  assert.equal(sent.recipientCount, 120);
});

test("the Monday report knows who pays", async () => {
  const { paysFor } = await import("../src/premium.js");
  const pays = await person();
  const free = await person();
  await hook(subscribe(pays));
  const answer = await db.execute(sql`SELECT u.id, ${paysFor(sql`u.id`)} AS pays FROM users u WHERE u.id IN (${pays.id}::uuid, ${free.id}::uuid)`);
  const by = Object.fromEntries(answer.rows.map((row) => [row.id, row.pays]));
  assert.deepEqual([by[pays.id], by[free.id]], [true, false]);
});

test("payments stay closed until everything is set, and pretend money never opens the real site", async () => {
  assert.equal(whyClosed(false), null);
  assert.match(whyClosed(true), /pretend money/);
  config.POLAR_SERVER = "production";
  assert.equal(whyClosed(true), null);
  config.POLAR_WEBHOOK_SECRET = "";
  assert.match(whyClosed(true), /WEBHOOK_SECRET/);
  config.POLAR_ACCESS_TOKEN = "";
  assert.ok(whyClosed(false));
  assert.deepEqual((await ask("GET", "/premium")).json(), { open: false });
  const who = await person();
  assert.equal((await ask("POST", "/me/premium/checkout", who, { every: "month" })).statusCode, 409);
  assert.equal(calls.length, 0);
});
