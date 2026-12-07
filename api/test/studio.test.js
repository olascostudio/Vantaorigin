// Creator Studio, and who is in it.
//
// It was invitation only while it was half built. It works end to end
// now, so every account has it and the invitation is no longer a door
// but a way of naming somebody before they arrive. The invite tests
// below still earn their place: a link that works twice, or after it is
// withdrawn, is a bug whether or not it is the only way in.
//
// What matters more now is that the gate is still a gate. Everybody is
// let through by default, and the tests hold that taking one person's
// row away still shuts the door on them: open by default is a decision,
// not the absence of one.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";

const dataDir = ".pglite-studio-test";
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
let outsider;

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

const inviteTo = async (email) =>
  post("/admin/studio-invites", admin, { email }).then((r) => r.json());

before(async () => {
  await migrate();
  app = await buildApp();
  admin = await signUp("boss@vantaorigin.test", "boss");
  outsider = await signUp("nobody@vantaorigin.test", "nobody");
  await db.update(schema.users).set({ emailVerifiedAt: new Date() });
});

after(async () => {
  await app.close();
  await endConnection();
  await rm(dataDir, { recursive: true, force: true });
});

// ---- who is in ----

test("an admin has the studio without being invited", async () => {
  const res = await app.inject({ method: "GET", url: "/me/studio", headers: { cookie: admin } });
  assert.equal(res.json().studio, true);
  assert.equal(res.json().admin, true);
});

test("an ordinary account has it too, without being invited", async () => {
  const res = await app.inject({ method: "GET", url: "/me/studio", headers: { cookie: outsider } });
  assert.equal(res.json().studio, true);
  assert.equal(res.json().admin, false);

  // Not just the flag: the thing the flag guards.
  const books = await app.inject({ method: "GET", url: "/me/books", headers: { cookie: outsider } });
  assert.equal(books.statusCode, 200);
});

test("signing up is what puts them in, not a later visit", async () => {
  const fresh = await signUp("fresh@vantaorigin.test", "fresh");
  const res = await app.inject({ method: "GET", url: "/me/studio", headers: { cookie: fresh } });
  assert.equal(res.json().studio, true);

  // A row, not a special case inside inStudio(), so there is something
  // to delete when somebody has to be kept out.
  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, "fresh@vantaorigin.test"))
    .limit(1);
  const [row] = await db
    .select()
    .from(schema.studioMembers)
    .where(eq(schema.studioMembers.userId, user.id))
    .limit(1);
  assert.ok(row, "signing up should have made a studio_members row");
  // Nobody invited them, so there is no address to record.
  assert.equal(row.invitedEmail, null);
});

test("the gate still shuts: take the row away and the studio goes", async () => {
  const kept = await signUp("kept-out@vantaorigin.test", "keptout");
  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, "kept-out@vantaorigin.test"))
    .limit(1);

  assert.equal(
    (await app.inject({ method: "GET", url: "/me/studio", headers: { cookie: kept } })).json().studio,
    true
  );

  await db.delete(schema.studioMembers).where(eq(schema.studioMembers.userId, user.id));

  const after = await app.inject({ method: "GET", url: "/me/studio", headers: { cookie: kept } });
  assert.equal(after.json().studio, false);

  // Still not found rather than refused, so the answer says nothing
  // about whether the thing exists.
  const books = await app.inject({ method: "GET", url: "/me/books", headers: { cookie: kept } });
  assert.equal(books.statusCode, 404);

  // And nothing puts it back on its own.
  const again = await app.inject({ method: "GET", url: "/me/studio", headers: { cookie: kept } });
  assert.equal(again.json().studio, false);
});

test("signed out, there is no studio at all", async () => {
  const res = await app.inject({ method: "GET", url: "/me/studio" });
  assert.equal(res.json().studio, false);
});

// ---- inviting ----

test("only an admin can invite a creator", async () => {
  const res = await post("/admin/studio-invites", outsider, { email: "x@example.test" });
  assert.notEqual(res.statusCode, 201);

  const none = await post("/admin/studio-invites", "", { email: "x@example.test" });
  assert.notEqual(none.statusCode, 201);
});

test("the link comes back once and is never stored in the clear", async () => {
  const invite = await inviteTo("comics@example.test");
  assert.ok(invite.token.length >= 40);

  const listed = await app
    .inject({ method: "GET", url: "/admin/studio-invites", headers: { cookie: admin } })
    .then((r) => r.json());
  assert.equal(listed.invites[0].tokenHash, undefined, "a list of working invitations is not a list");

  const [row] = await db
    .select()
    .from(schema.studioInvites)
    .where(eq(schema.studioInvites.email, "comics@example.test"));
  assert.notEqual(row.tokenHash, invite.token);
  assert.equal(row.tokenHash.length, 64);
});

test("a token nobody was sent opens nothing", async () => {
  const res = await app.inject({ method: "GET", url: "/studio/invite/not-a-real-token" });
  assert.equal(res.statusCode, 404);
});

// ---- accepting ----

test("accepting makes an account that has the studio, and burns the link", async () => {
  const invite = await inviteTo("newcreator@example.test");

  const res = await post(`/studio/invite/${invite.token}/accept`, "", {
    username: "newcreator",
    password: "supersecret1",
  });
  assert.equal(res.statusCode, 201);

  const them = cookieFrom(
    await app.inject({
      method: "POST",
      url: "/auth/signin",
      payload: { email: "newcreator@example.test", password: "supersecret1" },
    })
  );

  const mine = await app.inject({ method: "GET", url: "/me/studio", headers: { cookie: them } });
  assert.equal(mine.json().studio, true);
  assert.equal(mine.json().admin, false, "an invited creator is not an admin");

  // And they can now actually do the thing they were invited for.
  const made = await post("/me/books", them, {
    title: "Their comic",
    formatSlug: "comic-6625x1025",
    pageCount: 32,
  });
  assert.equal(made.statusCode, 201);

  // The same link a second time does nothing.
  assert.equal(
    (await app.inject({ method: "GET", url: `/studio/invite/${invite.token}` })).statusCode,
    404
  );
  assert.equal(
    (await post(`/studio/invite/${invite.token}/accept`, "", {
      username: "again",
      password: "supersecret1",
    })).statusCode,
    404
  );
});

// A username has to be one a page address can hold, and one no other
// account holds, or the handle it becomes means two people and the person
// who chose it can never sign in by name.
test("an invited creator cannot take a username that is already spoken for", async () => {
  const invite = await inviteTo("clash@example.test");

  // @newcreator was taken further up. Only the capitals differ, which is
  // the collision signup has always refused.
  const clash = await post(`/studio/invite/${invite.token}/accept`, "", {
    username: "NewCreator",
    password: "supersecret1",
  });
  assert.equal(clash.statusCode, 409);
  assert.match(clash.json().error, /taken/);

  const spaced = await post(`/studio/invite/${invite.token}/accept`, "", {
    username: "new creator",
    password: "supersecret1",
  });
  assert.equal(spaced.statusCode, 400);
  assert.match(spaced.json().error, /letters, numbers/);

  // Neither refusal spent the link.
  const ok = await post(`/studio/invite/${invite.token}/accept`, "", {
    username: "clashfree",
    password: "supersecret1",
  });
  assert.equal(ok.statusCode, 201);
});
test("an invited creator sees only their own books", async () => {
  const first = await inviteTo("one@example.test");
  await post(`/studio/invite/${first.token}/accept`, "", {
    username: "creatorone",
    password: "supersecret1",
  });
  const second = await inviteTo("two@example.test");
  await post(`/studio/invite/${second.token}/accept`, "", {
    username: "creatortwo",
    password: "supersecret1",
  });

  const signIn = async (email) =>
    cookieFrom(
      await app.inject({
        method: "POST",
        url: "/auth/signin",
        payload: { email, password: "supersecret1" },
      })
    );

  const one = await signIn("one@example.test");
  const two = await signIn("two@example.test");

  await post("/me/books", one, { title: "Mine", formatSlug: "pb-6x9-bw", pageCount: 60 });

  const theirs = await app
    .inject({ method: "GET", url: "/me/books", headers: { cookie: two } })
    .then((r) => r.json());

  // Being let into the studio is not being let into everybody else's work.
  assert.deepEqual(theirs.books, []);
});

test("a withdrawn invite stops working", async () => {
  const invite = await inviteTo("pulled@example.test");
  const [row] = await db
    .select()
    .from(schema.studioInvites)
    .where(eq(schema.studioInvites.email, "pulled@example.test"));

  assert.equal((await post(`/admin/studio-invites/${row.id}/revoke`, admin, {})).statusCode, 200);
  assert.equal(
    (await app.inject({ method: "GET", url: `/studio/invite/${invite.token}` })).statusCode,
    404
  );
});

test("an expired invite says so rather than pretending it never existed", async () => {
  const invite = await inviteTo("late@example.test");
  await db
    .update(schema.studioInvites)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where(eq(schema.studioInvites.email, "late@example.test"));

  const res = await app.inject({ method: "GET", url: `/studio/invite/${invite.token}` });
  assert.equal(res.statusCode, 410);
});

test("a link will not take over an account that already exists", async () => {
  const invite = await inviteTo("nobody@vantaorigin.test");
  const res = await post(`/studio/invite/${invite.token}/accept`, "", {
    username: "takeover",
    password: "supersecret1",
  });
  assert.equal(res.statusCode, 409);
  assert.equal(res.json().needsSignIn, true);
});
// The migration runs against an empty users table here, so on its own it
// proves nothing: the accounts it exists for are the ones that were made
// before it. This runs the file's own SQL against accounts that have no
// row, which is the state every real account was in the moment before
// the deploy.
test("the backfill gives the studio to accounts that predate it", async () => {
  const { readFile } = await import("node:fs/promises");
  const { fileURLToPath } = await import("node:url");
  const { dirname, join } = await import("node:path");
  const { sql } = await import("drizzle-orm");

  const here = dirname(fileURLToPath(import.meta.url));
  const file = join(here, "..", "migrations", "0037_studio_for_everybody.sql");
  const backfill = await readFile(file, "utf8");

  // Put two accounts back into the state they were in before it ran.
  const before = await signUp("old-one@vantaorigin.test", "oldone");
  await signUp("old-two@vantaorigin.test", "oldtwo");
  const olds = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, "old-one@vantaorigin.test"));
  await db.delete(schema.studioMembers).where(eq(schema.studioMembers.userId, olds[0].id));

  assert.equal(
    (await app.inject({ method: "GET", url: "/me/studio", headers: { cookie: before } })).json()
      .studio,
    false,
    "the account should start without the studio, or this proves nothing"
  );

  await db.execute(sql.raw(backfill));

  const after = await app.inject({ method: "GET", url: "/me/studio", headers: { cookie: before } });
  assert.equal(after.json().studio, true);

  // And running it twice does not fall over on the rows already there,
  // which is what a redeploy does.
  await db.execute(sql.raw(backfill));
  const rows = await db
    .select()
    .from(schema.studioMembers)
    .where(eq(schema.studioMembers.userId, olds[0].id));
  assert.equal(rows.length, 1);
});
