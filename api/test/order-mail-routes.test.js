// Do the letters go at the right moment.
//
// order-mail.test.js proves the module builds the right letter and survives a
// mailer that throws. This proves the routes call it when they should and,
// just as importantly, when they should not: a shop moving a job to "in
// production" is not news the buyer asked for, and a letter on every status
// change is how an order becomes four emails nobody wanted.
//
// Everything here goes through the real server with app.inject, because the
// question is about the wiring and not about the templates.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";

const dataDir = ".pglite-order-mail-routes";
process.env.DATABASE_URL = `pglite://${dataDir}`;
process.env.NODE_ENV = "test";
process.env.EMAIL_DRIVER = "console";
process.env.ADMIN_EMAILS = "boss@vantaorigin.test";
process.env.SITE_URL = "https://www.vantaorigin.com";

const { buildApp } = await import("../src/app.js");
const { migrate } = await import("../src/db/migrate.js");
const { endConnection, db, schema } = await import("../src/db/client.js");
const { mailer } = await import("../src/adapters/email.js");
const { eq } = await import("drizzle-orm");
const { AGREEMENT_VERSION } = await import("../src/distribution/print-agreement.js");

let app;
let admin;
let creator;
let shopkeeper;
let shopId;
let onSale;

// Every letter the server tries to send, in order. Replaces send() rather
// than the transport, so the templates and the classification still run.
const sent = [];
let realSend;
const since = () => {
  const from = sent.length;
  return () => sent.slice(from);
};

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

const ADDRESS = { line1: "12 Awolowo Road", city: "Enugu" };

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

const payFor = (order) =>
  post(`/admin/orders/${order.publicId}/payment`, admin, { reference: `ref-${order.publicId}` });

before(async () => {
  await migrate();
  app = await buildApp();

  realSend = mailer.send.bind(mailer);
  mailer.send = async (message) => {
    sent.push(message);
    return { id: "test" };
  };

  admin = await signUp("boss@vantaorigin.test", "boss");
  creator = await signUp("creator@vantaorigin.test", "acreator");
  shopkeeper = await signUp("shop@vantaorigin.test", "ashop");
  await db.update(schema.users).set({ emailVerifiedAt: new Date() });
  await db.update(schema.countries).set({ enabled: true });

  const printer = await post("/admin/distribution/printers", admin, {
    name: "Printfactory",
    countryCode: "NG",
  }).then((r) => r.json());
  shopId = printer.id;

  // The address the job letter has to reach. A printer made through the
  // admin screen carries no contact address until somebody sets one.
  await db
    .update(schema.printers)
    .set({ contactEmail: "jobs@printfactory.test" })
    .where(eq(schema.printers.id, shopId));

  const [shopUser] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, "shop@vantaorigin.test"))
    .limit(1);
  await db.insert(schema.printerUsers).values({
    printerId: printer.id,
    userId: shopUser.id,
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
  mailer.send = realSend;
  await app.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

// Until this was wired the buyer heard nothing between paying and the
// parcel shipping. The confirmation that would normally come first is
// still unwired, because it carries instructions for paying into an
// account we do not have, so this is their first letter and the only
// place their order link has ever appeared.
test("recording a payment sends the buyer a receipt with their way back in", async () => {
  const order = await buyOne();
  const after = since();

  const res = await payFor(order);
  assert.equal(res.statusCode, 200);

  const letters = after().filter((m) => m.template === "payment_received");
  assert.equal(letters.length, 1, "the buyer was not told, or was told twice");
  assert.equal(letters[0].to, "reader@example.test");
  assert.ok(letters[0].html.includes("Killionaire"), "it did not say what was paid for");

  // The whole total, not the book's share of it. A receipt quoting the
  // retail price alone is the wrong number to somebody who also paid for
  // delivery.
  const paid = res.json();
  const whole = `${Math.round(Number(paid.totalMinor) / 100)}`;
  assert.ok(
    letters[0].html.replace(/,/g, "").includes(whole),
    `the receipt did not carry the total ${whole}`
  );

  // The token is the whole of their authorisation and exists nowhere
  // else. A receipt without it is a receipt they cannot act on.
  assert.ok(
    letters[0].html.includes(`/order/${order.publicId}?token=`),
    "the receipt carried no order link"
  );
});

test("a payment that is refused sends the buyer nothing", async () => {
  // The second press gets a 409. A receipt for a payment that was not
  // recorded is worse than no receipt.
  const order = await buyOne();
  await payFor(order);

  const after = since();
  const second = await payFor(order);

  assert.equal(second.statusCode, 409);
  assert.equal(
    after().filter((m) => m.template === "payment_received").length,
    0,
    "a refused payment still sent a receipt"
  );
});
test("recording a payment tells the shop there is work", async () => {
  const order = await buyOne();
  const after = since();

  const res = await payFor(order);
  assert.equal(res.statusCode, 200);

  const letters = after().filter((m) => m.template === "print_job");
  assert.equal(letters.length, 1, "the shop was not told, or was told twice");
  assert.equal(letters[0].to, "jobs@printfactory.test");
  assert.ok(letters[0].html.includes("Killionaire"), "it did not say what to print");
  assert.ok(letters[0].html.includes("Enugu"), "it did not say where it is going");
  // The street and the buyer stay behind the sign-in.
  assert.ok(!letters[0].html.includes("Awolowo"), "the street address reached the shop");
  assert.ok(!letters[0].html.includes("reader@example.test"), "the buyer's address reached the shop");
});

test("a paid order with no shop assigned is still paid, and writes to nobody", async () => {
  const order = await buyOne();
  // An order made by hand in the admin screen, or one whose shop was
  // deactivated between the order and the payment.
  await db
    .update(schema.orders)
    .set({ printerId: null })
    .where(eq(schema.orders.publicId, order.publicId));

  const after = since();
  const res = await payFor(order);

  // The payment is the fact. There being nobody to tell is not a reason to
  // refuse it, and not a reason to write to whoever was last on the row.
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().status, "paid");
  assert.equal(
    after().filter((m) => m.template === "print_job").length,
    0,
    "a job letter went out with no shop to send it to"
  );
});
test("a payment that loses the claim sends nothing", async () => {
  // Two people on one order, or one person pressing twice. The second gets a
  // 409, and a second letter would have the shop printing the book twice.
  const order = await buyOne();
  await payFor(order);

  const after = since();
  const second = await payFor(order);

  assert.equal(second.statusCode, 409);
  assert.equal(after().length, 0, "a refused payment still wrote to somebody");
});

test("moving a job into production tells the buyer nothing", async () => {
  // The buyer asked to be told when it ships. Every status change becoming
  // an email is how an order turns into four letters nobody wanted.
  const order = await buyOne();
  await payFor(order);

  const after = since();
  const res = await patch(`/me/printer/orders/${order.publicId}`, shopkeeper, {
    status: "in_production",
  });

  assert.equal(res.statusCode, 200);
  assert.equal(
    after().filter((m) => m.template === "order_shipped").length,
    0,
    "the buyer was emailed about a job starting"
  );
});

test("marking it shipped writes to the buyer with the tracking number", async () => {
  const order = await buyOne();
  await payFor(order);
  await patch(`/me/printer/orders/${order.publicId}`, shopkeeper, { status: "in_production" });

  const after = since();
  const res = await patch(`/me/printer/orders/${order.publicId}`, shopkeeper, {
    status: "shipped",
    courier: "GIG Logistics",
    trackingNumber: "GIG889213",
  });
  assert.equal(res.statusCode, 200);

  const letters = after().filter((m) => m.template === "order_shipped");
  assert.equal(letters.length, 1, "the buyer was not told it shipped");
  assert.equal(letters[0].to, "reader@example.test");
  assert.ok(letters[0].subject.includes("GIG889213"), "the tracking number is not in the subject");

  // The letter has to carry a working way back. The token exists in this
  // link and nowhere else.
  const [row] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.publicId, order.publicId))
    .limit(1);
  assert.ok(
    letters[0].html.includes(`/order/${order.publicId}?token=${row.statusToken}`),
    "the letter cannot be used to open the order"
  );
});

test("a refused shipping update sends nothing", async () => {
  // No tracking number is a 400, and the buyer must not hear that a book
  // shipped when it did not.
  const order = await buyOne();
  await payFor(order);

  const after = since();
  const res = await patch(`/me/printer/orders/${order.publicId}`, shopkeeper, { status: "shipped" });

  assert.equal(res.statusCode, 400);
  assert.equal(after().length, 0, "a refused update still wrote to the buyer");
});

// ---- applications ---------------------------------------------------------

const applyDirectly = async (email) => {
  const [row] = await db
    .insert(schema.printerApplications)
    .values({
      tradingName: "Ikeja Print House",
      phone: "08000000000",
      email,
      street: "4 Allen Avenue",
      city: "Lagos",
      countryCode: "NG",
      kind: "company",
      askFor: "Ngozi",
      formats: [],
    })
    .returning();
  return row;
};

test("declining an application tells the shop, with the admin's note", async () => {
  const application = await applyDirectly("declined@printhouse.test");
  const after = since();

  const res = await post(`/admin/printer-applications/${application.id}/decide`, admin, {
    decision: "declined",
    note: "We already have two shops covering Lagos.",
  });
  assert.equal(res.statusCode, 200);

  const letters = after().filter((m) => m.template === "printer_application_declined");
  assert.equal(letters.length, 1, "nobody was told they had been turned down");
  assert.equal(letters[0].to, "declined@printhouse.test");
  assert.ok(letters[0].text.includes("two shops covering Lagos"), "the reason was dropped");
});

test("approving an application sends the invitation, which is the only copy", async () => {
  // The decide route returns the token once and stores only its hash, so if
  // this letter does not carry it the shop has no way in at all.
  const application = await applyDirectly("approved@printhouse.test");
  const after = since();

  const res = await post(`/admin/printer-applications/${application.id}/decide`, admin, {
    decision: "approved",
  });
  assert.equal(res.statusCode, 200);
  const { token } = res.json();
  assert.ok(token, "the route stopped returning the token");

  const letters = after().filter((m) => m.template === "printer_application_accepted");
  assert.equal(letters.length, 1, "the approved shop was not written to");
  assert.equal(letters[0].to, "approved@printhouse.test");
  assert.ok(
    letters[0].html.includes(`/print/invite/${token}`),
    "the letter does not carry the invitation"
  );
  // Not the portal: a shop with no sign-in yet would simply be turned away.
  assert.ok(
    !/href="https:\/\/www\.vantaorigin\.com\/print"/.test(letters[0].html),
    "it pointed at the portal instead of the invitation"
  );
});

test("deciding an application twice writes once", async () => {
  const application = await applyDirectly("twice@printhouse.test");
  await post(`/admin/printer-applications/${application.id}/decide`, admin, {
    decision: "approved",
  });

  const after = since();
  const second = await post(`/admin/printer-applications/${application.id}/decide`, admin, {
    decision: "approved",
  });

  assert.equal(second.statusCode, 409);
  assert.equal(after().length, 0, "a double click sent a second invitation");
});
