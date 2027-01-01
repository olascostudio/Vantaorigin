// The Monday report: who gets one, what it says, and that it leaves once.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { eq } from "drizzle-orm";

const dataDir = ".pglite-weekly-test";
Object.assign(process.env, {
  DATABASE_URL: `pglite://${dataDir}`,
  NODE_ENV: "test",
  EMAIL_DRIVER: "resend",
  RESEND_API_KEY: "test",
  API_PUBLIC_URL: "https://api.vantaorigin.test",
  CREATOR_EMAILS: "on",
  CREATOR_EMAILS_A_DAY: "500",
});

const { config } = await import("../src/config.js");
const { buildApp } = await import("../src/app.js");
const { migrate } = await import("../src/db/migrate.js");
const { db, endConnection } = await import("../src/db/client.js");
const s = await import("../src/db/schema.js");
const { lastSending, lastWeek, sendWeeklyReports } = await import("../src/weekly-reports.js");

let app;
let post = [];
let resend;
const realFetch = globalThis.fetch;

// The week of Monday 23 to Sunday 29 November 2026, sent on Monday the 30th.
const MONDAY = new Date("2026-11-30T07:00:00Z");
const NEXT = new Date("2026-12-07T07:00:00Z");
const midweek = new Date("2026-11-25T12:00:00Z");
const before_ = new Date("2026-11-10T12:00:00Z");

let n = 0;
const person = async (extra = {}) => {
  n += 1;
  const [row] = await db
    .insert(s.users)
    .values({ email: `p${n}@people.test`, username: `@p${n}`, passwordHash: "x".repeat(60), emailVerifiedAt: before_, ...extra })
    .returning();
  return row;
};
const follow = async (creator, consentAt, leftAt = null) => {
  const reader = await person();
  const [row] = await db
    .insert(s.creatorSubscriptions)
    .values({
      creatorId: creator.id,
      subscriberId: reader.id,
      token: randomUUID(),
      consentAt,
      status: leftAt ? "unsubscribed" : "subscribed",
      unsubscribedAt: leftAt,
    })
    .returning();
  return { ...row, reader };
};
const reports = () => db.select().from(s.weeklyReports);
const lettersTo = (who) => post.filter((letter) => letter.to === who.email);

before(async () => {
  await migrate();
  app = await buildApp();
  globalThis.fetch = async (url, options) => {
    if (!String(url).startsWith("https://api.resend.com")) return realFetch(url, options);
    return resend(JSON.parse(options.body));
  };
});
beforeEach(async () => {
  post = [];
  resend = (letter) => {
    post.push(letter);
    return Response.json({ id: randomUUID() });
  };
  config.WEEKLY_REPORTS = "on";
  config.CREATOR_EMAILS_A_DAY = 500;
  await db.delete(s.suppressionList);
  await db.delete(s.newsletterSubscribers);
  await db.delete(s.users);
});
after(async () => {
  globalThis.fetch = realFetch;
  await app?.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

test("a week is Monday to Sunday in Lagos, sent from eight on Monday", () => {
  const at = (when) => lastWeek(new Date(when));
  assert.deepEqual(at("2026-11-30T07:00:00Z"), {
    week: "2026-11-23",
    from: "2026-11-22T23:00:00.000Z",
    until: "2026-11-29T23:00:00.000Z",
    range: "23 Nov to 29 Nov 2026",
    sending: true,
  });
  assert.equal(at("2026-11-30T06:59:59Z").sending, false);
  assert.equal(at("2026-12-01T22:59:59Z").sending, true);
  assert.equal(at("2026-12-01T23:00:00Z").sending, false);
  assert.equal(at("2026-12-06T20:00:00Z").sending, false);
  // Sunday night in London is already Monday in Lagos.
  assert.equal(at("2026-11-29T23:30:00Z").week, "2026-11-23");
  assert.equal(at("2026-11-29T22:30:00Z").week, "2026-11-16");
  assert.equal(at("2027-01-04T08:00:00Z").range, "28 Dec 2026 to 3 Jan 2027");
});

test("the numbers are that week's, and nobody else's", async () => {
  const ada = await person({ username: "@ada", firstName: "Ada" });
  const other = await person();
  await follow(ada, before_);
  await follow(ada, midweek);
  await follow(ada, new Date("2026-11-22T23:00:00Z")); // the first moment
  await follow(ada, new Date("2026-11-22T22:59:59Z")); // just before it
  await follow(ada, new Date("2026-11-29T23:00:00Z")); // this week, not last
  await follow(ada, before_, midweek); // left in the week
  await follow(ada, before_, new Date("2026-11-30T02:00:00Z")); // left since
  await follow(other, midweek);

  const made = (extra) => db.insert(s.characters).values({ userId: ada.id, isPublic: true, ...extra }).returning();
  const [[old], [fresh], [hidden]] = [
    await made({ name: "Kemi & <Co>", createdAt: before_ }),
    // Drafted long before, published in the week.
    await made({ name: "Bola", createdAt: before_, publishedAt: midweek }),
    await made({ name: "Secret", createdAt: midweek, isPublic: false }),
  ];
  await made({ name: "Old, shown again", createdAt: midweek, publishedAt: before_ });
  const like = async (character, createdAt) =>
    db.insert(s.characterLikes).values({ characterId: character.id, userId: (await person()).id, createdAt });
  await like(old, midweek);
  await like(old, midweek);
  await like(old, before_);
  await like(fresh, midweek);
  await like(hidden, midweek);
  await db.insert(s.highlights).values([
    { userId: ada.id, title: "a", createdAt: midweek },
    { userId: ada.id, title: "b", createdAt: before_ },
  ]);

  await sendWeeklyReports(null, MONDAY);
  const [letter] = lettersTo(ada);
  const [row] = await db.select().from(s.weeklyReports).where(eq(s.weeklyReports.userId, ada.id));
  const { goal, ...figures } = row.figures;
  assert.deepEqual(figures, {
    weekNumber: 1, range: "23 Nov to 29 Nov 2026", name: "Ada", handle: "ada",
    gained: 2, lost: 1, total: 5, likes: 3, characters: 1, highlights: 1,
    topCharacter: "Kemi & <Co>", topLikes: 2, updatesLeft: 2,
  });
  assert.ok(goal.body);
  assert.equal(letter.subject, "Your week on VantaOrigin: 2 new subscribers");
  assert.match(letter.html, /5 in total\. 1 person left\./);
  assert.match(letter.html, /Kemi &amp; &lt;Co&gt;/);
  assert.match(letter.html, /first weekly report/);
  assert.match(letter.html, /vantaorigin\.com\/creator\/ada"/);
  assert.match(letter.text, /Kemi & <Co>, 2 likes/);
  assert.doesNotMatch(letter.html + letter.text, /[\u2013\u2014]|undefined|null|NaN/);
  assert.equal(letter.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  assert.equal(lettersTo(other).length, 1);
  assert.equal(post.length, 2);
});

test("silence for anybody with nothing to be told, or who should not be written to", async () => {
  await person(); // a reader, or a creator with an empty week
  const unverified = await person({ emailVerifiedAt: null });
  const off = await person();
  const paused = await person();
  const bounced = await person();
  for (const creator of [unverified, off, paused, bounced]) await follow(creator, midweek);
  await db.insert(s.emailPreferences).values([
    { userId: off.id, notifyWeeklyReport: false },
    { userId: paused.id, pausedUntil: new Date(Date.now() + 86400000) },
  ]);
  await db.insert(s.suppressionList).values({ email: bounced.email.toUpperCase(), reason: "hard_bounce" });
  await sendWeeklyReports(null, MONDAY);
  assert.equal(post.length, 0);
  assert.equal((await reports()).length, 0);
});

test("once each, and never outside the window", async () => {
  const ada = await person();
  await follow(ada, before_);
  await sendWeeklyReports(null, new Date("2026-12-03T09:00:00Z"));
  assert.equal(post.length, 0);
  config.WEEKLY_REPORTS = "off";
  await sendWeeklyReports(null, MONDAY);
  assert.equal(post.length, 0);
  config.WEEKLY_REPORTS = "on";

  await sendWeeklyReports(null, MONDAY);
  await sendWeeklyReports(null, MONDAY);
  await sendWeeklyReports(null, new Date("2026-12-01T09:00:00Z"));
  assert.equal(post.length, 1);
  assert.equal(post[0].subject, "Your week on VantaOrigin");

  await sendWeeklyReports(null, NEXT);
  assert.equal(post.length, 2);
  assert.doesNotMatch(post[1].html, /first weekly report/);
});

test("the day's limit holds, and the rest go when there is room", async () => {
  for (let i = 0; i < 3; i += 1) await follow(await person(), midweek);
  config.CREATOR_EMAILS_A_DAY = 2;
  await sendWeeklyReports(null, MONDAY);
  assert.equal(post.length, 2);
  config.CREATOR_EMAILS_A_DAY = 3;
  await sendWeeklyReports(null, MONDAY);
  assert.equal(post.length, 3);
  assert.equal(new Set(post.map((letter) => letter.to)).size, 3);
});

test("a refusal waits, a bad address does not hold up the next one", async () => {
  await follow(await person(), midweek);
  await follow(await person(), midweek);
  resend = () => new Response("slow down", { status: 429 });
  await sendWeeklyReports(null, MONDAY);
  assert.deepEqual((await reports()).map((row) => row.status), ["waiting", "waiting"]);

  let first = true;
  resend = (letter) => {
    if (first) {
      first = false;
      return new Response("no such thing", { status: 422 });
    }
    post.push(letter);
    return Response.json({ id: randomUUID() });
  };
  await sendWeeklyReports(null, MONDAY);
  assert.deepEqual((await reports()).map((row) => row.status).sort(), ["failed", "sent"]);
});

test("the admin page counts the latest week only", async () => {
  assert.deepEqual(await lastSending(), { on: true, last: null });
  await person();
  await person();
  for (const row of await db.select().from(s.users)) await follow(row, before_);
  await sendWeeklyReports(null, MONDAY);
  config.CREATOR_EMAILS_A_DAY = 3;
  await sendWeeklyReports(null, NEXT);
  await db.update(s.weeklyReports).set({ status: "failed" }).where(eq(s.weeklyReports.status, "sent"));
  config.WEEKLY_REPORTS = "off";
  const last = { range: "30 Nov to 6 Dec 2026", sent: 0, failed: 1, skipped: 0 };
  assert.deepEqual(await lastSending(NEXT), { on: false, last: { ...last, waiting: 1, missed: 0 } });
  const thursday = new Date("2026-12-10T09:00:00Z");
  assert.deepEqual(await lastSending(thursday), { on: false, last: { ...last, waiting: 0, missed: 1 } });
});

test("one cut off by a restart is not sent again", async () => {
  const ada = await person();
  await follow(ada, midweek);
  config.CREATOR_EMAILS_A_DAY = 0;
  await sendWeeklyReports(null, MONDAY);
  await db.update(s.weeklyReports).set({ status: "claimed", attemptedAt: new Date(Date.now() - 3600000) });
  config.CREATOR_EMAILS_A_DAY = 500;
  await sendWeeklyReports(null, MONDAY);
  assert.equal(post.length, 0);
  assert.equal((await reports())[0].reason, "interrupted");
});

test("the link in the letter turns them off, and leaves the newsletter alone", async () => {
  const ada = await person();
  await follow(ada, before_);
  await db.insert(s.newsletterSubscribers).values({ email: ada.email, status: "subscribed", token: randomUUID() });
  await sendWeeklyReports(null, MONDAY);
  const path = post[0].headers["List-Unsubscribe"].slice(1, -1).replace(config.API_PUBLIC_URL, "");

  const res = await app.inject({
    method: "POST",
    url: path,
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload: "List-Unsubscribe=One-Click",
  });
  assert.equal(res.statusCode, 204);
  const [prefs] = await db.select().from(s.emailPreferences).where(eq(s.emailPreferences.userId, ada.id));
  assert.equal(prefs.notifyWeeklyReport, false);
  assert.equal(prefs.marketingStatus, "subscribed");
  assert.equal(prefs.notifyComments, true);

  assert.match((await app.inject({ method: "GET", url: path })).body, /Weekly reports are off/);
  assert.match((await app.inject({ method: "GET", url: "/weekly-reports/off?token=nope" })).body, /didn’t work/);
  assert.equal((await app.inject({ method: "GET", url: "/weekly-reports/off?token=%00" })).statusCode, 200);
  await sendWeeklyReports(null, NEXT);
  assert.equal(post.length, 1);
});

test("nobody is set more updates than they can send", async () => {
  const ada = await person();
  for (let i = 0; i < 3; i += 1) await follow(ada, before_);
  config.CREATOR_EMAILS = "off";
  for (let week = 0; week < 40; week += 1) {
    await sendWeeklyReports(null, new Date(MONDAY.getTime() + week * 7 * 86400000));
  }
  config.CREATOR_EMAILS = "on";
  const goals = (await reports()).map((row) => row.figures.goal.id);
  assert.equal(goals.length, 40);
  assert.ok(!goals.includes("updates"));
});

test("a character is new the day it first goes public, and only then", async () => {
  const signedUp = await app.inject({
    method: "POST",
    url: "/auth/signup",
    payload: { email: "maker@people.test", username: "maker", password: "supersecret1" },
  });
  const cookie = [signedUp.headers["set-cookie"]].flat()[0].split(";")[0];
  await db.update(s.users).set({ emailVerifiedAt: new Date() });
  const ask = (method, url, payload) => app.inject({ method, url, headers: { cookie }, payload });
  const { id } = (await ask("POST", "/characters", { name: "Draft" })).json();
  const published = async () =>
    (await db.select().from(s.characters).where(eq(s.characters.id, id)))[0].publishedAt;
  assert.equal(await published(), null);
  await ask("PATCH", `/characters/${id}`, { isPublic: true });
  const first = await published();
  assert.ok(first);
  await ask("PATCH", `/characters/${id}`, { isPublic: false });
  await ask("PATCH", `/characters/${id}`, { isPublic: true });
  assert.deepEqual(await published(), first);
});
