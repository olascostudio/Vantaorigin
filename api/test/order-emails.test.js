// The letters a printed book generates.
//
// These are pure functions with no database behind them, so what is worth
// holding still is not that they run. It is that each one says something true
// with whatever it was handed, and nothing when it was handed nothing: an
// order email that invents an account number, or prints the word "undefined"
// where a courier should be, is worse than no email at all.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL = "pglite://.pglite-order-emails";
process.env.NODE_ENV = "test";
process.env.EMAIL_DRIVER = "console";
process.env.APP_ORIGIN = "https://www.vantaorigin.com";

const {
  orderPlacedEmail,
  paymentReceivedEmail,
  orderShippedEmail,
  bookSoldEmail,
  payoutSentEmail,
  printerApplicationReceivedEmail,
  printerApplicationAcceptedEmail,
  printerApplicationDeclinedEmail,
  printJobEmail,
} = await import("../src/emails/templates.js");

const ORDER_URL = "https://www.vantaorigin.com/order/abc123";

// One of each, with everything filled in. Used by the sweeps below, which
// care about properties every letter has to hold rather than about any one
// letter's words.
const everyLetter = () => [
  [
    "orderPlaced",
    orderPlacedEmail({
      name: "Ada",
      title: "The Salt Road",
      quantity: 2,
      totalMinor: 1250000,
      currency: "NGN",
      reference: "VO-7Q2M",
      orderUrl: ORDER_URL,
      payTo: { bankName: "GTBank", accountName: "VantaOrigin Ltd", accountNumber: "0123456789" },
    }),
  ],
  [
    "paymentReceived",
    paymentReceivedEmail({
      name: "Ada",
      title: "The Salt Road",
      amountMinor: 1250000,
      currency: "NGN",
      orderUrl: ORDER_URL,
    }),
  ],
  [
    "orderShipped",
    orderShippedEmail({
      name: "Ada",
      title: "The Salt Road",
      courier: "GIG Logistics",
      trackingNumber: "GIG889213",
      orderUrl: ORDER_URL,
    }),
  ],
  [
    "bookSold",
    bookSoldEmail({
      user: { firstName: "Tunde" },
      title: "The Salt Road",
      quantity: 2,
      shareMinor: 420000,
      currency: "NGN",
      ordersUrl: "https://www.vantaorigin.com/studio/orders",
    }),
  ],
  [
    "payoutSent",
    payoutSentEmail({
      user: { firstName: "Tunde" },
      amountMinor: 420000,
      currency: "NGN",
      bankName: "Kuda",
      last4: "4417",
      reference: "PO-2291",
    }),
  ],
  [
    "applicationReceived",
    printerApplicationReceivedEmail({ contactName: "Ngozi", shopName: "Ikeja Print House" }),
  ],
  [
    "applicationAccepted",
    printerApplicationAcceptedEmail({
      contactName: "Ngozi",
      shopName: "Ikeja Print House",
      inviteUrl: "https://www.vantaorigin.com/print/invite/tok123",
      days: 14,
    }),
  ],
  [
    "applicationDeclined",
    printerApplicationDeclinedEmail({
      contactName: "Ngozi",
      shopName: "Ikeja Print House",
      reason: "We already have two shops covering Lagos.",
    }),
  ],
  [
    "printJob",
    printJobEmail({
      contactName: "Ngozi",
      title: "The Salt Road",
      quantity: 2,
      town: "Enugu",
      jobUrl: "https://www.vantaorigin.com/print",
    }),
  ],
];

test("every letter has a subject, a sheet and a plain part", () => {
  for (const [name, letter] of everyLetter()) {
    assert.ok(letter.subject?.trim(), `${name} has no subject`);
    assert.ok(letter.html?.includes("<!doctype html>"), `${name} is not a whole document`);
    assert.ok(letter.text?.trim(), `${name} has no plain part`);
    // The plain part is the one some people read, and some spam filters
    // weigh an email with no text part as more likely to be junk.
    assert.ok(letter.text.length > 60, `${name}'s plain part is too thin to be a letter`);
  }
});

test("no letter says undefined, null or NaN anywhere", () => {
  // The way a template breaks in production is not an exception. It is the
  // word "undefined" sitting where a tracking number should be.
  for (const [name, letter] of everyLetter()) {
    for (const [part, body] of [
      ["subject", letter.subject],
      ["html", letter.html],
      ["text", letter.text],
    ]) {
      for (const word of ["undefined", "null", "NaN"]) {
        assert.ok(!body.includes(word), `${name}'s ${part} contains "${word}"`);
      }
    }
  }
});

test("no em dashes and no en dashes, in any form", () => {
  // The house rule, and it holds for the entity spellings too: a reader sees
  // the rendered character, not the source.
  const banned = ["—", "–", "&mdash;", "&ndash;", "&#8212;", "&#8211;"];
  for (const [name, letter] of everyLetter()) {
    for (const [part, body] of [
      ["subject", letter.subject],
      ["html", letter.html],
      ["text", letter.text],
    ]) {
      for (const dash of banned) {
        assert.ok(!body.includes(dash), `${name}'s ${part} contains ${JSON.stringify(dash)}`);
      }
    }
  }
});

test("every letter draws its text in a palette colour", () => {
  // The share cards were drawn as empty boxes and the newsletter body was
  // written in near white on white paper, both because a second file had its
  // own idea of a colour. These letters introduce facts(), which sets two
  // more colours, so the set is pinned: a colour that is not in the palette
  // is a colour nobody has measured against the paper.
  const palette = new Set([
    "#1b2233", // INK
    "#39435a", // BODY
    "#6b7585", // MUTED
    "#df1871", // PINK, links in running text
    "#eb1c8d", // BRAND_PINK, white bold on a button
    "#ffffff", // on the button and in the shell
  ]);

  for (const [name, letter] of everyLetter()) {
    const used = [...letter.html.matchAll(/color:(#[0-9a-fA-F]{6})/g)].map((found) =>
      found[1].toLowerCase()
    );
    assert.ok(used.length > 0, `${name} sets no text colour at all`);
    for (const colour of used) {
      assert.ok(palette.has(colour), `${name} draws text in ${colour}, which is not in the palette`);
    }
  }
});

test("kobo and pence read as money, with a fraction only where there is one", () => {
  const ngn = orderPlacedEmail({
    name: "Ada",
    title: "A",
    quantity: 1,
    totalMinor: 1250000,
    currency: "NGN",
    orderUrl: ORDER_URL,
  });
  assert.ok(ngn.text.includes("₦12,500"), `NGN 1250000 kobo should read as 12,500: ${ngn.text}`);

  // 290 pence is 2.90. Rounding it to 3 loses real money on the line where
  // somebody decides whether to pay.
  const gbp = orderPlacedEmail({
    name: "Ada",
    title: "A",
    quantity: 1,
    totalMinor: 290,
    currency: "GBP",
    orderUrl: ORDER_URL,
  });
  assert.ok(gbp.text.includes("£2.90"), `290 pence should read as 2.90: ${gbp.text}`);
});

test("with no account to pay into, the order email invents none", () => {
  // This is the one that would be a real injury. Until the receiving account
  // is configured, the letter has to send the buyer to the order page rather
  // than name an account that is not ours.
  const letter = orderPlacedEmail({
    name: "Ada",
    title: "The Salt Road",
    quantity: 1,
    totalMinor: 625000,
    currency: "NGN",
    reference: "VO-7Q2M",
    orderUrl: ORDER_URL,
  });

  for (const word of ["Account number", "Account name", "Bank"]) {
    assert.ok(!letter.html.includes(word), `it offered a "${word}" line with no account configured`);
  }
  assert.ok(!letter.text.includes("account above"), "it pointed at an account that is not there");
  assert.ok(letter.text.includes("how to pay"), "it did not say where to go instead");
  // The order itself still has to be in there.
  assert.ok(letter.text.includes("₦6,250"), "the total went missing");
});

test("with an account, the reference is in the letter", () => {
  // A transfer with no reference is a payment nobody can match to an order,
  // which is the whole job of the admin screen this feeds.
  const letter = orderPlacedEmail({
    name: "Ada",
    title: "The Salt Road",
    quantity: 1,
    totalMinor: 625000,
    currency: "NGN",
    reference: "VO-7Q2M",
    orderUrl: ORDER_URL,
    payTo: { bankName: "GTBank", accountName: "VantaOrigin Ltd", accountNumber: "0123456789" },
  });

  assert.ok(letter.html.includes("VO-7Q2M"), "the reference is not in the sheet");
  assert.ok(letter.text.includes("VO-7Q2M"), "the reference is not in the plain part");
  assert.ok(letter.html.includes("0123456789"), "the account number is not in the sheet");
});

test("a fact with nothing in it is left out rather than left blank", () => {
  // A courier is optional on the printer's update, so a shipped letter can
  // arrive with a tracking number and no courier name.
  const letter = orderShippedEmail({
    name: "Ada",
    title: "The Salt Road",
    trackingNumber: "GIG889213",
    orderUrl: ORDER_URL,
  });

  assert.ok(!letter.html.includes("Courier"), "it printed an empty Courier row");
  assert.ok(letter.html.includes("GIG889213"), "the tracking number went missing");
  assert.ok(letter.subject.includes("GIG889213"), "the tracking number is not in the subject");
});

test("a declined application with no reason leaves no empty paragraph", () => {
  const letter = printerApplicationDeclinedEmail({
    contactName: "Ngozi",
    shopName: "Ikeja Print House",
  });
  assert.ok(!/<p[^>]*>\s*<\/p>/.test(letter.html), "it rendered an empty paragraph");
  assert.ok(letter.text.includes("apply again"), "it closed the door entirely");
});

test("a buyer with no name is greeted anyway", () => {
  // Buyers need no account, so there may be no name to use. "Hi ," is worse
  // than no greeting.
  for (const name of [undefined, "", "   "]) {
    const letter = paymentReceivedEmail({
      name,
      title: "The Salt Road",
      amountMinor: 625000,
      currency: "NGN",
      orderUrl: ORDER_URL,
    });
    assert.ok(letter.text.startsWith("Hi there,"), `greeting broke on ${JSON.stringify(name)}`);
  }
});

test("the print job letter carries no delivery address", () => {
  // The files and the address live behind the sign-in. An email forwarded
  // once would otherwise carry a reader's home address with it, so the
  // template takes a town and ignores anything else it is handed.
  const letter = printJobEmail({
    contactName: "Ngozi",
    title: "The Salt Road",
    quantity: 2,
    town: "Enugu",
    jobUrl: "https://www.vantaorigin.com/print",
    address: "12 Awolowo Road, Flat 4",
    buyerEmail: "reader@example.com",
  });

  assert.ok(letter.html.includes("Enugu"), "the town went missing");
  assert.ok(!letter.html.includes("Awolowo"), "the street address reached the inbox");
  assert.ok(!letter.html.includes("reader@example.com"), "the buyer's address reached the printer");
  assert.ok(!letter.text.includes("Awolowo"), "the street address reached the plain part");
});

test("a title is escaped rather than rendered", () => {
  // Creators type their own titles.
  const letter = paymentReceivedEmail({
    name: "Ada",
    title: '<script>alert(1)</script>',
    amountMinor: 625000,
    currency: "NGN",
    orderUrl: ORDER_URL,
  });
  assert.ok(!letter.html.includes("<script>"), "a title was rendered as markup");
  assert.ok(letter.html.includes("&lt;script&gt;"), "the title was dropped instead of escaped");
});

test("a creator is told their share is not spendable yet", () => {
  // True of the system as it stands: nothing can mark an order delivered, so
  // every share is held. If that ever changes, this letter has to change
  // with it, and this test is the reminder.
  const letter = bookSoldEmail({
    user: { firstName: "Tunde" },
    title: "The Salt Road",
    quantity: 1,
    shareMinor: 210000,
    currency: "NGN",
    ordersUrl: "https://www.vantaorigin.com/studio/orders",
  });
  assert.ok(letter.text.includes("held until"), "it implied the money was available");
  assert.ok(letter.text.includes("₦2,100"), "the share went missing");
});

test("every button and link in a letter points somewhere", () => {
  for (const [name, letter] of everyLetter()) {
    const hrefs = [...letter.html.matchAll(/href="([^"]*)"/g)].map((found) => found[1]);
    for (const href of hrefs) {
      assert.ok(href.trim(), `${name} has an empty href`);
      assert.ok(
        href.startsWith("https://") || href.startsWith("mailto:"),
        `${name} points at ${href}`
      );
    }
  }
});

// ---------------------------------------------------------------------------
// Handed less than it asked for.
//
// The sweep above fills every field of every letter, which is why it could
// not see the real defect: `orderPlacedEmail({}).subject` was "How to pay for
// undefined" while all fourteen tests passed. These call the same nine
// templates with nothing in them.
// ---------------------------------------------------------------------------

// Every template, called with one value in every field it takes. The point is
// that adding a template here is the only work needed to put it under all of
// the sweeps below.
const CALLERS = {
  orderPlacedEmail: (v) =>
    orderPlacedEmail({
      name: v,
      title: v,
      quantity: v,
      totalMinor: v,
      currency: v,
      reference: v,
      orderUrl: v,
      payTo: v,
    }),
  paymentReceivedEmail: (v) =>
    paymentReceivedEmail({ name: v, title: v, amountMinor: v, currency: v, orderUrl: v }),
  orderShippedEmail: (v) =>
    orderShippedEmail({ name: v, title: v, courier: v, trackingNumber: v, orderUrl: v }),
  bookSoldEmail: (v) =>
    bookSoldEmail({ user: v, title: v, quantity: v, shareMinor: v, currency: v, ordersUrl: v }),
  payoutSentEmail: (v) =>
    payoutSentEmail({ user: v, amountMinor: v, currency: v, bankName: v, last4: v, reference: v }),
  printerApplicationReceivedEmail: (v) =>
    printerApplicationReceivedEmail({ contactName: v, shopName: v }),
  printerApplicationAcceptedEmail: (v) =>
    printerApplicationAcceptedEmail({ contactName: v, shopName: v, inviteUrl: v, days: v }),
  printerApplicationDeclinedEmail: (v) =>
    printerApplicationDeclinedEmail({ contactName: v, shopName: v, reason: v }),
  printJobEmail: (v) =>
    printJobEmail({ contactName: v, title: v, quantity: v, town: v, jobUrl: v }),
};

// Nothing, in each of the ways a database row can hand you nothing.
const NOTHINGS = [
  ["undefined", undefined],
  ["null", null],
  ["NaN", Number.NaN],
  ["empty string", ""],
  ["whitespace", "   "],
];

const parts = (letter) => [
  ["subject", letter.subject],
  ["html", letter.html],
  ["text", letter.text],
];

test("no letter prints the word undefined, null or NaN, whatever it is handed", () => {
  // The defect this replaces: every subject, preview line and plain-text line
  // interpolates raw, where escape()'s default parameter does not reach. A
  // buyer's inbox read "New print job: undefined" and the suite was green.
  for (const [name, call] of Object.entries(CALLERS)) {
    for (const [label, value] of NOTHINGS) {
      let letter;
      assert.doesNotThrow(() => {
        letter = call(value);
      }, `${name} threw on ${label}`);

      for (const [part, body] of parts(letter)) {
        for (const word of ["undefined", "null", "NaN"]) {
          assert.ok(
            !body.includes(word),
            `${name} with ${label} put "${word}" in its ${part}:\n${body.slice(0, 400)}`
          );
        }
      }
    }
  }
});

test("a letter handed nothing still says something", () => {
  // Degrading must not mean going blank. "How to pay for " is as bad as
  // "How to pay for undefined": both tell the reader their book has no name.
  for (const [name, call] of Object.entries(CALLERS)) {
    for (const [label, value] of NOTHINGS) {
      const letter = call(value);
      assert.ok(letter.subject.trim(), `${name} with ${label} has an empty subject`);
      // No subject should trail off into nothing where a noun was meant.
      assert.ok(
        !/\s(for|bought|to)\s*$/.test(letter.subject),
        `${name} with ${label} has a subject that stops mid-sentence: ${letter.subject}`
      );
      assert.ok(letter.text.trim().length > 60, `${name} with ${label} has no letter left`);
    }
  }
});

test("a letter handed nothing draws no dead button", () => {
  // href="" under "Your portal is below" is a button that silently does
  // nothing, beneath a sentence promising it works.
  for (const [name, call] of Object.entries(CALLERS)) {
    for (const [label, value] of NOTHINGS) {
      const letter = call(value);
      assert.ok(!letter.html.includes('href=""'), `${name} with ${label} drew an empty href`);
      assert.ok(
        !letter.text.includes("link above"),
        `${name} with ${label} promised a link it did not include`
      );
      assert.ok(
        !letter.html.includes("link below"),
        `${name} with ${label} pointed below at nothing`
      );
    }
  }
});

test("no em or en dashes in any branch, not just the ones the full sweep renders", () => {
  // The full sweep always passes payTo and always passes a shop name, so half
  // of four templates was never rendered by the dash test at all.
  const banned = ["—", "–", "&mdash;", "&ndash;", "&#8212;", "&#8211;"];
  for (const [name, call] of Object.entries(CALLERS)) {
    for (const [label, value] of NOTHINGS) {
      const letter = call(value);
      for (const [part, body] of parts(letter)) {
        for (const dash of banned) {
          assert.ok(!body.includes(dash), `${name} with ${label}: ${part} contains ${JSON.stringify(dash)}`);
        }
      }
    }
  }
});

test("half an account is treated as no account at all", () => {
  // The real one. The guard tested the object, so { accountNumber } passed
  // it, facts() dropped the three empty rows, and the letter went out with a
  // bare ten digit NUBAN and no bank named, under a sentence telling the
  // reader to transfer money to it. The same ten digits exist at several
  // Nigerian banks.
  const partials = [
    ["empty object", {}],
    ["bank only", { bankName: "GTBank" }],
    ["bank and name, no number", { bankName: "GTBank", accountName: "VantaOrigin Ltd" }],
    ["number only", { accountNumber: "0123456789" }],
    ["blank number", { bankName: "GTBank", accountName: "VantaOrigin Ltd", accountNumber: "" }],
    ["whitespace number", { bankName: "GTBank", accountName: "VantaOrigin Ltd", accountNumber: " " }],
  ];

  for (const [label, payTo] of partials) {
    const letter = orderPlacedEmail({
      name: "Ada",
      title: "The Salt Road",
      quantity: 1,
      totalMinor: 625000,
      currency: "NGN",
      reference: "VO-7Q2M",
      orderUrl: ORDER_URL,
      payTo,
    });

    for (const [part, body] of parts(letter)) {
      assert.ok(
        !body.includes("account above"),
        `${label}: the ${part} told the buyer to pay into an account it never showed`
      );
      assert.ok(!body.includes("0123456789"), `${label}: a bare account number reached the ${part}`);
      assert.ok(!body.includes("Account number"), `${label}: it offered an Account number row`);
    }
    assert.ok(
      letter.text.includes("how to pay"),
      `${label}: it did not send the buyer anywhere instead`
    );
  }
});

test("a whole account is still shown whole", () => {
  // The guard must not be so strict that the working case stops working.
  const letter = orderPlacedEmail({
    name: "Ada",
    title: "The Salt Road",
    quantity: 1,
    totalMinor: 625000,
    currency: "NGN",
    reference: "VO-7Q2M",
    orderUrl: ORDER_URL,
    payTo: { bankName: "GTBank", accountName: "VantaOrigin Ltd", accountNumber: "0123456789" },
  });
  for (const shown of ["GTBank", "VantaOrigin Ltd", "0123456789", "VO-7Q2M", "account above"]) {
    assert.ok(letter.html.includes(shown), `the account is incomplete: ${shown} is missing`);
    assert.ok(letter.text.includes(shown), `the plain part is incomplete: ${shown} is missing`);
  }
});

test("an account with no reference still says where to send the money", () => {
  const letter = orderPlacedEmail({
    name: "Ada",
    title: "The Salt Road",
    quantity: 1,
    totalMinor: 625000,
    currency: "NGN",
    orderUrl: ORDER_URL,
    payTo: { bankName: "GTBank", accountName: "VantaOrigin Ltd", accountNumber: "0123456789" },
  });
  assert.ok(letter.text.includes("account above"), "it dropped the instruction with the reference");
  assert.ok(!letter.text.includes("as the reference"), "it asked for a reference it did not give");
  assert.ok(!letter.html.includes("Reference"), "it printed an empty Reference row");
});

test("only https gets drawn as a link", () => {
  // Every URL here is built by our own routes, so anything else means
  // something upstream is wrong. A javascript: href behind a button is the
  // case worth refusing outright rather than reasoning about.
  for (const url of ["javascript:alert(1)", "http://insecure.test/o", "/order/abc", "not a url"]) {
    const letter = paymentReceivedEmail({
      name: "Ada",
      title: "The Salt Road",
      amountMinor: 625000,
      currency: "NGN",
      orderUrl: url,
    });
    assert.ok(!letter.html.includes(url), `it drew ${url} as a link`);
    assert.ok(
      !letter.html.includes("Follow your order"),
      `it drew a button for ${url}`
    );
  }
});

test("a title is escaped on the path that uses strong, not only the one that uses facts", () => {
  // The earlier escaping test only exercised paymentReceivedEmail, whose
  // title goes through facts(). Five templates put the title or shop name
  // through strong() instead, and stripping the escape from strong() left
  // every test passing.
  const nasty = '<img src=x onerror="alert(1)">';

  const shipped = orderShippedEmail({
    name: "Ada",
    title: nasty,
    trackingNumber: "T1",
    orderUrl: ORDER_URL,
  });
  // The masthead is an <img>, so the tag alone proves nothing. The quoted
  // handler is what only survives if escape() stopped running.
  assert.ok(
    !shipped.html.includes("onerror=\"alert(1)\""),
    "a title was rendered as markup through strong()"
  );
  assert.ok(shipped.html.includes("&lt;img"), "the title was dropped instead of escaped");

  const sold = bookSoldEmail({
    user: { firstName: "Tunde" },
    title: nasty,
    quantity: 1,
    shareMinor: 1000,
    currency: "NGN",
    ordersUrl: "https://www.vantaorigin.com/studio/orders",
  });
  assert.ok(!sold.html.includes("onerror=\"alert(1)\""), "bookSold rendered a title as markup");

  const accepted = printerApplicationAcceptedEmail({
    contactName: "Ngozi",
    shopName: nasty,
    inviteUrl: "https://www.vantaorigin.com/print/invite/tok123",
    days: 14,
  });
  assert.ok(
    !accepted.html.includes("onerror=\"alert(1)\""),
    "the shop name was rendered as markup"
  );
});

test("the one sentence that has to be in the pre-payment letter is in both parts", () => {
  // Nothing has been charged. It is the only letter that goes out before any
  // money moves, and deleting that sentence from the plain part left all
  // fourteen earlier tests green.
  const letter = orderPlacedEmail({
    name: "Ada",
    title: "The Salt Road",
    quantity: 1,
    totalMinor: 625000,
    currency: "NGN",
    orderUrl: ORDER_URL,
  });
  assert.ok(
    letter.html.includes("Nothing has been charged yet."),
    "the sheet does not say nothing has been charged"
  );
  assert.ok(
    letter.text.includes("Nothing has been charged yet."),
    "the plain part does not say nothing has been charged"
  );
});

test("a four hundred character title cannot blow the sheet open", () => {
  // Measured in a browser, a 400 character title dragged the 600px sheet to
  // 4179px and took the button and the footer off screen with it. A creator
  // types the title and a courier supplies the tracking number, so neither
  // length is ours to control.
  const long = "The Salt Road ".repeat(40).trim();
  const letter = orderShippedEmail({
    name: "Ada",
    title: long,
    courier: "GIG",
    trackingNumber: "G".repeat(123),
    orderUrl: ORDER_URL,
  });

  // The cell has to be told it may break, or one long word pushes it wide.
  const cells = letter.html.match(/<td[^>]*border-bottom[^>]*>/g) ?? [];
  assert.ok(cells.length > 0, "no fact rows rendered");
  for (const cell of cells) {
    assert.ok(cell.includes("word-break:break-word"), `a fact cell cannot wrap: ${cell}`);
  }

  // RFC 5322 stops a header at 998 bytes, and a mail app shows a fraction of
  // that.
  assert.ok(
    Buffer.byteLength(letter.subject, "utf8") < 200,
    `the subject is ${Buffer.byteLength(letter.subject, "utf8")} bytes: ${letter.subject.slice(0, 80)}`
  );
});

test("a typed title cannot smuggle a newline or a bidi override into a subject", () => {
  // Creators type titles and print shops type shop names. A newline in a
  // value that reaches a subject line is header injection, and a bidi
  // override reverses what follows it, so a title can be made to read on
  // screen as something other than the characters it holds.
  const injected = paymentReceivedEmail({
    name: "Ada",
    title: "Book\r\nBcc: somebody@evil.test",
    amountMinor: 100,
    currency: "NGN",
    orderUrl: ORDER_URL,
  });
  assert.ok(!/[\r\n]/.test(injected.subject), `a newline survived: ${JSON.stringify(injected.subject)}`);

  const spoofed = orderShippedEmail({
    name: "Ada",
    title: "moc.knab‮gro.nigiroatnav",
    trackingNumber: "T1",
    orderUrl: ORDER_URL,
  });
  for (const [part, body] of [
    ["subject", spoofed.subject],
    ["html", spoofed.html],
    ["text", spoofed.text],
  ]) {
    assert.ok(
      !/[‪-‮⁦-⁩‎‏]/.test(body),
      `a bidi override survived in the ${part}`
    );
  }

  // And the stripping must not eat ordinary text. The first attempt at this
  // wrote /s+/ instead of /\s+/ and quietly removed the letter s from every
  // title in the system.
  const ordinary = orderShippedEmail({
    name: "Ada",
    title: "The Salt Road: Stories",
    courier: "GIG Logistics",
    trackingNumber: "GIG889213",
    orderUrl: ORDER_URL,
  });
  assert.equal(
    ordinary.subject,
    "The Salt Road: Stories is on its way, tracking GIG889213",
    "an ordinary title did not survive the stripping intact"
  );
  assert.ok(ordinary.html.includes("GIG Logistics"), "the courier did not survive intact");
});
