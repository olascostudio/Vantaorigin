// A creator's own sales.
//
// The ledger was written from the first order and read by nothing, so the
// question these answer is simply whether a creator can see their own
// money. The ones that matter are the boundaries: that one creator never
// sees another's orders or another's share, and that naira and pounds are
// never added together into a number that is true of nothing.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile, rm } from "node:fs/promises";

const dataDir = ".pglite-creator-sales-test";
process.env.DATABASE_URL = `pglite://${dataDir}`;
process.env.NODE_ENV = "test";
process.env.EMAIL_DRIVER = "console";
process.env.ADMIN_EMAILS = "boss@vantaorigin.test";

const { buildApp } = await import("../src/app.js");
const { migrate } = await import("../src/db/migrate.js");
const { endConnection, db, schema } = await import("../src/db/client.js");
const { eq } = await import("drizzle-orm");

let app;
let admin;
let one;
let two;
let oneId;
let twoId;

const cookieFrom = (res) => {
  const header = res.headers["set-cookie"];
  const first = Array.isArray(header) ? header[0] : header;
  return first ? first.split(";")[0] : "";
};

const signUp = async (email, username) =>
  cookieFrom(
    await app.inject({ method: "POST", url: "/auth/signup", payload: { email, username, password: "supersecret1" } })
  );

const get = (url, cookie) => app.inject({ method: "GET", url, headers: { cookie } });

// An order placed straight into the tables. The checkout's own path is
// tested where it lives; what matters here is only that the reader finds
// the right rows and adds them up correctly.
async function placeOrder({ bookId, creatorId, currency, shareMinor, status, when }) {
  const [order] = await db
    .insert(schema.orders)
    .values({
      publicId: `ord-${Math.random().toString(36).slice(2, 10)}`,
      statusToken: `tok-${Math.random().toString(36).slice(2, 12)}`,
      countryCode: currency === "NGN" ? "NG" : "GB",
      currency,
      buyerName: "A Reader",
      buyerEmail: "reader@example.test",
      status,
      ...(when ? { createdAt: when } : {}),
    })
    .returning();

  await db.insert(schema.orderItems).values({
    orderId: order.id,
    bookId,
    creatorId,
    title: "Whatever",
    formatSlug: "pb-6x9-bw",
    pageCount: 100,
    quantity: 1,
    unitRetailMinor: shareMinor,
  });

  await db.insert(schema.ledgerEntries).values({
    orderId: order.id,
    party: "creator",
    partyUserId: creatorId,
    amountMinor: shareMinor,
    currency,
  });

  return order;
}

before(async () => {
  await migrate();
  app = await buildApp();
  admin = await signUp("boss@vantaorigin.test", "boss");
  one = await signUp("one@vantaorigin.test", "creatorone");
  two = await signUp("two@vantaorigin.test", "creatortwo");
  await db.update(schema.users).set({ emailVerifiedAt: new Date() });

  const people = await db.select().from(schema.users);
  oneId = people.find((row) => row.email === "one@vantaorigin.test").id;
  twoId = people.find((row) => row.email === "two@vantaorigin.test").id;

  await db.insert(schema.studioMembers).values([{ userId: oneId }, { userId: twoId }]).onConflictDoNothing();
});

after(async () => {
  await app.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

test("a creator with nothing sold gets zeroes, not an error", async () => {
  const res = await get("/me/studio/summary", one);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), {
    booksPublished: 0,
    booksTotal: 0,
    ordersThisMonth: 0,
    awaitingFulfilment: 0,
    heldMinor: {},
    recent: [],
  });
});

test("any account can ask, and a signed out one still cannot", async () => {
  // Every account has the studio now, so an uninvited one gets its own
  // empty dashboard rather than a 404.
  const newcomer = await signUp("outsider@vantaorigin.test", "outsider");
  await db.update(schema.users).set({ emailVerifiedAt: new Date() });
  assert.equal((await get("/me/studio/summary", newcomer)).statusCode, 200);
  assert.equal((await get("/me/studio/orders", newcomer)).statusCode, 200);

  // Signed out is still nobody, and that is a 401 rather than a 404,
  // because the answer is sign in and not the thing does not exist.
  assert.equal((await app.inject({ method: "GET", url: "/me/studio/orders" })).statusCode, 401);
});

test("an account held out of the studio cannot ask", async () => {
  const held = await signUp("held-sales@vantaorigin.test", "heldsales");
  await db.update(schema.users).set({ emailVerifiedAt: new Date() });

  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, "held-sales@vantaorigin.test"))
    .limit(1);
  await db.delete(schema.studioMembers).where(eq(schema.studioMembers.userId, user.id));

  assert.equal((await get("/me/studio/summary", held)).statusCode, 404);
  assert.equal((await get("/me/studio/orders", held)).statusCode, 404);
});

test("a creator sees their own orders and their own share, and nobody else's", async () => {
  const [mine] = await db
    .insert(schema.books)
    .values({
      publicId: "bk-mine",
      creatorId: oneId,
      title: "Mine",
      formatSlug: "pb-6x9-bw",
      pageCount: 100,
      status: "on_sale",
    })
    .returning();

  const [theirs] = await db
    .insert(schema.books)
    .values({
      publicId: "bk-theirs",
      creatorId: twoId,
      title: "Theirs",
      formatSlug: "pb-6x9-bw",
      pageCount: 100,
      status: "on_sale",
    })
    .returning();

  await placeOrder({ bookId: mine.id, creatorId: oneId, currency: "NGN", shareMinor: 400000, status: "paid" });
  await placeOrder({ bookId: theirs.id, creatorId: twoId, currency: "NGN", shareMinor: 999999, status: "paid" });

  const ours = await get("/me/studio/orders", one).then((r) => r.json());
  assert.equal(ours.orders.length, 1, "one order, not two");
  assert.equal(ours.orders[0].yourShareMinor, 400000);
  assert.deepEqual(ours.orders[0].titles, ["Mine"]);

  // The decisive one: the other creator's far larger share must not appear
  // anywhere in this answer.
  assert.ok(
    !JSON.stringify(ours).includes("999999"),
    "another creator's share must never reach this creator"
  );
  assert.ok(!JSON.stringify(ours).includes("Theirs"));

  const theirSide = await get("/me/studio/orders", two).then((r) => r.json());
  assert.equal(theirSide.orders.length, 1);
  assert.equal(theirSide.orders[0].yourShareMinor, 999999);
});

test("naira and pounds are held apart rather than added together", async () => {
  const [book] = await db.select().from(schema.books).where(eq(schema.books.publicId, "bk-mine"));
  await placeOrder({ bookId: book.id, creatorId: oneId, currency: "GBP", shareMinor: 500, status: "paid" });

  const summary = await get("/me/studio/summary", one).then((r) => r.json());
  assert.deepEqual(summary.heldMinor, { NGN: 400000, GBP: 500 });
  assert.equal(summary.booksPublished, 1);
  assert.equal(summary.ordersThisMonth, 2);
  assert.equal(summary.awaitingFulfilment, 2, "paid is not yet fulfilled");
});

test("a delivered order stops being held and stops awaiting fulfilment", async () => {
  const [book] = await db.select().from(schema.books).where(eq(schema.books.publicId, "bk-mine"));
  const done = await placeOrder({
    bookId: book.id,
    creatorId: oneId,
    currency: "NGN",
    shareMinor: 111111,
    // "delivered", not "completed". This test used to write a status the
    // system has never produced, so it passed while the real dashboard
    // held every share forever.
    status: "delivered",
  });
  assert.ok(done.publicId);

  const summary = await get("/me/studio/summary", one).then((r) => r.json());
  assert.equal(summary.heldMinor.NGN, 400000, "the delivered order's share is no longer held");
  assert.equal(summary.awaitingFulfilment, 2, "and it is not awaiting fulfilment either");

  // It is still one of their orders, though. Settled is not deleted.
  const list = await get("/me/studio/orders", one).then((r) => r.json());
  assert.equal(list.orders.length, 3);
});

test("two ledger lines against one order are summed, not overwritten", async () => {
  const [book] = await db.select().from(schema.books).where(eq(schema.books.publicId, "bk-mine"));
  const order = await placeOrder({
    bookId: book.id,
    creatorId: oneId,
    currency: "NGN",
    shareMinor: 300000,
    status: "paid",
  });

  // A correction is a second entry against the same order, never an edit to
  // the first, so the creator's share is the sum of both.
  await db.insert(schema.ledgerEntries).values({
    orderId: order.id,
    party: "creator",
    partyUserId: oneId,
    kind: "adjustment",
    amountMinor: -50000,
    currency: "NGN",
  });

  const list = await get("/me/studio/orders", one).then((r) => r.json());
  const row = list.orders.find((entry) => entry.publicId === order.publicId);
  assert.equal(row.yourShareMinor, 250000);
});

// The bug that made the test above pass while the dashboard was wrong.
//
// SETTLED and DONE named statuses the system has never written. Nothing
// caught it, because every test that exercised them wrote the status
// straight into the database. So this reads the route that actually moves
// an order and checks the dashboard speaks the same words.
test("the dashboard's idea of a finished order is the one the system can produce", async () => {
  const { ORDER_STATUSES } = await import("../src/routes/creator-sales.js");
  const source = await readFile(new URL("../src/routes/printer.js", import.meta.url), "utf8");

  // What the printer's route will accept, read from the route rather than
  // repeated here.
  //
  // Anchored on "status:" rather than on any z.enum in the file. The loose
  // version passed today because printer.js happens to hold exactly one
  // enum, and would have started failing on a trim size or a courier the
  // moment somebody added a second, which is a test that cries about
  // something it was never watching.
  const found = [...source.matchAll(/\bstatus:\s*z\.enum\(\[([^\]]*)\]\)/g)];
  assert.equal(found.length, 1, "one route moves an order; if that changed, read it again");

  const accepted = [...found[0][1].matchAll(/"([a-z_]+)"/g)].map((word) => word[1]);

  assert.ok(accepted.includes("in_production"), "the printer can start a job");
  assert.ok(accepted.includes("shipped"), "and ship it");

  for (const status of accepted) {
    assert.ok(
      ORDER_STATUSES.includes(status),
      `the printer can set "${status}" and the dashboard does not know the word`
    );
  }

  // And the two the dashboard treats as final are real ones.
  assert.ok(ORDER_STATUSES.includes("delivered"));
  assert.ok(ORDER_STATUSES.includes("cancelled"));
  assert.ok(!ORDER_STATUSES.includes("completed"), "nothing writes this");
  assert.ok(!ORDER_STATUSES.includes("refunded"), "nor this");

  // The sets themselves, not just the list beside them. Asserting only on
  // ORDER_STATUSES left the actual decision uncovered: somebody could put
  // "completed" back into SETTLED and this test would have shrugged.
  const { SETTLED, DONE } = await import("../src/routes/creator-sales.js");
  for (const [name, set] of [["SETTLED", SETTLED], ["DONE", DONE]]) {
    for (const status of set) {
      assert.ok(ORDER_STATUSES.includes(status), `${name} names "${status}", which nothing writes`);
    }
  }
  assert.ok(SETTLED.has("delivered"), "delivered money stops being held");
  assert.ok(!SETTLED.has("shipped"), "shipped is not delivered, and the money is not final");
  assert.ok(DONE.has("delivered"), "a delivered order is not awaiting fulfilment");
});
