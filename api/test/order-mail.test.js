// Whether the four letters actually leave the building.
//
// The templates have their own tests and they are pure functions, so what is
// left to hold still is everything between a route and the mailer: that the
// right event sends, that the wrong event does not, that it goes to the right
// address, and above all that a failing mailer cannot take down the request
// that triggered it. A book that shipped has shipped whether or not the
// letter about it arrived.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL = "pglite://.pglite-order-mail";
process.env.NODE_ENV = "test";
process.env.EMAIL_DRIVER = "console";
process.env.APP_ORIGIN = "https://www.vantaorigin.com";
process.env.SITE_URL = "https://www.vantaorigin.com";

const { mailer } = await import("../src/adapters/email.js");
const { endConnection } = await import("../src/db/client.js");
const {
  tellBuyerItShipped,
  tellPrinterAboutJob,
  tellPrinterTheyAreIn,
  tellPrinterNo,
  orderLink,
  inviteLink,
} = await import("../src/emails/order-mail.js");

// A log instead of a transport. The mailer's own gate is what we are
// exercising above it, so send() is replaced rather than the driver.
const sent = [];
let behaviour = "ok";
const realSend = mailer.send.bind(mailer);

before(() => {
  mailer.send = async (message) => {
    sent.push(message);
    if (behaviour === "throw") throw new Error("the mail server said no");
    if (behaviour === "blocked") return { blocked: true, reason: "suppressed: complained" };
    return { id: "test" };
  };
});

after(async () => {
  mailer.send = realSend;
  // PGlite runs one process, and a suite that does not let go of it hangs
  // every suite after it.
  await endConnection();
});

const reset = (how = "ok") => {
  sent.length = 0;
  behaviour = how;
};

// Enough of a Fastify instance for a module that only ever logs.
const noted = [];
const app = {
  log: {
    warn: (...args) => noted.push(["warn", ...args]),
    error: (...args) => noted.push(["error", ...args]),
    info: (...args) => noted.push(["info", ...args]),
  },
};

const ORDER = {
  publicId: "ord_8f2a1c",
  statusToken: "tok_secret",
  buyerName: "Ada",
  buyerEmail: "ada@example.test",
  courier: "GIG Logistics",
  trackingNumber: "GIG889213",
  printerId: "11111111-1111-1111-1111-111111111111",
  address: { line1: "12 Awolowo Road", line2: "Flat 4", city: "Enugu", postcode: "400001" },
};

const ITEM = { title: "The Salt Road", quantity: 2 };
const SHOP = { id: ORDER.printerId, name: "Ikeja Print House", contactEmail: "shop@example.test" };
const APPLICATION = {
  id: "app-1",
  tradingName: "Ikeja Print House",
  email: "shop@example.test",
  askFor: "Ngozi",
  fullName: "Ngozi Eze",
};

test("the buyer's link carries the token, because nothing else opens the order", () => {
  assert.equal(
    orderLink(ORDER),
    "https://www.vantaorigin.com/order/ord_8f2a1c?token=tok_secret"
  );
  assert.equal(
    inviteLink("tok 123/x"),
    "https://www.vantaorigin.com/print/invite/tok%20123%2Fx",
    "a token with characters that mean something in a URL has to be encoded"
  );
});

test("a shipped order writes to the buyer, with the tracking number", async () => {
  reset();
  const went = await tellBuyerItShipped(app, { order: ORDER, title: ITEM.title });

  assert.equal(went, true);
  assert.equal(sent.length, 1);
  const [letter] = sent;
  assert.equal(letter.to, "ada@example.test");
  assert.equal(letter.kind, "transactional");
  assert.equal(letter.template, "order_shipped");
  assert.ok(letter.subject.includes("GIG889213"), "the tracking number is not in the subject");
  assert.ok(letter.html.includes("tok_secret"), "the letter cannot be used to reach the order");
});

test("the print shop is told there is work, and told nothing about the buyer", async () => {
  reset();
  const went = await tellPrinterAboutJob(app, { printer: SHOP, order: ORDER, item: ITEM });

  assert.equal(went, true);
  const [letter] = sent;
  assert.equal(letter.to, "shop@example.test");
  assert.equal(letter.template, "print_job");
  assert.ok(letter.html.includes("Enugu"), "the shop was not told where it is going");

  // The files and the full address live behind the sign-in. A forwarded email
  // must not carry a reader's home address with it.
  for (const leak of ["Awolowo", "Flat 4", "400001", "ada@example.test", "Ada"]) {
    for (const [part, body] of [
      ["subject", letter.subject],
      ["html", letter.html],
      ["text", letter.text],
    ]) {
      assert.ok(!body.includes(leak), `"${leak}" reached the printer's ${part}`);
    }
  }
});

test("an approved shop gets the invitation, not the portal", async () => {
  // A shop that has just been approved has no sign-in yet. The portal would
  // turn them away; the invitation is where they accept the agreement and
  // make one, and the token is readable in this one moment only.
  reset();
  const went = await tellPrinterTheyAreIn(app, {
    application: APPLICATION,
    token: "inv_tok_42",
    days: 14,
  });

  assert.equal(went, true);
  const [letter] = sent;
  assert.equal(letter.to, "shop@example.test");
  assert.equal(letter.template, "printer_application_accepted");
  assert.ok(letter.html.includes("/print/invite/inv_tok_42"), "the invitation is not in the letter");
  assert.ok(letter.text.includes("14 days"), "it did not say the link expires");
  assert.ok(letter.html.includes("Hi Ngozi,"), "it did not greet the person who applied");
});

test("a declined shop is told, with the reason when there is one", async () => {
  reset();
  await tellPrinterNo(app, {
    application: APPLICATION,
    reason: "We already have two shops covering Lagos.",
  });

  const [letter] = sent;
  assert.equal(letter.to, "shop@example.test");
  assert.equal(letter.template, "printer_application_declined");
  assert.ok(letter.text.includes("two shops covering Lagos"), "the reason was dropped");
  assert.ok(letter.text.includes("apply again"), "it closed the door");
});

test("a mailer that throws does not take the request with it", async () => {
  // The book shipped. The shop was approved. The payment was recorded. Those
  // are facts, and a courtesy that throws would undo one.
  reset("throw");

  for (const [name, call] of [
    ["shipped", () => tellBuyerItShipped(app, { order: ORDER, title: ITEM.title })],
    ["job", () => tellPrinterAboutJob(app, { printer: SHOP, order: ORDER, item: ITEM })],
    ["accepted", () => tellPrinterTheyAreIn(app, { application: APPLICATION, token: "t", days: 14 })],
    ["declined", () => tellPrinterNo(app, { application: APPLICATION, reason: "" })],
  ]) {
    let went;
    await assert.doesNotReject(async () => {
      went = await call();
    }, `${name} threw`);
    assert.equal(went, false, `${name} claimed it sent when the mailer refused`);
  }
});

test("a suppressed address is not an error, and is written down", async () => {
  // The mailer refuses an address we have been told to stop writing to and
  // says so rather than throwing. That is not a failure, but somebody will
  // ask later why no letter arrived.
  reset("blocked");
  noted.length = 0;

  const went = await tellBuyerItShipped(app, { order: ORDER, title: ITEM.title });
  assert.equal(went, false);
  assert.ok(
    noted.some(([level]) => level === "info"),
    "a blocked send left no trace in the log"
  );
  assert.ok(!noted.some(([level]) => level === "error"), "a blocked send was logged as an error");
});

test("nothing is sent to an address that does not exist", async () => {
  // A printer row may carry no contact address, and an order placed before
  // the column existed may carry no buyer address. Sending to undefined is
  // a throw inside the mailer; not sending is the right answer.
  reset();

  assert.equal(await tellPrinterAboutJob(app, { printer: { name: "No Email Press" }, order: ORDER, item: ITEM }), false);
  assert.equal(await tellBuyerItShipped(app, { order: { ...ORDER, buyerEmail: "" }, title: "x" }), false);
  assert.equal(await tellPrinterTheyAreIn(app, { application: {}, token: "t", days: 14 }), false);

  assert.equal(sent.length, 0, "it tried to send to nobody");
});

test("a letter that cannot even be built does not take the request with it", async () => {
  // The templates used to be called in the argument spread, outside the
  // guard, so tell() protected the sending and not the making. Three of the
  // four reached through their row with ?. and one did not, which held only
  // until somebody added a fifth letter and copied the wrong one.
  //
  // Handed nothing at all, every one of these has to come back false. A
  // courtesy must not undo a fact: the book shipped, the shop was approved,
  // the payment was recorded.
  reset();
  noted.length = 0;

  const nothing = [
    ["shipped", () => tellBuyerItShipped(app, { order: undefined, title: undefined })],
    ["shipped, null row", () => tellBuyerItShipped(app, { order: null, title: null })],
    ["job", () => tellPrinterAboutJob(app, { printer: undefined, order: undefined, item: undefined })],
    ["accepted", () => tellPrinterTheyAreIn(app, { application: undefined, token: undefined })],
    ["declined", () => tellPrinterNo(app, {})],
  ];

  for (const [name, call] of nothing) {
    let went;
    await assert.doesNotReject(async () => {
      went = await call();
    }, `${name} threw when handed nothing`);
    assert.equal(went, false, `${name} claimed it sent`);
  }

  assert.equal(sent.length, 0, "it tried to send a letter it could not build");
});

test("a template that throws is caught where the sending is caught", async () => {
  // The test above proves the ?. guards: handed nothing, every letter
  // declines quietly. It does NOT prove the try around build(), because with
  // the guards in place nothing reaches far enough to throw. This one does.
  //
  // A lone surrogate makes encodeURIComponent throw a URIError, which is the
  // one genuine way building an order link can fail. A publicId is base64url
  // so it cannot really hold one; the point is the guard, not the route in.
  reset();
  noted.length = 0;

  let went;
  await assert.doesNotReject(async () => {
    went = await tellBuyerItShipped(app, {
      order: { ...ORDER, publicId: "\uD800" },
      title: "The Salt Road",
    });
  }, "a URIError while building the letter escaped into the caller");

  assert.equal(went, false, "it claimed to send a letter it could not build");
  assert.equal(sent.length, 0, "it handed a half-built letter to the mailer");
  assert.ok(
    noted.some(([level, detail]) => level === "error" && detail?.template === "order_shipped"),
    "a letter that could not be built left no trace in the log"
  );
});
