// Creators' emails by Amazon, and what Amazon says back.
//
// Amazon's own client runs here, pointed at a pretend Amazon on this
// machine, so what is checked is what would have gone over the wire.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createSign, generateKeyPairSync, randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { eq, sql } from "drizzle-orm";

let answer; // how the pretend Amazon answers
let letters = [];
const amazon = createServer((request, response) => {
  let body = "";
  request.on("data", (part) => (body += part));
  request.on("end", async () => {
    letters.push({ headers: request.headers, ...JSON.parse(body) });
    const { status = 200, type, json } = await answer();
    response.writeHead(status, {
      "content-type": "application/json",
      ...(type ? { "x-amzn-errortype": type } : {}),
    });
    response.end(JSON.stringify(json));
  });
});
await new Promise((resolve) => amazon.listen(0, "127.0.0.1", resolve));

const dataDir = ".pglite-ses-test";
const TOPIC = "arn:aws:sns:eu-north-1:123456789012:creator-emails";
Object.assign(process.env, {
  DATABASE_URL: `pglite://${dataDir}`,
  NODE_ENV: "test",
  EMAIL_DRIVER: "resend",
  RESEND_API_KEY: "test",
  API_PUBLIC_URL: "https://api.vantaorigin.test",
  CREATOR_EMAILS: "on",
  SES_ACCESS_KEY_ID: "test-key",
  SES_SECRET_ACCESS_KEY: "test-secret",
  SES_TOPIC_ARN: TOPIC,
  AWS_ENDPOINT_URL_SESV2: `http://127.0.0.1:${amazon.address().port}`,
});

const { config } = await import("../src/config.js");
const { buildApp } = await import("../src/app.js");
const { migrate } = await import("../src/db/migrate.js");
const { db, endConnection } = await import("../src/db/client.js");
const {
  creatorEmailRecipients,
  creatorEmails,
  creatorMail,
  creatorSubscriptions,
  emailLog,
  suppressionList,
  termsVersions,
  userTermsAcceptance,
  users,
  webhookEvents,
} = await import("../src/db/schema.js");
const { deliverWaiting, isOpen } = await import("../src/creator-emails.js");
const { mailer } = await import("../src/adapters/email.js");
const { encodedFrom, sesState } = await import("../src/adapters/ses.js");

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const stranger = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
const CERT = "https://sns.eu-north-1.amazonaws.com/SimpleNotificationService-abc123.pem";

let app;
let artist;
let cookie;
let fetched = [];
let certificate;
let byResend = 0;
const realFetch = globalThis.fetch;

// Written out here on its own, from Amazon's documentation, so a mistake in
// ours is not checked against itself.
const signed = (fields, { key = privateKey, version = "1" } = {}) => {
  const message = { MessageId: randomUUID(), TopicArn: TOPIC, Timestamp: new Date().toISOString(), SigningCertURL: CERT, SignatureVersion: version, ...fields };
  const names =
    message.Type === "Notification"
      ? ["Message", "MessageId", ...(message.Subject ? ["Subject"] : []), "Timestamp", "TopicArn", "Type"]
      : ["Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type"];
  const text = names.map((name) => `${name}\n${message[name]}\n`).join("");
  return {
    Signature: createSign(version === "2" ? "RSA-SHA256" : "RSA-SHA1").update(text).sign(key, "base64"),
    ...message,
  };
};
const post = (message) =>
  app.inject({
    method: "POST",
    url: "/webhooks/ses",
    headers: { "content-type": "text/plain; charset=UTF-8", "x-forwarded-for": `10.1.0.${fetched.length % 250}` },
    payload: typeof message === "string" ? message : JSON.stringify(message),
  });
const news = (about, options) => signed({ Type: "Notification", Message: JSON.stringify(about) }, options);
const bounce = (id, email, bounceType = "Permanent") => ({
  notificationType: "Bounce",
  mail: { messageId: id, destination: [email] },
  bounce: { bounceType, bounceSubType: "General", bouncedRecipients: [{ emailAddress: email }] },
});
const complaint = (id, email, extra = {}) => ({
  notificationType: "Complaint",
  mail: { messageId: id, destination: [email] },
  complaint: { complainedRecipients: [{ emailAddress: email }], ...extra },
});

const readers = async (n) => {
  for (let i = 1; i <= n; i += 1) {
    const email = `r${i}@readers.test`;
    await db.insert(users).values({ email, username: `r${i}`, passwordHash: "x".repeat(60), emailVerifiedAt: new Date() }).onConflictDoNothing();
    const [person] = await db.select().from(users).where(eq(users.email, email));
    await db.insert(creatorSubscriptions).values({ creatorId: artist.id, subscriberId: person.id, status: "subscribed", consentAt: new Date(), token: randomUUID() });
  }
};
const ask = (method, url, payload) => app.inject({ method, url, headers: { ...(cookie ? { cookie } : {}), "x-forwarded-for": randomUUID() }, ...(payload ? { payload } : {}) });
const draft = async () => {
  const res = await ask("POST", "/me/creator/emails", { subject: "Chapter four, đã xong", body: "<p>It is done.</p>" });
  assert.equal(res.statusCode, 201, res.body);
  return res.json().id ?? res.json().email.id;
};
const send = async () => {
  const id = await draft();
  const res = await ask("POST", `/me/creator/emails/${id}/send`);
  assert.ok(res.statusCode < 300, res.body);
  await deliverWaiting();
  return id;
};
const copies = () => db.select().from(creatorEmailRecipients);

before(async () => {
  await migrate();
  app = await buildApp();
  globalThis.fetch = async (url) => {
    if (String(url) === "https://api.resend.com/emails") {
      byResend += 1;
      return Response.json({ id: "resend" });
    }
    fetched.push(String(url));
    return certificate(String(url));
  };
  const made = await ask("POST", "/auth/signup", { email: "artist@vantaorigin.test", username: "artist", password: "supersecret1" });
  cookie = [made.headers["set-cookie"]].flat()[0].split(";")[0];
  await db.update(users).set({ emailVerifiedAt: new Date(), firstName: "Adé", lastName: "Ọlá" });
  [artist] = await db.select().from(users);
  const [terms] = await db.select().from(termsVersions).where(eq(termsVersions.kind, "creator_terms"));
  await db.insert(userTermsAcceptance).values({ userId: artist.id, version: terms.version });
});

beforeEach(async () => {
  for (const table of [creatorEmails, creatorMail, creatorSubscriptions, suppressionList, emailLog, webhookEvents]) {
    await db.delete(table);
  }
  let n = 0;
  answer = () => ({ json: { MessageId: `ses-${(n += 1)}` } });
  certificate = async () => new Response(publicKey.export({ type: "spki", format: "pem" }));
  letters = [];
  fetched = [];
  byResend = 0;
  Object.assign(config, { SES_SECRET_ACCESS_KEY: "test-secret", SES_TOPIC_ARN: TOPIC });
});

after(async () => {
  globalThis.fetch = realFetch;
  await app?.close();
  amazon.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

test("a creator's email goes by Amazon, with its own unsubscribe button", async () => {
  await readers(2);
  await send();
  assert.equal(letters.length, 2);
  assert.equal(byResend, 0);
  const [letter] = letters;
  assert.match(letter.headers.authorization, /Credential=test-key\/\d+\/eu-north-1\/ses\//);
  assert.equal(letter.Destination.ToAddresses.length, 1);
  assert.equal(letter.Content.Simple.Subject.Data, "Chapter four, đã xong");
  assert.match(letter.Content.Simple.Body.Html.Data, /It is done/);
  assert.match(letter.Content.Simple.Body.Text.Data, /It is done/);
  const headers = Object.fromEntries(letter.Content.Simple.Headers.map((h) => [h.Name, h.Value]));
  assert.match(headers["List-Unsubscribe"], /^<https:\/\/api\.vantaorigin\.test\/.+token=.+>$/);
  assert.equal(headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  assert.deepEqual((await copies()).map((c) => c.providerMessageId).sort(), ["ses-1", "ses-2"]);
});

test("a name with accents is written so mail apps can read it", async () => {
  await readers(1);
  await send();
  const from = letters[0].FromEmailAddress;
  assert.match(from, /^[\x20-\x7e]+$/);
  const name = [...from.matchAll(/=\?UTF-8\?B\?([^?]+)\?=/g)].map((m) => Buffer.from(m[1], "base64").toString()).join("");
  assert.equal(name, "Adé Ọlá via VantaOrigin");
  assert.match(from, / <[^<>]+@vantaorigin\.com>$/);
  const long = encodedFrom(`"${"Ọ".repeat(60)} via VantaOrigin" <a@b.co>`);
  for (const word of long.split(" ").slice(0, -1)) assert.ok(word.length <= 75, word);
  assert.equal(encodedFrom('"Ada via VantaOrigin" <a@b.co>'), '"Ada via VantaOrigin" <a@b.co>');
});

test("the test copy goes by Amazon too, and a sign-in code does not", async () => {
  const id = await draft();
  const res = await ask("POST", `/me/creator/emails/${id}/test`);
  assert.ok(res.statusCode < 300, res.body);
  assert.equal(letters.length, 1);
  assert.equal(byResend, 0);
  await mailer.send({ to: "x@readers.test", subject: "Code", html: "1", kind: "transactional" });
  assert.equal(letters.length, 1);
  assert.equal(byResend, 1);
});

test("half set up means shut, not sent some other way", async () => {
  for (const change of [{ SES_SECRET_ACCESS_KEY: "" }, { SES_TOPIC_ARN: "" }, { SES_TOPIC_ARN: "creator-emails" }]) {
    Object.assign(config, { SES_SECRET_ACCESS_KEY: "test-secret", SES_TOPIC_ARN: TOPIC }, change);
    assert.equal(sesState(), "incomplete");
    assert.equal(isOpen(), false);
  }
});

test("when Amazon refuses us everybody keeps their place", async () => {
  await readers(3);
  for (const no of [
    { status: 403, type: "InvalidClientTokenId", json: { message: "bad key" } },
    { status: 429, type: "TooManyRequestsException", json: { message: "slow down" } },
    { status: 400, type: "SendingPausedException", json: { message: "paused" } },
    { status: 400, type: "MessageRejected", json: { message: "Email address is not verified." } },
    { status: 400, type: "MessageRejected", json: { message: "Sending suspended for this account." } },
    { status: 400, type: "ThrottlingException", json: { message: "Rate exceeded" } },
  ]) {
    await db.delete(creatorEmails);
    letters = [];
    answer = () => no;
    await send();
    assert.equal(letters.length, 1, no.type);
    assert.deepEqual((await copies()).map((c) => c.status), ["waiting", "waiting", "waiting"], no.type);
  }
});

test("a server error is not tried twice, and the others still go", async () => {
  await readers(2);
  let first = true;
  answer = () => {
    if (!first) return { json: { MessageId: "ok" } };
    first = false;
    return { status: 500, type: "InternalFailure", json: { message: "oops" } };
  };
  await send();
  assert.equal(letters.length, 2);
  assert.deepEqual((await copies()).map((c) => c.status).sort(), ["failed", "sent"]);
});

test("a dead address is never written to again", async () => {
  await readers(2);
  await send();
  const to = letters[0].Destination.ToAddresses[0];
  const message = news(bounce("ses-1", to));
  assert.equal((await post(message)).statusCode, 200);
  assert.equal((await db.select().from(suppressionList))[0].email, to);
  assert.equal((await copies()).find((c) => c.providerMessageId === "ses-1").status, "bounced");
  assert.equal((await post(message)).json().repeat, true);
  letters = [];
  await send();
  assert.equal(letters.length, 1);
  assert.notEqual(letters[0].Destination.ToAddresses[0], to);
});

test("a bounce that beats us to the database still counts", async () => {
  await readers(1);
  answer = async () => {
    assert.equal((await post(news(bounce("quick", "r1@readers.test")))).statusCode, 200);
    return { json: { MessageId: "quick" } };
  };
  await send();
  assert.equal((await copies())[0].status, "bounced");
  assert.equal((await db.select().from(emailLog))[0].status, "bounced");
});

test("a bounce sent the other way Amazon can send it is understood", async () => {
  const { notificationType, ...about } = bounce("ses-1", "r1@readers.test");
  await post(news({ eventType: notificationType, ...about }));
  assert.equal((await db.select().from(suppressionList)).length, 1);
});

test("the admin sees what Amazon said", async () => {
  await post(news(bounce("ses-1", "r1@readers.test")));
  config.ADMIN_EMAILS = "artist@vantaorigin.test";
  const recent = await ask("GET", "/admin/webhooks/recent");
  assert.equal(recent.statusCode, 200, recent.body);
  assert.equal(recent.json().events[0].bounceType, "Permanent");
  const list = (await ask("GET", "/admin/suppressions")).json();
  assert.equal(list.suppressions[0].bounceSubType, "General");
});

test("a full mailbox, or a letter rescued from spam, blocks nobody", async () => {
  await post(news(bounce("ses-1", "r1@readers.test", "Transient")));
  await post(news(complaint("ses-1", "r1@readers.test", { complaintFeedbackType: "not-spam" })));
  assert.equal((await db.select().from(suppressionList)).length, 0);
});

test("two spam reports pause the creator", async () => {
  await readers(3);
  await send();
  for (const n of [0, 1]) {
    const res = await post(news(complaint(`ses-${n + 1}`, letters[n].Destination.ToAddresses[0]), { version: "2" }));
    assert.equal(res.statusCode, 200);
  }
  const [mail] = await db.select().from(creatorMail);
  assert.equal(mail.pausedReason, "spam reports");
});

test("nobody else can block an address", async () => {
  const about = bounce("ses-1", "r1@readers.test");
  const good = news(about);
  const forged = {
    "wrong key": news(about, { key: stranger }),
    "changed after signing": { ...good, Message: JSON.stringify(bounce("ses-1", "victim@readers.test")) },
    "somebody else's topic": signed({ Type: "Notification", Message: "{}", TopicArn: "arn:aws:sns:eu-north-1:999999999999:theirs" }),
    "no signature": { ...good, Signature: undefined },
    "a type from nowhere": { ...good, Type: "constructor" },
    "nothing": "null",
  };
  for (const url of [
    "https://evil.test/SimpleNotificationService-abc123.pem",
    "http://sns.eu-north-1.amazonaws.com/SimpleNotificationService-abc123.pem",
    "https://sns.eu-north-1.amazonaws.com.evil.test/SimpleNotificationService-abc123.pem",
    "https://sns.eu-north-1.amazonaws.com@evil.test/SimpleNotificationService-abc123.pem",
    "https://sns.eu-north-1.amazonaws.com/?Action=Anything&x=.pem",
    "not a link",
  ]) {
    forged[url] = { ...good, SigningCertURL: url };
  }
  for (const [what, message] of Object.entries(forged)) {
    assert.equal((await post(message)).statusCode, 401, what);
  }
  assert.ok(fetched.every((url) => url === CERT), String(fetched));
  assert.equal((await post("not json")).statusCode, 400);
  assert.equal((await db.select().from(suppressionList)).length, 0);
  assert.equal((await db.select().from(webhookEvents)).length, 0);
});

test("the topic is confirmed only by a link of Amazon's", async () => {
  const hello = (SubscribeURL) => signed({ Type: "SubscriptionConfirmation", Message: "confirm", Token: "t", SubscribeURL });
  const link = "https://sns.eu-north-1.amazonaws.com/?Action=ConfirmSubscription&Token=t";
  certificate = async (url) => (url === link ? new Response("ok") : new Response(publicKey.export({ type: "spki", format: "pem" })));
  assert.equal((await post(hello(link))).json().confirmed, true);
  assert.ok(fetched.includes(link));
  fetched = [];
  assert.equal((await post(hello("https://evil.test/?Action=ConfirmSubscription"))).statusCode, 503);
  assert.ok(!fetched.some((url) => url.includes("evil")));
  certificate = async () => new Response("no", { status: 500 });
  assert.equal((await post(hello(link))).statusCode, 503);
});

test("news we could not act on is not mistaken for a repeat", async () => {
  const other = "https://sns.eu-north-1.amazonaws.com/SimpleNotificationService-new.pem";
  const message = { ...news(bounce("ses-1", "r1@readers.test")), SigningCertURL: other };
  certificate = async () => new Response("no", { status: 503 });
  assert.equal((await post(message)).statusCode, 503);
  certificate = async () => new Response(publicKey.export({ type: "spki", format: "pem" }));
  await db.execute(sql`ALTER TABLE suppression_list RENAME TO away`);
  try {
    assert.equal((await post(message)).statusCode, 500);
  } finally {
    await db.execute(sql`ALTER TABLE away RENAME TO suppression_list`);
  }
  assert.equal((await db.select().from(webhookEvents)).length, 0);
  assert.equal((await post(message)).statusCode, 200);
  assert.equal((await db.select().from(suppressionList)).length, 1);
});

test("the weekly report goes by Amazon", async () => {
  await readers(1);
  const [{ email, id }] = await db.select().from(users).where(eq(users.email, "r1@readers.test"));
  const resend = byResend;
  await mailer.send({
    to: email, userId: id, kind: "product_notification", category: "weekly_report",
    subject: "Your week", html: "<p>Hi</p>", text: "Hi", unsubscribeUrl: "https://api.vantaorigin.test/off",
  });
  assert.equal(letters.length, 1);
  assert.equal(letters[0].Destination.ToAddresses[0], email);
  assert.equal(byResend, resend);
});
