// A print shop asking to work with us.
//
// Two things matter here. The submit route is public and unauthenticated,
// so everything it will accept is something a stranger can put in our
// database. And approving one must not be a shortcut past the agreement:
// it makes an invitation, and the shop still has to accept that before it
// can see a buyer's home address.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";

const dataDir = ".pglite-printer-applications-test";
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
let ordinary;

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

const APPLICATION = {
  tradingName: "iPrints",
  phone: "0803 555 0110",
  email: "shop@example.test",
  street: "14 Herbert Macaulay Way",
  area: "Yaba",
  city: "Lagos",
  country: "Nigeria",
  askFor: "Chidi",
  kind: "company",
  companyName: "iPrints Nigeria Limited",
  rcNumber: "RC 1234567",
  tin: "01234567-0001",
  presses: "Konica Minolta AccurioPress C4070",
  finishing: "Horizon saddle stitcher",
  formats: ["comic", "a5"],
  minPages: 8,
  maxPages: 320,
  paper: "100gsm silk",
  turnaround: 2,
  workingDays: "Monday to Saturday",
  mono: 18,
  colour: 55,
  saddle: 400,
  perfect: 900,
  pack: 250,
  included: "Matt lamination",
};

const apply = (payload) =>
  app.inject({ method: "POST", url: "/printer-applications", payload });
const get = (url, cookie) => app.inject({ method: "GET", url, headers: { cookie } });
const decide = (id, cookie, payload) =>
  app.inject({
    method: "POST",
    url: `/admin/printer-applications/${id}/decide`,
    headers: { cookie },
    payload,
  });

before(async () => {
  await migrate();
  app = await buildApp();
  admin = await signUp("boss@vantaorigin.test", "theboss");
  ordinary = await signUp("someone@vantaorigin.test", "someone");
  await db.update(schema.users).set({ emailVerifiedAt: new Date() });
});

after(async () => {
  await app?.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

test("a stranger can apply, with no account", async () => {
  const res = await apply(APPLICATION);
  assert.equal(res.statusCode, 201);
  const { sent } = res.json();
  assert.equal(sent.tradingName, "iPrints");
  assert.deepEqual(sent.formats, ["comic", "a5"]);
  assert.ok(sent.id);
});

test("the applicant is told nothing about the queue", async () => {
  const res = await apply({ ...APPLICATION, email: "second@example.test" });
  const said = JSON.stringify(res.json());
  assert.ok(!/waiting|queue|position|others/i.test(said), said);
});

test("prices are stored in minor units, not as the naira that were typed", async () => {
  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, "shop@example.test"));
  assert.equal(row.priceMonoMinor, 1800);
  assert.equal(row.priceColourMinor, 5500);
  assert.equal(row.pricePackMinor, 25000);
});

test("the same address cannot queue twice", async () => {
  const res = await apply(APPLICATION);
  assert.equal(res.statusCode, 409);
  assert.match(res.json().error, /already have an application/);
});

test("what a stranger cannot put in our database", async () => {
  const bad = [
    [{ ...APPLICATION, email: "notanaddress" }, "email"],
    [{ ...APPLICATION, tradingName: "" }, "tradingName"],
    [{ ...APPLICATION, presses: "" }, "presses"],
    [{ ...APPLICATION, formats: [] }, "formats"],
    [{ ...APPLICATION, formats: ["a5", "something-we-do-not-sell"] }, "formats"],
    [{ ...APPLICATION, kind: "goat" }, "kind"],
    [{ ...APPLICATION, kind: "company", companyName: "" }, "companyName"],
    [{ ...APPLICATION, kind: "person", fullName: "Ola", nin: "123" }, "nin"],
    [{ ...APPLICATION, minPages: 400, maxPages: 8 }, "maxPages"],
    [{ ...APPLICATION, turnaround: 0 }, "turnaround"],
    [{ ...APPLICATION, mono: 0 }, "mono"],
    [{ ...APPLICATION, tradingName: "x".repeat(201) }, "tradingName"],
    [{ ...APPLICATION, presses: "x".repeat(2001) }, "presses"],
  ];
  for (const [payload, field] of bad) {
    // A fresh address each time, so the one-waiting-per-address rule does
    // not answer 409 before the field under test is reached. Except when
    // the address itself is the thing being refused.
    const res = await apply(
      field === "email" ? payload : { ...payload, email: `probe-${Math.random()}@example.test` }
    );
    assert.equal(res.statusCode, 400, JSON.stringify(payload).slice(0, 70));
    assert.equal(res.json().field, field);
  }
});

test("a person's fields and a company's never travel together", async () => {
  await apply({
    ...APPLICATION,
    email: "person@example.test",
    kind: "person",
    fullName: "Ola Oriola",
    nin: "12345678901",
    companyName: "Something Ltd",
    rcNumber: "RC 9",
  });
  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, "person@example.test"));
  assert.equal(row.fullName, "Ola Oriola");
  assert.equal(row.nin, "12345678901");
  assert.equal(row.companyName, "", "a person does not carry a company in");
  assert.equal(row.rcNumber, "");
});

test("nobody but an admin sees the queue", async () => {
  assert.equal((await get("/admin/printer-applications", "")).statusCode, 401);
  const theirs = await get("/admin/printer-applications", ordinary);
  assert.ok([403, 404].includes(theirs.statusCode), `got ${theirs.statusCode}`);
});

test("an admin sees what was sent, without the NIN", async () => {
  const res = await get("/admin/printer-applications", admin);
  assert.equal(res.statusCode, 200);

  const rows = res.json().applications;
  assert.ok(rows.length >= 3);

  const person = rows.find((row) => row.email === "person@example.test");
  assert.equal(person.who, "Ola Oriola");
  assert.equal(person.identified, true, "the reviewer is told it was given");
  // A reviewer deciding whether this is a real shop does not need
  // somebody's national identification number on screen.
  assert.ok(!JSON.stringify(res.json()).includes("12345678901"), "the NIN stays in the database");
});

test("the queue can be filtered, and defaults to what is waiting", async () => {
  const waiting = (await get("/admin/printer-applications", admin)).json().applications;
  assert.ok(waiting.every((row) => row.status === "waiting"));

  const all = (await get("/admin/printer-applications?status=all", admin)).json().applications;
  assert.ok(all.length >= waiting.length);
});

test("declining says so and makes no shop", async () => {
  const before = await db.select().from(schema.printers);
  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, "second@example.test"));

  const res = await decide(row.id, admin, { decision: "declined", note: "Too far from a courier." });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().decided, "declined");

  const after = await db.select().from(schema.printers);
  assert.equal(after.length, before.length);

  const [now] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.id, row.id));
  assert.equal(now.status, "declined");
  assert.equal(now.decisionNote, "Too far from a courier.");
  assert.ok(now.decidedAt);
  assert.ok(now.decidedBy, "who decided is recorded");
});

// The one that matters: approving is not a way past the agreement.
test("approving makes a shop and an invitation, not a printer", async () => {
  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, "shop@example.test"));

  const res = await decide(row.id, admin, { decision: "approved" });
  assert.equal(res.statusCode, 200);

  const { printer, token, email } = res.json();
  assert.equal(printer.name, "iPrints");
  assert.equal(email, "shop@example.test");
  assert.ok(token, "the link is returned once, here");

  // A shop exists.
  const [shop] = await db
    .select()
    .from(schema.printers)
    .where(eq(schema.printers.id, printer.id));
  assert.equal(shop.contactEmail, "shop@example.test");
  assert.equal(shop.countryCode, "NG");

  // An invitation exists, carrying the agreement version.
  const invites = await db
    .select()
    .from(schema.printerInvites)
    .where(eq(schema.printerInvites.printerId, printer.id));
  assert.equal(invites.length, 1);
  assert.ok(invites[0].agreementVersion);
  assert.notEqual(invites[0].tokenHash, token, "we keep the hash, never the token");

  // And nobody is a printer yet. The applicant still has to accept.
  const members = await db
    .select()
    .from(schema.printerUsers)
    .where(eq(schema.printerUsers.printerId, printer.id));
  assert.equal(members.length, 0, "approving is not accepting the agreement");
});

test("the invitation it made actually opens", async () => {
  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, "person@example.test"));
  const { token } = (await decide(row.id, admin, { decision: "approved" })).json();

  const res = await app.inject({ method: "GET", url: `/print/invite/${token}` });
  assert.equal(res.statusCode, 200, "the link the admin sends is a working invite");
});

test("deciding twice is refused rather than making a second shop", async () => {
  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, "shop@example.test"));

  const again = await decide(row.id, admin, { decision: "declined" });
  assert.equal(again.statusCode, 409);
  assert.match(again.json().error, /already approved/);

  const shops = await db
    .select()
    .from(schema.printers)
    .where(eq(schema.printers.contactEmail, "shop@example.test"));
  assert.equal(shops.length, 1);
});

test("an application that does not exist is a 404, not a crash", async () => {
  const res = await decide("00000000-0000-0000-0000-000000000000", admin, {
    decision: "approved",
  });
  assert.equal(res.statusCode, 404);
});

test("an approved address can apply again, because the first is no longer waiting", async () => {
  const res = await apply({ ...APPLICATION, email: "shop@example.test" });
  assert.equal(res.statusCode, 201, "the unique index only covers what is waiting");
});

// Deciding is a claim, not a check followed by a hope.
//
// The status check read a row and the writes after it created a company
// and an invitation, with nothing holding the row in between. Two clicks
// landing together both passed the check and both made a shop.
//
// Be clear about what this test is worth: it does not catch that. I took
// the guard back out of the claim and all eighteen tests here still
// passed, because PGlite runs requests one after another, so the second
// one always reads a row the first has already committed. Real Postgres
// does not, and that is where the duplicate shop comes from.
//
// So the route is fixed by construction and this test is here to hold the
// behaviour, not to prove the fix. Anything that moves this suite onto a
// real Postgres should come back and watch it fail first.
test("approving the same application twice makes one shop, not two", async () => {
  const email = `race-${Math.random()}@example.test`;
  await apply({ ...APPLICATION, email });

  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, email));

  const both = await Promise.all([
    decide(row.id, admin, { decision: "approved" }),
    decide(row.id, admin, { decision: "approved" }),
  ]);

  const won = both.filter((res) => res.statusCode === 200);
  assert.equal(won.length, 1, `one approval, got ${both.map((r) => r.statusCode)}`);
  assert.equal(both.find((res) => res.statusCode === 409) !== undefined, true);

  const shops = await db
    .select()
    .from(schema.printers)
    .where(eq(schema.printers.contactEmail, email));
  assert.equal(shops.length, 1, "one application is one shop");

  const invites = await db
    .select()
    .from(schema.printerInvites)
    .where(eq(schema.printerInvites.printerId, shops[0].id));
  assert.equal(invites.length, 1, "and one invitation");
});

// Declining goes through the same claim, so it must still record
// everything it used to.
test("a decline still records who decided, when, and why", async () => {
  const email = `claimed-${Math.random()}@example.test`;
  await apply({ ...APPLICATION, email });

  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, email));

  const res = await decide(row.id, admin, { decision: "declined", note: "No colour press." });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().decided, "declined");

  const [after] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.id, row.id));
  assert.equal(after.status, "declined");
  assert.equal(after.decisionNote, "No colour press.");
  assert.ok(after.decidedAt);
  assert.ok(after.decidedBy);
  assert.equal(after.printerId, null, "and made no shop");
});

// The second one is told what it actually is, not what the first request
// happened to read before it started.
test("the loser is told the state as it stands", async () => {
  const email = `loser-${Math.random()}@example.test`;
  await apply({ ...APPLICATION, email });

  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, email));

  await decide(row.id, admin, { decision: "declined" });
  const again = await decide(row.id, admin, { decision: "approved" });

  assert.equal(again.statusCode, 409);
  assert.match(again.json().error, /already declined/);
});

// An approval that falls over partway through.
//
// This one is worth more than the race test above it. The race cannot be
// shown here at all, because PGlite runs requests one after another, but a
// half-finished approval is an ordinary sequence of events and lands the
// same way on any database: the shop is written, the invitation that is
// the actual door is not, and the request fails.
//
// The first version of the rollback put the application back to "waiting"
// and left the shop standing. The admin, being told it failed, clicks
// again. Now there are two shops for one application, which is the exact
// bug the claim above was added to prevent, reached the long way round.
// This test ran red against that version.
test("an approval that fails halfway leaves no shop behind, and a retry makes one", async () => {
  const email = `halfway-${Math.random()}@example.test`;
  await apply({ ...APPLICATION, email });

  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, email));

  // Break the invitation insert, and only that one. Everything else the
  // route does, including its own clearing up, still works.
  const realInsert = db.insert.bind(db);
  let broke = false;
  db.insert = (table) => {
    if (table === schema.printerInvites) {
      broke = true;
      throw new Error("the invitation could not be written");
    }
    return realInsert(table);
  };

  let failed;
  try {
    failed = await decide(row.id, admin, { decision: "approved" });
  } finally {
    db.insert = realInsert;
  }

  assert.equal(broke, true, "the insert we meant to break was reached");
  assert.equal(failed.statusCode, 500, "the admin is told it failed");

  const leftBehind = await db
    .select()
    .from(schema.printers)
    .where(eq(schema.printers.contactEmail, email));
  assert.equal(leftBehind.length, 0, "no shop should survive a failed approval");

  const [back] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.id, row.id));
  assert.equal(back.status, "waiting", "and it is back in the queue");
  assert.equal(back.decidedAt, null);
  assert.equal(back.printerId, null, "pointing at nothing, since there is nothing");

  // The retry, which is what the admin actually does next.
  const second = await decide(row.id, admin, { decision: "approved" });
  assert.equal(second.statusCode, 200);
  assert.ok(second.json().token, "and it hands over the one-time link this time");

  const shops = await db
    .select()
    .from(schema.printers)
    .where(eq(schema.printers.contactEmail, email));
  assert.equal(shops.length, 1, "one shop, not two");

  const invites = await db
    .select()
    .from(schema.printerInvites)
    .where(eq(schema.printerInvites.printerId, shops[0].id));
  assert.equal(invites.length, 1, "and one invitation");
});

// Approving used to make a shop that could not do anything.
//
// It made the company and the invitation, and stopped. printer_costs is the
// table the pricing engine reads to work out which shop prices an order, so
// a shop with no rows there could sign in, accept the agreement and sit
// looking at nothing for ever. The prices were on the application the whole
// time.
test("approving saves the rates the shop quoted, ready to be confirmed", async () => {
  const email = `costed-${Math.random()}@example.test`;
  // The fixture ticks comic and a5. Only the comic is a shape we sell.
  await apply({ ...APPLICATION, email, formats: ["comic", "a5"], minPages: 8, maxPages: 900 });

  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, email));

  const res = await decide(row.id, admin, { decision: "approved" });
  assert.equal(res.statusCode, 200);

  const [shop] = await db
    .select()
    .from(schema.printers)
    .where(eq(schema.printers.contactEmail, email));

  const bands = await db
    .select()
    .from(schema.printerCosts)
    .where(eq(schema.printerCosts.printerId, shop.id));

  assert.equal(bands.length, 1, "the comic, and not the A5 we do not sell");
  const [band] = bands;
  assert.equal(band.formatSlug, "comic-6625x1025");
  assert.equal(band.minQuantity, 1);
  // A full colour comic is saddle stitched, so it takes the colour page
  // price and the stitch price, not the mono page and the perfect binding.
  assert.equal(band.perPageMinor, 5500, "55 naira a colour page");
  assert.equal(band.unitCostMinor, 40000, "400 naira to saddle stitch");
  assert.equal(band.packagingMinor, 25000, "250 naira to pack");

  // Saved and switched off. A placeholder cannot produce a sellable price,
  // which is the point: approving fills the rates in, and confirming them
  // under Costs and rates is the separate act that puts them to work and
  // moves the floor under every book of this format.
  assert.equal(band.isPlaceholder, true);
  assert.equal(band.quotedAt, null, "that date belongs to a confirmed quote and nothing else");
});

// The admin ticked six formats and got two bands. They are owed the reason.
test("the response says which formats became bands and which did not", async () => {
  const email = `told-${Math.random()}@example.test`;
  await apply({
    ...APPLICATION,
    email,
    formats: ["comic", "a5", "letter"],
    minPages: 8,
    maxPages: 900,
  });

  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, email));

  const { costs } = (await decide(row.id, admin, { decision: "approved" })).json();

  assert.equal(costs.made.length, 1);
  assert.equal(costs.made[0].formatSlug, "comic-6625x1025");
  assert.equal(costs.skipped.length, 2, "A5 and US letter");
  for (const one of costs.skipped) {
    assert.ok(one.why, `${one.applied} was dropped with no reason given`);
  }
});

// A shop that cannot print long books must not hold a band for one.
//
// Bands carry no page count, so one is a promise to print that format at any
// length the catalogue sells it at. It matters because bandFor gives ties to
// the dearest band: a band nobody can honour does not sit unused, it raises
// the floor under every book of that format.
test("a shop whose page range falls short gets no band for that format", async () => {
  const email = `short-${Math.random()}@example.test`;
  await apply({ ...APPLICATION, email, formats: ["trade"], minPages: 8, maxPages: 320 });

  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, email));

  const { costs } = (await decide(row.id, admin, { decision: "approved" })).json();

  assert.equal(costs.made.length, 0, "the 6 x 9 paperback runs to 828 pages");
  assert.equal(costs.skipped.length, 1);
  assert.match(costs.skipped[0].why, /828 pages and they make 8 to 320/);

  const [shop] = await db
    .select()
    .from(schema.printers)
    .where(eq(schema.printers.contactEmail, email));
  const bands = await db
    .select()
    .from(schema.printerCosts)
    .where(eq(schema.printerCosts.printerId, shop.id));
  assert.equal(bands.length, 0, "and nothing was written either");
});

// Declining must not price anything.
test("declining creates no costs, because there is no shop to cost", async () => {
  const email = `nocost-${Math.random()}@example.test`;
  await apply({ ...APPLICATION, email, formats: ["comic"] });

  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, email));

  const before = await db.select().from(schema.printerCosts);
  await decide(row.id, admin, { decision: "declined", note: "No colour press." });
  const after = await db.select().from(schema.printerCosts);

  assert.equal(after.length, before.length);
});

// The cleanup has to take the bands out too, and this is the one that bites:
// a stray band from a half-made shop goes on raising the floor under every
// book of its format, because ties go to the dearest band.
test("an approval that fails halfway leaves no cost bands behind either", async () => {
  const email = `strayband-${Math.random()}@example.test`;
  await apply({ ...APPLICATION, email, formats: ["comic"], minPages: 8, maxPages: 900 });

  const [row] = await db
    .select()
    .from(schema.printerApplications)
    .where(eq(schema.printerApplications.email, email));

  const before = await db.select().from(schema.printerCosts);

  // Break the write that comes after the bands are inserted, so the bands
  // really are in the database by the time the failure happens.
  const realUpdate = db.update.bind(db);
  let broke = false;
  db.update = (table) => {
    if (table === schema.printerApplications && !broke) {
      broke = true;
      throw new Error("could not point the application at its shop");
    }
    return realUpdate(table);
  };

  let failed;
  try {
    failed = await decide(row.id, admin, { decision: "approved" });
  } finally {
    db.update = realUpdate;
  }

  assert.equal(broke, true);
  assert.equal(failed.statusCode, 500);

  const after = await db.select().from(schema.printerCosts);
  assert.equal(after.length, before.length, "no band should survive a failed approval");
});
