// Recording a payment that arrived some other way.
//
// Until this existed nothing anywhere moved an order off pending_payment,
// which meant the whole second half of the business was unreachable: the
// print shop saw the job in its queue and got a 409 trying to start it,
// nothing shipped, and the creator's dashboard counted nothing as awaiting
// fulfilment. The test that matters most here is the last one, which walks
// the order from bought to printing, because that is the stretch that was
// broken and no other test covers it.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";

const dataDir = ".pglite-orders-admin-test";
process.env.DATABASE_URL = `pglite://${dataDir}`;
process.env.NODE_ENV = "test";
process.env.EMAIL_DRIVER = "console";
process.env.ADMIN_EMAILS = "boss@vantaorigin.test";

const { buildApp } = await import("../src/app.js");
const { migrate } = await import("../src/db/migrate.js");
const { endConnection, db, schema } = await import("../src/db/client.js");
const { eq } = await import("drizzle-orm");
const { AGREEMENT_VERSION } = await import("../src/distribution/print-agreement.js");

let app;
let admin;
let creator;
let shopkeeper;
let shopId;
let onSale;

const cookieFrom = (res) => {
  const header = res.headers["set-cookie"];
  const first = Array.isArray(header) ? header[0] : header;
  return first ? first.split(";")[0] : "";
};

const signUp = async (email, username) =>
  cookieFrom(
    await app.inject({
      method: "POST",
      url: "/auth/signup",
      payload: { email, username, password: "supersecret1" },
    })
  );

const post = (url, cookie, payload) =>
  app.inject({ method: "POST", url, headers: cookie ? { cookie } : {}, payload });

const get = (url, cookie) =>
  app.inject({ method: "GET", url, headers: cookie ? { cookie } : {} });

const patch = (url, cookie, payload) =>
  app.inject({ method: "PATCH", url, headers: cookie ? { cookie } : {}, payload });

const ADDRESS = { line1: "12 Awolowo Road", city: "Lagos" };

const buyOne = () =>
  app
    .inject({
      method: "POST",
      url: "/orders",
      payload: {
        bookId: onSale.publicId,
        countryCode: "NG",
        quantity: 1,
        buyerName: "A Reader",
        buyerEmail: "reader@example.test",
        address: ADDRESS,
      },
    })
    .then((r) => r.json());

before(async () => {
  await migrate();
  app = await buildApp();
  admin = await signUp("boss@vantaorigin.test", "boss");
  creator = await signUp("creator@vantaorigin.test", "acreator");
  shopkeeper = await signUp("shop@vantaorigin.test", "ashop");
  await db.update(schema.users).set({ emailVerifiedAt: new Date() });
  await db.update(schema.countries).set({ enabled: true });

  // Studio is invitation only on this branch, and a book cannot be made
  // without it.
  for (const person of await db.select().from(schema.users)) {
    await db.insert(schema.studioMembers).values({ userId: person.id }).onConflictDoNothing();
  }

  const printer = await post("/admin/distribution/printers", admin, {
    name: "Printfactory",
    countryCode: "NG",
  }).then((r) => r.json());

  shopId = printer.id;

  // The shop's own account, which is what the invite flow ends up making.
  // Made directly here because this file is about what happens after an
  // order exists, not about how a shop signs up.
  const [shopUser] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, "shop@vantaorigin.test"))
    .limit(1);
  await db.insert(schema.printerUsers).values({
    printerId: printer.id,
    userId: shopUser.id,
    // The agreement they would have accepted on the way in.
    agreementVersion: AGREEMENT_VERSION,
  });

  await post("/admin/distribution/printer-costs", admin, {
    printerId: printer.id,
    formatSlug: "pb-6x9-bw",
    minQuantity: 1,
    unitCostMinor: "320000",
    isPlaceholder: false,
  });

  await post("/admin/distribution/delivery-rates", admin, {
    countryCode: "NG",
    parcelCostMinor: "150000",
    extraCopyMinor: "20000",
    estDaysMin: 2,
    estDaysMax: 4,
    courier: "GIG Logistics",
    isPlaceholder: false,
  });

  onSale = await post("/me/books", creator, {
    title: "Killionaire",
    formatSlug: "pb-6x9-bw",
    pageCount: 120,
  }).then((r) => r.json());

  const quoted = await get(`/me/books/${onSale.publicId}/quote`, creator).then((r) => r.json());
  const ng = quoted.countries.find((c) => c.countryCode === "NG");

  await app.inject({
    method: "PUT",
    url: `/me/books/${onSale.publicId}/price`,
    headers: { cookie: creator },
    payload: { countryCode: "NG", retailMinor: String(ng.floorMinor + 300000) },
  });

  await db
    .update(schema.books)
    .set({ status: "on_sale" })
    .where(eq(schema.books.publicId, onSale.publicId));
});

after(async () => {
  await app.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

// ---- who may look ---------------------------------------------------------

test("only an admin sees the orders", async () => {
  assert.equal((await get("/admin/orders", creator)).statusCode, 404);
  assert.equal((await get("/admin/orders")).statusCode, 401);
  assert.equal((await get("/admin/orders", admin)).statusCode, 200);
});

test("only an admin can record a payment", async () => {
  const order = await buyOne();
  const res = await post(`/admin/orders/${order.publicId}/payment`, creator, { reference: "x" });

  // Not found rather than refused, the same as everywhere else in here, so
  // the answer says nothing about whether the order exists.
  assert.equal(res.statusCode, 404);
});

test("the admin list never carries the buyer's status token", async () => {
  await buyOne();
  const res = await get("/admin/orders", admin);
  const body = res.json();

  assert.ok(body.orders.length > 0);
  // That token is the only thing standing between a shared link and
  // somebody else's order, so it has no business on this screen.
  for (const order of body.orders) {
    assert.equal(order.statusToken, undefined);
  }
  assert.ok(!JSON.stringify(body).includes("statusToken"));
});

// ---- recording it ---------------------------------------------------------

test("recording a payment moves the order and says who said so", async () => {
  const order = await buyOne();
  assert.equal(order.status, "pending_payment");

  const res = await post(`/admin/orders/${order.publicId}/payment`, admin, {
    reference: "TRF-99812",
    note: "Transfer landed this morning.",
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.json().status, "paid");
  assert.equal(res.json().providerReference, "TRF-99812");
  // Named rather than assumed, so the day a provider is connected the two
  // can be told apart.
  assert.equal(res.json().paymentProvider, "bank_transfer");

  const seen = await get(`/admin/orders/${order.publicId}`, admin);
  const [event] = seen.json().events;
  assert.equal(event.status, "paid");
  assert.equal(event.actor, "admin");
  assert.match(event.note, /boss@vantaorigin\.test/);
  assert.match(event.note, /TRF-99812/);
});

test("a payment needs a reference", async () => {
  const order = await buyOne();

  for (const bad of [{}, { reference: "" }, { reference: "   " }, { reference: 12 }]) {
    const res = await post(`/admin/orders/${order.publicId}/payment`, admin, bad);
    assert.equal(res.statusCode, 400, `${JSON.stringify(bad)} should be refused`);
  }

  // And none of them moved it.
  assert.equal((await get(`/admin/orders/${order.publicId}`, admin)).json().status, "pending_payment");
});

test("recording it twice does not record it twice", async () => {
  const order = await buyOne();

  const first = await post(`/admin/orders/${order.publicId}/payment`, admin, {
    reference: "TRF-FIRST",
  });
  assert.equal(first.statusCode, 200);

  const second = await post(`/admin/orders/${order.publicId}/payment`, admin, {
    reference: "TRF-SECOND",
  });
  assert.equal(second.statusCode, 409);
  assert.match(second.json().error, /already paid/);

  const seen = await get(`/admin/orders/${order.publicId}`, admin);
  // The first reference stands. A second press must not quietly write over
  // the record of what actually arrived.
  assert.equal(seen.json().providerReference, "TRF-FIRST");
  assert.equal(seen.json().events.filter((e) => e.status === "paid").length, 1);
});

test("an order nobody has is not found", async () => {
  const res = await post("/admin/orders/ord-nothing/payment", admin, { reference: "x" });
  assert.equal(res.statusCode, 404);
});

test("the list says how many are waiting, whatever is being shown", async () => {
  const before = (await get("/admin/orders?status=paid", admin)).json();
  const order = await buyOne();
  const after = (await get("/admin/orders?status=paid", admin)).json();

  // The filtered list did not change: the new one is not paid.
  assert.equal(after.waitingForPayment, before.waitingForPayment + 1);
  for (const row of after.orders) assert.equal(row.status, "paid");

  await post(`/admin/orders/${order.publicId}/payment`, admin, { reference: "TRF-COUNT" });
  const settled = (await get("/admin/orders?status=paid", admin)).json();
  assert.equal(settled.waitingForPayment, before.waitingForPayment);
});

test("a status nobody uses is an empty list, not an error", async () => {
  const res = await get("/admin/orders?status=banana", admin);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json().orders, []);
});

// ---- the thing that was actually broken -----------------------------------

test("bought, paid, and the print shop can start it", async () => {
  const order = await buyOne();

  // Assigned here rather than by the checkout, because sending an order to
  // the printer whose quote priced it is a separate fix on its own branch.
  // Without that, the queue is empty for a reason this file is not about,
  // and the two breaks should not be able to hide each other.
  await db
    .update(schema.orders)
    .set({ printerId: shopId })
    .where(eq(schema.orders.publicId, order.publicId));

  // The shop can see the job from the moment it is placed, which is why
  // this was so easy to miss: the queue looked right.
  const queue = await get("/me/printer/orders", shopkeeper);
  assert.equal(queue.statusCode, 200);
  const job = queue.json().jobs.find((one) => one.publicId === order.publicId);
  assert.ok(job, "the job should be in the shop's queue");

  // And could do nothing with it. This is the wall.
  const tooEarly = await patch(`/me/printer/orders/${order.publicId}`, shopkeeper, {
    status: "in_production",
  });
  assert.equal(tooEarly.statusCode, 409);
  assert.match(tooEarly.json().error, /not been paid for/);

  await post(`/admin/orders/${order.publicId}/payment`, admin, { reference: "TRF-CHAIN" });

  // Now the whole rest of it runs.
  const started = await patch(`/me/printer/orders/${order.publicId}`, shopkeeper, {
    status: "in_production",
  });
  assert.equal(started.statusCode, 200);
  assert.equal(started.json().status, "in_production");

  const shipped = await patch(`/me/printer/orders/${order.publicId}`, shopkeeper, {
    status: "shipped",
    courier: "GIG Logistics",
    trackingNumber: "GIG-55120",
  });
  assert.equal(shipped.statusCode, 200);
  assert.equal(shipped.json().status, "shipped");

  // And the buyer, who has no account, can follow it with their token.
  const token = order.statusToken ?? order.token;
  if (token) {
    const theirs = await app.inject({
      method: "GET",
      url: `/orders/${order.publicId}?token=${encodeURIComponent(token)}`,
    });
    assert.equal(theirs.statusCode, 200);
    assert.equal(theirs.json().status, "shipped");
    assert.equal(theirs.json().trackingNumber, "GIG-55120");
  }
});

test("a paid order counts as awaiting fulfilment on the creator's dashboard", async () => {
  const before = (await get("/me/studio/summary", creator)).json().awaitingFulfilment;

  const order = await buyOne();
  await post(`/admin/orders/${order.publicId}/payment`, admin, { reference: "TRF-DASH" });

  const after = (await get("/me/studio/summary", creator)).json().awaitingFulfilment;
  // Paid is the moment the job becomes the printer's, not the moment it is
  // done, so it has to still be counted as waiting.
  assert.equal(after, before + 1);
});
