// The link off a character to the rest of the story: what may be one, who may
// set it, and where it shows.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";

const dataDir = ".pglite-explore-link-test";
process.env.DATABASE_URL = `pglite://${dataDir}`;
process.env.NODE_ENV = "test";
process.env.EMAIL_DRIVER = "console";
process.env.SITE_URL = "https://www.vantaorigin.com";

const { buildApp } = await import("../src/app.js");
const { migrate } = await import("../src/db/migrate.js");
const { endConnection, db, schema } = await import("../src/db/client.js");
const { exploreLink } = await import("../src/explore-link.js");

const LINK = "https://heartline.example/products/hope-breaker?a=1&b=2";
let app;
let owner;
let stranger;
let id;

const cookieFrom = (res) => [res.headers["set-cookie"]].flat()[0].split(";")[0];
const signUp = async (username) =>
  cookieFrom(
    await app.inject({
      method: "POST",
      url: "/auth/signup",
      payload: { email: `${username}@vantaorigin.test`, username, password: "supersecret1" },
    })
  );
const patch = (payload, cookie = owner) =>
  app.inject({ method: "PATCH", url: `/characters/${id}`, headers: { cookie }, payload });
const seen = async () => (await app.inject({ url: `/public/characters/${id}` })).json();
const crawled = async () => (await app.inject({ url: `/preview/character/${id}` })).body;

before(async () => {
  await migrate();
  app = await buildApp();
  owner = await signUp("linkowner");
  stranger = await signUp("linkstranger");
  await db.update(schema.users).set({ emailVerifiedAt: new Date() });
  const made = await app.inject({
    method: "POST",
    url: "/characters",
    headers: { cookie: owner },
    payload: { name: "Hope Breaker", isPublic: true },
  });
  id = made.json().id;
});

after(async () => {
  await app?.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

test("a character starts with no link, and its page offers none", async () => {
  assert.equal((await seen()).linkUrl, null);
  assert.doesNotMatch(await crawled(), /Explore more/);
});

test("the owner sets one, and readers and crawlers both get it", async () => {
  assert.equal((await patch({ linkUrl: `  ${LINK} ` })).statusCode, 200);
  assert.equal((await seen()).linkUrl, LINK);
  const html = await crawled();
  assert.match(html, /Explore more on heartline\.example/);
  assert.ok(html.includes(`href="${LINK.replace("&", "&amp;")}" rel="nofollow ugc noopener"`));
});

test("saving something else leaves the link alone", async () => {
  assert.equal((await patch({ tagline: "I came to humble some false gods" })).statusCode, 200);
  assert.equal((await seen()).linkUrl, LINK);
});

test("nobody else can change it", async () => {
  assert.equal((await patch({ linkUrl: "https://elsewhere.example/" }, stranger)).statusCode, 404);
  assert.equal((await seen()).linkUrl, LINK);
});

test("an address that is not safe to publish is refused and nothing changes", async () => {
  for (const bad of [
    "javascript:alert(1)",
    "data:text/html,hello",
    "http://heartline.example/",
    "heartline.example",
    "https://vantaorigin.com@evil.example/",
    "https://localhost/",
    "https://127.0.0.1/",
    "https://[::1]/",
    "https://heart line.example/",
    `https://heartline.example/${"a".repeat(2048)}`,
  ]) {
    assert.equal((await patch({ linkUrl: bad })).statusCode, 400, bad);
  }
  assert.equal((await seen()).linkUrl, LINK);
});

test("a quote in an address cannot break out of the crawler's page", () => {
  assert.ok(!exploreLink('https://heartline.example/"onclick="x').includes('"'));
});

test("international domains and ports are fine", () => {
  assert.equal(exploreLink("https://例え.jp/"), "https://xn--r8jz45g.jp/");
  assert.equal(exploreLink("https://heartline.example:8443/a"), "https://heartline.example:8443/a");
});

test("null and an empty box both remove it", async () => {
  for (const nothing of [null, "", "  "]) {
    await patch({ linkUrl: LINK });
    assert.equal((await patch({ linkUrl: nothing })).statusCode, 200);
    assert.equal((await seen()).linkUrl, null);
  }
});
