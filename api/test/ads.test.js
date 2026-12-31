// Which ad brought whom, from the link to the admin's table.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { eq } from "drizzle-orm";

const dataDir = ".pglite-ads-test";
Object.assign(process.env, {
  DATABASE_URL: `pglite://${dataDir}`,
  NODE_ENV: "test",
  EMAIL_DRIVER: "console",
  ADMIN_EMAILS: "boss@vantaorigin.test",
  API_PUBLIC_URL: "https://api.vantaorigin.com",
  GOOGLE_CLIENT_ID: "123-abc.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "a-secret",
});

const { buildApp } = await import("../src/app.js");
const { migrate } = await import("../src/db/migrate.js");
const { db, endConnection } = await import("../src/db/client.js");
const { adVisits, signupSources, users } = await import("../src/db/schema.js");
const { label } = await import("../src/ad-source.js");

let app;
const realFetch = globalThis.fetch;
const ask = (method, url, { payload, cookie, agent = "Mozilla/5.0 (iPhone)" } = {}) =>
  app.inject({
    method,
    url,
    headers: { "x-forwarded-for": randomUUID(), "user-agent": agent, ...(cookie ? { cookie } : {}) },
    ...(payload === undefined ? {} : { payload }),
  });
const join = async (username, from) => {
  const res = await ask("POST", "/auth/signup", {
    payload: { email: `${username}@vantaorigin.test`, username, password: "supersecret1", ...(from === undefined ? {} : { from }) },
  });
  assert.equal(res.statusCode, 201, res.body);
  return [res.headers["set-cookie"]].flat()[0].split(";")[0];
};
const sourceOf = async (username) =>
  (
    await db
      .select({ source: signupSources.source, campaign: signupSources.campaign, ad: signupSources.ad })
      .from(signupSources)
      .innerJoin(users, eq(users.id, signupSources.userId))
      .where(eq(users.username, `@${username}`))
  )[0] ?? null;

before(async () => {
  await migrate();
  app = await buildApp();
});
beforeEach(async () => {
  await db.delete(adVisits);
  await db.delete(users);
});
after(async () => {
  globalThis.fetch = realFetch;
  await app?.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

test("a label is one short plain word", () => {
  assert.equal(label("  January Launch! "), "january-launch");
  assert.equal(label("Créateurs"), "créateurs");
  assert.equal(label("ada@demo.test"), "ada-demo.test");
  assert.equal(label("<script>"), "script");
  assert.equal([...label("é".repeat(200))].length, 60);
  for (const odd of [undefined, null, 5, {}, ["tiktok"]]) assert.equal(label(odd), "");
});

test("the table adds up, from the ad to the account", async () => {
  const boss = await join("boss");
  const ad = { source: "TikTok", campaign: "January launch", ad: "Video 1" };
  for (let i = 0; i < 3; i += 1) {
    assert.equal((await ask("POST", "/public/visits", { payload: ad })).statusCode, 204);
  }
  await ask("POST", "/public/visits", { payload: { source: "instagram" } });
  await join("ada", ad);
  await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.username, "@ada"));

  const res = await ask("GET", "/admin/ads?days=7", { cookie: boss });
  assert.equal(res.statusCode, 200, res.body);
  assert.deepEqual(res.json(), {
    days: 7,
    ads: [
      { source: "tiktok", campaign: "january-launch", ad: "video-1", visits: 3, joined: 1, verified: 1, made: 0, published: 0 },
      { source: "instagram", campaign: "", ad: "", visits: 1, joined: 0, verified: 0, made: 0, published: 0 },
    ],
    others: { visits: 0, joined: 1, verified: 0, made: 0, published: 0 },
  });
  const ada = await join("other");
  assert.equal((await ask("GET", "/admin/ads", { cookie: ada })).statusCode, 404);
  assert.equal((await ask("GET", "/admin/ads")).statusCode, 401);
});

test("a robot checking the ad is not a visit", async () => {
  for (const agent of ["facebookexternalhit/1.1", "AdsBot-Google (+http://www.google.com/adsbot.html)", "Bytespider"]) {
    await ask("POST", "/public/visits", { payload: { source: "facebook" }, agent });
  }
  assert.equal((await db.select().from(adVisits)).length, 0);
  await ask("POST", "/public/visits", { payload: { source: "facebook" }, agent: "Mozilla/5.0 (Linux; Android 11; CUBOT X30)" });
  assert.equal((await db.select().from(adVisits))[0].visits, 1);
});

test("nonsense labels never stop a sign-up or a visit", async () => {
  let n = 0;
  for (const from of [null, "tiktok", 5, [], { source: { a: 1 } }, { source: "!!!" }, { campaign: "x" }]) {
    n += 1;
    await join(`odd${n}`, from);
    assert.equal(await sourceOf(`odd${n}`), null);
    assert.ok((await ask("POST", "/public/visits", { payload: from ?? undefined })).statusCode < 500);
  }
  assert.equal((await db.select().from(adVisits)).length, 0);
});

test("made-up links cannot fill the table", async () => {
  const day = new Date().toISOString().slice(0, 10);
  await db.insert(adVisits).values(Array.from({ length: 300 }, (_, i) => ({ day, source: `s${i}`, visits: 1 })));
  await ask("POST", "/public/visits", { payload: { source: "one-more" } });
  await ask("POST", "/public/visits", { payload: { source: "s7" } });
  const rows = await db.select().from(adVisits);
  assert.equal(rows.length, 300);
  assert.equal(rows.find((row) => row.source === "s7").visits, 2);
});

test("the ad survives the trip to Google, for a new account only", async () => {
  const arrive = async (query, email) => {
    const start = await ask("GET", `/auth/google?${query}`);
    const cookie = [start.headers["set-cookie"]].flat()[0].split(";")[0];
    const state = new URL(start.headers.location).searchParams.get("state");
    globalThis.fetch = async (url) =>
      Response.json(String(url).includes("token") ? { access_token: "t" } : { email, email_verified: true, given_name: "Ada" });
    const back = await ask("GET", `/auth/google/callback?code=abc&state=${state}`, { cookie });
    globalThis.fetch = realFetch;
    return back.headers.location;
  };
  const next = "/creators-hub/character/new?name=Sub%3AXero";
  const query = new URLSearchParams({ next, source: "tiktok", campaign: "a:b.c", ad: "é" });
  assert.ok((await arrive(query, "gina@gmail.test")).endsWith(next));
  assert.deepEqual(await sourceOf("gina"), { source: "tiktok", campaign: "a-b.c", ad: "é" });

  await arrive("source=instagram", "gina@gmail.test");
  assert.equal((await sourceOf("gina")).source, "tiktok");
  assert.ok((await arrive("next=/discover", "plain@gmail.test")).endsWith("/discover"));
  assert.equal(await sourceOf("plain"), null);
});

test("the record goes when the account goes", async () => {
  await join("ada", { source: "tiktok" });
  await db.delete(users);
  assert.equal((await db.select().from(signupSources)).length, 0);
});
