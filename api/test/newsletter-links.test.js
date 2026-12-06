// The word "undefined" in a real unsubscribe link.
//
// API_PUBLIC_URL is optional to the config schema, and the link builder
// used to interpolate it with String(), so a deployment that had not set
// it was mailing footers that read "undefined/newsletter/unsubscribe" and
// a List-Unsubscribe header pointing at the same nowhere. Nobody on the
// list could get off it, and nothing said so: the link looked like a link.
//
// Found in a development log, not in a report, which is the only reason it
// is being fixed before somebody sent an issue with it.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";

const dataDir = ".pglite-newsletter-links-test";
process.env.DATABASE_URL = `pglite://${dataDir}`;
process.env.NODE_ENV = "test";

const { unsubscribeLink, preferencesLink } = await import("../src/newsletter.js");

// Nothing here wants a database. It arrives anyway: reaching whyNotSendable
// means importing newsletter-send.js, which reaches db/client.js, which
// opens PGlite at import time. An open database holds the event loop, so
// without this the file passed every test and then never exited, and the
// whole suite stopped behind it. Removed only here, never in before(): the
// connection opens on import, so deleting the directory first pulls the
// files out from under a running database.
after(async () => {
  const { endConnection } = await import("../src/db/client.js");
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

const SITE = "https://api.vantaorigin.com";

test("a link is built when we know where we live", () => {
  assert.equal(
    unsubscribeLink(SITE, "abc123"),
    "https://api.vantaorigin.com/newsletter/unsubscribe?token=abc123"
  );
  assert.equal(
    preferencesLink("https://www.vantaorigin.com", "abc123"),
    "https://www.vantaorigin.com/newsletter/preferences?token=abc123"
  );
});

test("a trailing slash does not become a double one", () => {
  assert.equal(
    unsubscribeLink("https://api.vantaorigin.com///", "abc123"),
    "https://api.vantaorigin.com/newsletter/unsubscribe?token=abc123"
  );
});

test("the token is escaped, not pasted", () => {
  assert.equal(
    unsubscribeLink(SITE, "a b&c=d"),
    "https://api.vantaorigin.com/newsletter/unsubscribe?token=a%20b%26c%3Dd"
  );
});

// The bug itself.
test("no base address means no link, never the word undefined", () => {
  for (const missing of [undefined, null, "", "   "]) {
    for (const make of [unsubscribeLink, preferencesLink]) {
      const built = make(missing, "abc123");
      assert.equal(built, "", `got ${JSON.stringify(built)}`);
      assert.ok(!built.includes("undefined"), "a footer must never say undefined");
    }
  }
});

// One step along: a link that opens to a refusal is not a way out either.
test("no token means no link", () => {
  for (const missing of [undefined, null, "", "  "]) {
    assert.equal(unsubscribeLink(SITE, missing), "");
    assert.equal(preferencesLink(SITE, missing), "");
  }
});

// What the rest of the system does with the empty string. Each of these
// three asks "is there a link" and leaves its line out when there is not,
// so an unset address costs a footer line rather than printing nonsense.
test("an empty link is left out of the letter rather than printed", async () => {
  const { shell } = await import("../src/emails/layout.js");
  const { renderIssue } = await import("../src/emails/issue.js");

  const page = shell({ body: "<p>Hello</p>", unsubscribeUrl: "", newsletter: true });
  assert.ok(!page.includes("Unsubscribe</a>"), "no unsubscribe line");
  assert.ok(!page.includes("undefined"), "and nothing that says undefined");

  const letter = renderIssue(
    { subject: "Hello", blocks: [{ kind: "text", text: "Hi" }] },
    { unsubscribeUrl: "", preferencesUrl: "", newsletter: true }
  );
  assert.ok(!letter.text.includes("To leave the newsletter"), "nor in the plain copy");
  assert.ok(!letter.text.includes("undefined"));
  assert.ok(!letter.html.includes("undefined"));
});

// And the gate, which is the part that matters: rather than mail a list
// with no way off it, the send refuses and the admin page says why.
test("a newsletter will not go out when no unsubscribe link can be built", async () => {
  const { whyNotSendable } = await import("../src/newsletter-send.js");
  const { config } = await import("../src/config.js");

  const issue = { subject: "Hello", blocks: [{ kind: "text", text: "Hi" }], status: "draft" };
  const held = config.API_PUBLIC_URL;

  try {
    config.API_PUBLIC_URL = "";
    const refusal = whyNotSendable(issue, 5000);
    assert.match(refusal, /unsubscribe link/i);
    assert.match(refusal, /API_PUBLIC_URL/);

    config.API_PUBLIC_URL = SITE;
    assert.equal(whyNotSendable(issue, 5000), null, "and goes out when we can build one");
  } finally {
    config.API_PUBLIC_URL = held;
  }
});
