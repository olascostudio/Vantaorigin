// A creator emailing their subscribers.
//
// The letters here go through the real mailer to a pretend Resend, so what
// is checked is what would have left the building.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { createHmac, randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";

const dataDir = ".pglite-creator-emails-test";
const SECRET = `whsec_${Buffer.from("a secret for the tests").toString("base64")}`;
Object.assign(process.env, {
  DATABASE_URL: `pglite://${dataDir}`,
  NODE_ENV: "test",
  EMAIL_DRIVER: "resend",
  RESEND_API_KEY: "test",
  RESEND_WEBHOOK_SECRET: SECRET,
  API_PUBLIC_URL: "https://api.vantaorigin.test",
  CREATOR_EMAILS: "on",
});

const { config } = await import("../src/config.js");
const { buildApp } = await import("../src/app.js");
const { migrate } = await import("../src/db/migrate.js");
const { db, endConnection } = await import("../src/db/client.js");
const {
  characters,
  highlights,
  creatorEmailRecipients,
  creatorEmails,
  creatorMail,
  creatorSubscriptions,
  emailLog,
  suppressionList,
  termsVersions,
  userTermsAcceptance,
  users,
} = await import("../src/db/schema.js");
const { deliverWaiting, startCreatorEmails } = await import("../src/creator-emails.js");
const { mailer } = await import("../src/adapters/email.js");

let app;
const realFetch = globalThis.fetch;
const cookies = {};
const ids = {};
let post = []; // every letter that left
let resend; // how the pretend Resend answers

// Each from its own address, or the whole file shares one visitor's limit.
let asked = 0;
const ask = (method, url, who, payload) =>
  app.inject({
    method,
    url,
    headers: { "x-forwarded-for": `10.0.${(asked += 1) >> 8}.${asked & 255}`, ...(who ? { cookie: cookies[who] } : {}) },
    ...(payload ? { payload } : {}) });

const make = async (username) => {
  const email = `${username}@vantaorigin.test`;
  const res = await ask("POST", "/auth/signup", null, { email, username, password: "supersecret1" });
  cookies[username] = [res.headers["set-cookie"]].flat()[0].split(";")[0];
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  ids[username] = row.id;
};

let made = 0;
const readers = async (n, creator = "artist") => {
  const out = [];
  for (let i = 0; i < n; i += 1) {
    made += 1;
    const email = `reader${made}@readers.test`;
    const [person] = await db
      .insert(users)
      .values({ email, username: `reader${made}`, passwordHash: "x".repeat(60), emailVerifiedAt: new Date() })
      .returning();
    const token = randomUUID();
    await db.insert(creatorSubscriptions).values({
      creatorId: ids[creator],
      subscriberId: person.id,
      status: "subscribed",
      consentAt: new Date(),
      token,
      createdAt: new Date(Date.UTC(2026, 0, 1) + made * 1000),
    });
    out.push({ id: person.id, email, token });
  }
  return out;
};

const draft = async (extra = {}, who = "artist") => {
  const res = await ask("POST", "/me/creator/emails", who, {
    subject: "Chapter four is here",
    body: "<p>It is <strong>finally</strong> done.</p>",
    ...extra,
  });
  assert.equal(res.statusCode, 201, res.body);
  return res.json();
};
const send = (id, who = "artist") => ask("POST", `/me/creator/emails/${id}/send`, who);
const page = async (who = "artist") => (await ask("GET", "/me/creator/emails", who)).json();
const copies = (id) =>
  db.select().from(creatorEmailRecipients).where(eq(creatorEmailRecipients.emailId, id));

before(async () => {
  await migrate();
  app = await buildApp();
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), "https://api.resend.com/emails");
    return resend(JSON.parse(options.body));
  };
  resend = async () => Response.json({ id: "x" });

  await make("artist");
  await make("rival");
  await db.update(users).set({ emailVerifiedAt: new Date() });
  await db.update(users).set({ firstName: "Ada", lastName: "Obi" }).where(eq(users.id, ids.artist));
  const [terms] = await db.select().from(termsVersions).where(eq(termsVersions.kind, "creator_terms"));
  for (const who of ["artist", "rival"]) {
    await db.insert(userTermsAcceptance).values({ userId: ids[who], version: terms.version });
  }
});

beforeEach(async () => {
  await deliverWaiting();
  await db.delete(creatorEmails);
  await db.delete(creatorMail);
  await db.delete(creatorSubscriptions);
  await db.delete(suppressionList);
  await db.delete(emailLog);
  config.CREATOR_EMAILS = "on";
  config.CREATOR_EMAILS_A_DAY = 40;
  post = [];
  resend = async (letter) => {
    post.push(letter);
    return Response.json({ id: `m-${post.length}-${randomUUID()}` });
  };
});

after(async () => {
  globalThis.fetch = realFetch;
  await app.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

// ---- whose is it ----

test("somebody else's email cannot be seen, changed, tested, sent or deleted", async () => {
  await readers(1, "rival");
  const { id } = await draft();

  assert.deepEqual((await page("rival")).emails, []);
  for (const [method, path] of [
    ["PATCH", ""],
    ["DELETE", ""],
    ["POST", "/test"],
    ["POST", "/send"],
  ]) {
    const res = await ask(method, `/me/creator/emails/${id}${path}`, "rival", { subject: "mine now" });
    assert.equal(res.statusCode, 404, `${method} ${path}`);
  }
  assert.equal((await page()).emails[0].subject, "Chapter four is here");
  assert.equal((await ask("GET", "/me/creator/emails", null)).statusCode, 401);
  assert.equal((await ask("DELETE", "/me/creator/emails/not-an-id", "artist")).statusCode, 404);
});

test("a creator who has not agreed to the rules cannot write or send", async () => {
  const [agreed] = await db.delete(userTermsAcceptance).where(eq(userTermsAcceptance.userId, ids.rival)).returning();
  const res = await ask("POST", "/me/creator/emails", "rival", { subject: "hi" });
  await db.insert(userTermsAcceptance).values(agreed);
  assert.equal(res.statusCode, 403);
  assert.equal(res.json().needsCreatorTerms, true);
});

// ---- off until it is on ----

test("while sending is shut, drafts are kept and nothing leaves", async () => {
  await readers(2);
  config.CREATOR_EMAILS = "off";
  const { id } = await draft();

  const sent = await send(id);
  assert.equal(sent.statusCode, 409);
  assert.match(sent.json().error, /isn’t open yet/);
  assert.equal((await ask("POST", `/me/creator/emails/${id}/test`, "artist")).statusCode, 409);
  assert.equal(startCreatorEmails(), null);

  const now = await page();
  assert.equal(now.open, false);
  assert.equal(now.emails[0].status, "draft");
  assert.equal(post.length, 0);
});

test("shut part way through, the rest waits and then goes", async () => {
  await readers(3);
  const { id } = await draft();
  const normal = resend;
  resend = async (letter) => {
    config.CREATOR_EMAILS = "off";
    return normal(letter);
  };
  await send(id);
  await deliverWaiting();
  assert.equal(post.length, 1);

  config.CREATOR_EMAILS = "on";
  resend = normal;
  await deliverWaiting();
  assert.equal(post.length, 3);
  assert.equal(new Set(post.map((l) => l.to)).size, 3);
});

// ---- what arrives ----

test("each person gets one letter, from the creator, with their own way out", async () => {
  const people = await readers(3);
  const [hero] = await db
    .insert(characters)
    .values({ userId: ids.artist, name: "Kemi <3", slug: "kemi", isPublic: true })
    .returning();
  const { id } = await draft({ characterId: hero.id, button: { text: "Read it", url: "https://ada.example/4" } });

  assert.deepEqual((await send(id)).json(), { count: 3 });
  await deliverWaiting();

  assert.deepEqual(post.map((l) => l.to).sort(), people.map((p) => p.email).sort());
  for (const letter of post) {
    const { token } = people.find((p) => p.email === letter.to);
    const out = `https://api.vantaorigin.test/creators/unsubscribe?token=${token}`;
    assert.match(letter.from, /^"Ada Obi via VantaOrigin" <[^<>]+@vantaorigin\.com>$/);
    assert.equal(letter.headers["List-Unsubscribe"], `<${out}>`);
    assert.ok(letter.html.includes(out) && letter.text.includes(out));
    // Their own address is not handed to every reader.
    assert.ok(!JSON.stringify(letter).includes("artist@vantaorigin.test"));
    assert.equal(letter.reply_to, undefined);
    assert.ok(letter.html.includes("Kemi &lt;3") && letter.html.includes("https://ada.example/4"));
    assert.match(letter.html, /<strong style="color/);
    assert.match(letter.text, /It is finally done\./);
  }

  const [row] = (await page()).emails;
  assert.equal(row.status, "sent");
  assert.equal(row.count, 3);
  assert.ok(row.sentAt);
  await db.delete(characters);
  assert.equal((await page()).emails[0].character.name, "Kemi <3", "a sent email keeps its character");
});

test("a highlight goes under the message, and leads to that highlight", async () => {
  await readers(1);
  const { storage } = await import("../src/adapters/storage.js");
  const save = (body) => ask("POST", "/me/creator/emails", "artist", { subject: "x", body: "<p>x</p>", ...body });
  const ours = storage.urlFor(`${ids.artist}/highlights/a.webp`);
  const post_ = (extra) =>
    db.insert(highlights).values({ userId: ids.artist, ...extra }).returning().then(([row]) => row);
  const one = await post_({ title: "Inks <done>", content: `Page\n\nnine ${"ab ".repeat(100)}`, images: [ours] });
  const untitled = await post_({ content: "Just words", images: ["https://elsewhere.example/x.png"] });
  const [theirs] = await db.insert(highlights).values({ userId: ids.rival, title: "Not yours" }).returning();

  assert.equal((await save({ highlightId: theirs.id })).statusCode, 400);
  assert.deepEqual((await page()).highlights.map((h) => [h.title, h.imageUrl]), [
    ["Just words", null],
    ["Inks <done>", ours],
  ]);

  const { id } = await draft({ highlightId: one.id });
  assert.equal((await page()).emails[0].highlight.id, one.id);
  await send(id);
  await deliverWaiting();
  const [letter] = post;
  assert.ok(letter.html.includes("Inks &lt;done&gt;") && letter.html.includes(ours));
  assert.ok(letter.html.includes("Page nine ab") && letter.html.includes("…"));
  const link = `/creator/artist?highlight=${one.id}`;
  assert.ok(letter.html.includes(link) && letter.text.includes(link));

  // Deleted afterwards: the sent one keeps it, a draft lets go of it.
  await draft({ highlightId: untitled.id });
  await db.delete(highlights);
  const after_ = (await page()).emails;
  assert.equal(after_.find((e) => e.id === id).highlight.title, "Inks <done>");
  assert.equal(after_.find((e) => e.status === "draft").highlight, null);
});

test("the way out works, from the link and from the mail app's button", async () => {
  const [one, two] = await readers(2);
  await ask("GET", `/creators/unsubscribe?token=${one.token}`);
  // Exactly as Gmail sends it.
  const res = await app.inject({
    method: "POST",
    url: `/creators/unsubscribe?token=${two.token}`,
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload: "List-Unsubscribe=One-Click",
  });
  assert.equal(res.statusCode, 204);
  const { id } = await draft();
  assert.equal((await send(id)).statusCode, 400);
  assert.equal((await page()).audience, 0);
});

test("somebody who leaves after send was pressed does not get it", async () => {
  const people = await readers(3);
  const { id } = await draft();
  const normal = resend;
  resend = async (letter) => {
    await db
      .update(creatorSubscriptions)
      .set({ status: "unsubscribed" })
      .where(sql`${creatorSubscriptions.subscriberId} <> ${people.find((p) => p.email === letter.to).id}`);
    return normal(letter);
  };
  await send(id);
  await deliverWaiting();
  assert.equal(post.length, 1);
  assert.equal((await page()).emails[0].count, 1, "the count is who it reached");
});

test("an address that bounced or reported us is not written to or counted", async () => {
  const [gone] = await readers(2);
  await db.insert(suppressionList).values({ email: gone.email.toUpperCase(), reason: "hard_bounce" });
  assert.equal((await page()).audience, 1);
  const { id } = await draft();
  assert.deepEqual((await send(id)).json(), { count: 1 });
});

test("leaving our newsletter does not stop a creator somebody follows", async () => {
  const [one] = await readers(1);
  await assert.doesNotReject(
    mailer.send({ to: one.email, kind: "creator_email", creatorId: ids.artist, subject: "x", html: "x" })
  );
  const other = await mailer.send({ to: one.email, kind: "creator_email", creatorId: ids.rival, subject: "x", html: "x" });
  assert.equal(other.blocked, true);
  const nobody = await mailer.send({ to: one.email, kind: "creator_email", subject: "x", html: "x" });
  assert.equal(nobody.blocked, true);
  assert.equal(post.length, 1);
});

// ---- the limits ----

test("two a month on the free plan, and pressing at the same moment does not get a third", async () => {
  await readers(1);
  const all = await Promise.all([draft(), draft(), draft(), draft()]);
  const answers = await Promise.all(all.map(({ id }) => send(id)));
  assert.deepEqual(answers.map((a) => a.statusCode).sort(), [200, 200, 409, 409]);
  await deliverWaiting();
  assert.equal(post.length, 2);

  const { allowance } = await page();
  assert.equal(allowance.used, 2);
  assert.equal(new Date(allowance.resetsOn).getUTCDate(), 1);

  // Last month's do not count against this one.
  await db.update(creatorEmails).set({ queuedAt: new Date(Date.now() - 40 * 86400000) });
  assert.equal((await page()).allowance.used, 0);
});

test("the same email pressed twice goes once", async () => {
  await readers(2);
  const { id } = await draft();
  const answers = await Promise.all([send(id), send(id), send(id)]);
  assert.deepEqual(answers.map((a) => a.statusCode).sort(), [200, 409, 409]);
  await deliverWaiting();
  assert.equal(post.length, 2);
});

test("free reaches the first hundred, premium reaches them all", async () => {
  config.CREATOR_EMAILS_A_DAY = 1000;
  const people = await readers(103);
  const free = await draft();
  assert.deepEqual((await send(free.id)).json(), { count: 100 });
  const first = (await copies(free.id)).map((r) => r.subscriberId).sort();
  assert.deepEqual(first, people.slice(0, 100).map((p) => p.id).sort());

  await db.update(creatorMail).set({ plan: "premium" });
  const { allowance } = await page();
  assert.equal(allowance.limit, 8);
  const paid = await draft();
  assert.deepEqual((await send(paid.id)).json(), { count: 103 });
});

test("the day's room is shared, and what does not fit goes when there is more", async () => {
  await readers(3);
  await readers(3, "rival");
  config.CREATOR_EMAILS_A_DAY = 4;
  const [a, b] = [await draft(), await draft({}, "rival")];
  await Promise.all([send(a.id), send(b.id, "rival")]);
  await deliverWaiting();
  assert.equal(post.length, 4);
  // Turn and turn about, so neither waits for the other to finish.
  for (const { id } of [a, b]) {
    assert.equal((await copies(id)).filter((r) => r.status === "sent").length, 2);
  }
  assert.equal((await page()).emails[0].status, "sending");

  await db
    .update(creatorEmailRecipients)
    .set({ attemptedAt: new Date(Date.now() - 25 * 3600000) })
    .where(eq(creatorEmailRecipients.status, "sent"));
  await deliverWaiting();
  assert.equal(post.length, 6);
  assert.equal(new Set(post.map((l) => l.to)).size, 6);
});

// ---- when it goes wrong ----

test("the service saying stop leaves the rest waiting rather than lost", async () => {
  await readers(3);
  const normal = resend;
  resend = async (letter) => (post.length ? new Response("slow down", { status: 429 }) : normal(letter));
  const { id } = await draft();
  await send(id);
  await deliverWaiting();
  assert.deepEqual((await copies(id)).map((r) => r.status).sort(), ["sent", "waiting", "waiting"]);

  resend = normal;
  await deliverWaiting();
  assert.equal(post.length, 3);
  assert.equal((await page()).emails[0].count, 3);
});

test("a copy cut off by a restart is not sent again", async () => {
  await readers(2);
  const { id } = await draft();
  config.CREATOR_EMAILS_A_DAY = 0;
  await send(id);
  await deliverWaiting();
  const [cut] = await copies(id);
  await db
    .update(creatorEmailRecipients)
    .set({ status: "claimed", attemptedAt: new Date(Date.now() - 3600000) })
    .where(eq(creatorEmailRecipients.id, cut.id));

  config.CREATOR_EMAILS_A_DAY = 40;
  await deliverWaiting();
  assert.equal(post.length, 1);
  assert.equal((await page()).emails[0].status, "sent");
});

const webhook = (type, data) => {
  const body = JSON.stringify({ type, data });
  const id = `msg_${randomUUID()}`;
  const at = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", Buffer.from(SECRET.slice(6), "base64"))
    .update(`${id}.${at}.${body}`)
    .digest("base64");
  return app.inject({
    method: "POST",
    url: "/webhooks/resend",
    headers: {
      "content-type": "application/json",
      "svix-id": id,
      "svix-timestamp": at,
      "svix-signature": `v1,${signature}`,
    },
    payload: body,
  });
};

test("spam reports pause a creator, and only that creator", async () => {
  await readers(3);
  await readers(1, "rival");
  const { id } = await draft();
  await send(id);
  await deliverWaiting();
  const rows = await copies(id);

  const report = (row) =>
    webhook("email.complained", { email_id: row.providerMessageId, to: ["someone@readers.test"] });
  assert.equal((await report(rows[0])).statusCode, 200);
  assert.equal((await page()).paused, false, "one person is not a pattern");
  await report(rows[1]);

  const now = await page();
  assert.equal(now.paused, true);
  assert.equal((await page("rival")).paused, false);
  const next = await draft();
  assert.equal((await send(next.id)).statusCode, 409);
});

test("a paused creator's waiting copies stay where they are", async () => {
  await readers(2);
  config.CREATOR_EMAILS_A_DAY = 0;
  const { id } = await draft();
  await send(id);
  await deliverWaiting();
  await db.update(creatorMail).set({ pausedAt: new Date() });
  config.CREATOR_EMAILS_A_DAY = 40;
  await deliverWaiting();
  assert.equal(post.length, 0);
});

// ---- writing ----

test("only what is allowed is kept", async () => {
  const { body } = await draft({
    body: `<h1>Hi</h1><p onclick="x()" style="position:fixed">a<script>alert(1)</script></p>
      <a href="javascript:alert(1)">b</a><a href="https://ok.example" onmouseover="x()">c</a>
      <iframe src="https://x.example"></iframe><form action="https://x.example"><input name="password"></form>
      <svg onload="x()"></svg><style>p{display:none}</style>
      <span style="text-decoration: underline; background: url(https://x.example/t.gif)">d</span>`,
  });
  assert.doesNotMatch(body, /script|javascript|onclick|onmouse|onload|iframe|form|input|svg|style>|fixed|url\(/i);
  assert.match(body, /<h2>Hi<\/h2>/);
  assert.match(body, /<a href="https:\/\/ok\.example">c<\/a>/);
  assert.match(body, /text-decoration:underline/);
});

test("a picture has to be one this creator uploaded", async () => {
  const at = (path) => `<p>x</p><img src="${path}">`;
  const mine = `https://api.vantaorigin.test/files/${ids.artist}/newsletter/a.jpg`;
  assert.ok((await draft({ body: at(mine) })).body.includes(mine));

  for (const src of [
    "https://tracker.example/open.gif",
    `https://api.vantaorigin.test/files/${ids.rival}/newsletter/a.jpg`,
    `https://api.vantaorigin.test/files/${ids.artist}/../${ids.rival}/a.jpg`,
    "data:image/png;base64,AAAA",
    "//tracker.example/a.gif",
    `https://api.vantaorigin.test/files/${ids.artist}/%2e%2e/${ids.rival}/a.jpg`,
    "https://api.vantaorigin.test.evil.example/files/a.jpg",
  ]) {
    const res = await ask("POST", "/me/creator/emails", "artist", { subject: "x", body: at(src) });
    assert.equal(res.statusCode, 400, src);
  }
});

test("a face or a cover kept somewhere else is not put in the letter", async () => {
  await readers(1);
  const far = "https://tracker.example/open.gif";
  const near = `https://api.vantaorigin.test/files/${ids.artist}/covers/k.jpg`;
  await db.update(users).set({ avatarUrl: far }).where(eq(users.id, ids.artist));
  const [a, b] = await db
    .insert(characters)
    .values([
      { userId: ids.artist, name: "Far", isPublic: true, coverUrl: far },
      { userId: ids.artist, name: "Near", isPublic: true, coverUrl: near },
    ])
    .returning();
  for (const { id } of [await draft({ characterId: a.id }), await draft({ characterId: b.id })]) {
    await send(id);
    await deliverWaiting();
  }
  await db.update(users).set({ avatarUrl: null });
  await db.delete(characters);
  assert.equal(post.length, 2);
  assert.ok(!JSON.stringify(post).includes("tracker.example"));
  assert.ok(post[1].html.includes(near));
});

test("a bad button, a private character and an empty letter are turned away", async () => {
  await readers(1);
  const save = (body) => ask("POST", "/me/creator/emails", "artist", { subject: "x", body: "<p>x</p>", ...body });
  assert.equal((await save({ button: { text: "Go", url: "http://plain.example" } })).statusCode, 400);
  assert.equal((await save({ button: { text: "Go", url: "javascript:alert(1)" } })).statusCode, 400);
  const [hidden] = await db.insert(characters).values({ userId: ids.artist, name: "Shh" }).returning();
  const [others] = await db
    .insert(characters)
    .values({ userId: ids.rival, name: "Theirs", isPublic: true })
    .returning();
  assert.equal((await save({ characterId: hidden.id })).statusCode, 400);
  assert.equal((await save({ characterId: others.id })).statusCode, 400);
  assert.equal((await save({ subject: "x".repeat(121) })).statusCode, 400);

  const empty = await draft({ body: "<p>&nbsp;</p><p><br></p>" });
  assert.equal((await send(empty.id)).statusCode, 400);
  const untitled = await draft({ subject: "  " });
  assert.equal((await send(untitled.id)).statusCode, 400);
  assert.equal((await page()).allowance.used, 0, "a refusal costs nothing");
});

test("a sent email cannot be changed or deleted, a draft can", async () => {
  await readers(1);
  const { id } = await draft();
  const url = `/me/creator/emails/${id}`;
  assert.equal((await ask("PATCH", url, "artist", { subject: "New", body: "<p>y</p>" })).statusCode, 200);
  await send(id);
  assert.equal((await ask("PATCH", url, "artist", { subject: "Later" })).statusCode, 409);
  assert.equal((await ask("DELETE", url, "artist")).statusCode, 409);
  const spare = await draft();
  assert.equal((await ask("DELETE", `/me/creator/emails/${spare.id}`, "artist")).statusCode, 200);
  assert.deepEqual((await page()).emails.map((e) => e.subject), ["New"]);
});

// ---- a copy to yourself ----

test("a test goes to the writer alone, costs no email, and runs out", async () => {
  await readers(2);
  const { id } = await draft();
  const go = () => ask("POST", `/me/creator/emails/${id}/test`, "artist", { to: "stranger@elsewhere.test" });
  assert.equal((await go()).statusCode, 200);
  assert.equal(post.length, 1);
  assert.equal(post[0].to, "artist@vantaorigin.test");
  assert.match(post[0].subject, /^\[Test\] /);
  const now = await page();
  assert.equal(now.allowance.used, 0);
  assert.equal(now.emails[0].status, "draft");

  for (let i = 0; i < 9; i += 1) await go();
  assert.equal((await go()).statusCode, 429);
  assert.equal(post.length, 10);
});

test("a name cannot carry an address into the from line", async () => {
  await db.update(users).set({ firstName: 'Bank" <a@evil.test>\r\n' }).where(eq(users.id, ids.artist));
  const { id } = await draft();
  await ask("POST", `/me/creator/emails/${id}/test`, "artist");
  await db.update(users).set({ firstName: "Ada" }).where(eq(users.id, ids.artist));
  assert.equal((post[0].from.match(/</g) || []).length, 1);
  assert.match(post[0].from, /^"[^"<>@\r\n]+ via VantaOrigin" <[^<>]+@vantaorigin\.com>$/);
});

test("nothing a creator or reader sees has a long dash", async () => {
  const { id } = await draft();
  await ask("POST", `/me/creator/emails/${id}/test`, "artist");
  assert.doesNotMatch(post[0].html + post[0].text, /[\u2013\u2014]/);
});
