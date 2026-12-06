// Where we send somebody's money, and the email that guards it.
//
// The first account a person sets takes effect at once: there is nothing
// to confirm it against. Every change after that is only a request until
// a link we email is opened, and the money keeps going to the old account
// until then. That is the whole point of this file. Somebody who gets
// into the login can see the account and can ask to change it, and still
// cannot move a single naira, because they would need the mailbox too.
//
// Which means there is deliberately no route here that lets a signed-in
// session confirm its own change. The button the prototype had for that
// was a stand-in for a link that did not exist yet; it exists now, and
// keeping the button would have given away the thing the email is for.
//
// A scope is "creator" or "printer". One person can be both and is not
// obliged to be paid into the same place for each: their comics may earn
// as themself while their print shop invoices as a company.
import { and, eq, isNull } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

import { db } from "../db/client.js";
import { payoutAccountChanges, payoutAccounts, printerUsers } from "../db/schema.js";
import { authenticate } from "../auth/auth.js";
import { inStudio } from "./studio.js";
import { mailer } from "../adapters/email.js";
import { payoutChangeEmail } from "../emails/templates.js";
import { TRANSACTIONAL } from "../email-classes.js";
import { config, devValuesAllowed } from "../config.js";

const SITE = (config.SITE_URL || "https://www.vantaorigin.com").replace(/\/$/, "");

// While emails only print to the terminal (local development), the link is
// also returned so the flow can be finished without an inbox. The same
// affordance auth already makes for a verification code.
//
// Gated on NODE_ENV as well as the driver, and the NODE_ENV half is the
// one that matters. EMAIL_DRIVER defaults to "console": a deployment that
// forgets to set it sends no mail at all and hands this link straight back
// to the session that asked, so a session alone could move where somebody's
// money goes and the mailbox the whole design rests on would never be
// opened. One missing environment variable should not be able to do that.
//
// So the rule is not "are we printing to a terminal" but "has somebody
// said, in the environment, that this is a development machine". The
// difference matters: the first version of this asked whether NODE_ENV was
// "not production", and an unset NODE_ENV answers yes to that, which left
// the hole open for exactly the deployment this was written to protect.
// devValuesAllowed carries the whole rule and the reasoning.
const devLink = (url) => (devValuesAllowed() ? { devConfirmUrl: url } : {});

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

// Long enough to survive a night's sleep and a spam folder, short enough
// that a forwarded mailbox is not a standing key to somebody's money.
const LINK_HOURS = 24;

const ACCOUNT_DIGITS = 10;
const NIN_DIGITS = 11;
const MOST = 140;

const digits = (value) => String(value ?? "").replace(/\D/g, "");

// The same rules the screen applies, applied again here. The screen's copy
// of them is a courtesy to whoever is typing; this one is the rule.
const body = z
  .object({
    scope: z.enum(["creator", "printer"]),
    countryCode: z.string().trim().length(2).toUpperCase().default("NG"),
    kind: z.enum(["person", "company"]),
    fullName: z.string().trim().max(MOST).optional().default(""),
    nin: z.string().trim().max(40).optional().default(""),
    companyName: z.string().trim().max(MOST).optional().default(""),
    rcNumber: z.string().trim().max(MOST).optional().default(""),
    tin: z.string().trim().max(MOST).optional().default(""),
    bankName: z.string().trim().min(1).max(MOST),
    accountNumber: z.string().trim().max(40),
    accountName: z.string().trim().min(1).max(MOST),
  })
  .superRefine((value, ctx) => {
    const say = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });

    if (value.kind === "person") {
      if (!value.fullName) say("fullName", "We need the name your bank has for you.");
      if (digits(value.nin).length !== NIN_DIGITS)
        say("nin", `A NIN is ${NIN_DIGITS} digits. Yours has ${digits(value.nin).length}.`);
    } else {
      if (!value.companyName) say("companyName", "The name exactly as the certificate reads.");
      if (!value.rcNumber) say("rcNumber", "The registration number on the certificate.");
    }

    // Not sliced to ten. Cutting whatever arrives down to its first ten
    // digits turns a pasted phone number into a different account that
    // passes every check, so the length is reported rather than fixed.
    if (digits(value.accountNumber).length !== ACCOUNT_DIGITS)
      say(
        "accountNumber",
        `A Nigerian account number is ${ACCOUNT_DIGITS} digits. This one has ${digits(value.accountNumber).length}.`
      );
  });

// Only what this screen is allowed to set. The bank code is ours to fill
// in from the payment provider, never the applicant's to send: a wrong
// code is a payment into somebody else's account.
const fields = (given) => ({
  countryCode: given.countryCode,
  kind: given.kind,
  fullName: given.kind === "person" ? given.fullName : "",
  nin: given.kind === "person" ? digits(given.nin) : "",
  companyName: given.kind === "company" ? given.companyName : "",
  rcNumber: given.kind === "company" ? given.rcNumber : "",
  tin: given.kind === "company" ? given.tin : "",
  bankName: given.bankName,
  accountNumber: digits(given.accountNumber),
  accountName: given.accountName,
});

// What the screen draws. Shaped exactly like the form's own object so the
// page needs no translation layer.
const asAccount = (row) =>
  row && {
    kind: row.kind,
    fullName: row.fullName ?? "",
    nin: row.nin ?? "",
    companyName: row.companyName ?? "",
    rcNumber: row.rcNumber ?? "",
    tin: row.tin ?? "",
    bankName: row.bankName,
    accountNumber: row.accountNumber,
    accountName: row.accountName,
    countryCode: row.countryCode,
    since: row.updatedAt ?? row.createdAt,
  };

const asPending = (row) =>
  row && {
    ...asAccount(row),
    // The id names which change, so the screen can say which one it is
    // asking about and a stale tab cannot confirm a newer one.
    id: row.id,
    asked: row.createdAt,
    since: undefined,
  };

const last4 = (number) => String(number ?? "").slice(-4);

// Whether this person may be paid under this scope at all. A creator's
// payout account belongs behind the same door as the studio; a printer's
// belongs behind the shop they work for.
async function mayBePaid(user, scope) {
  if (!user) return false;
  if (scope === "creator") return inStudio(user);
  const [row] = await db
    .select({ id: printerUsers.id })
    .from(printerUsers)
    .where(eq(printerUsers.userId, user.id))
    .limit(1);
  return Boolean(row);
}

const waiting = (userId, scope) =>
  and(
    eq(payoutAccountChanges.userId, userId),
    eq(payoutAccountChanges.scope, scope),
    isNull(payoutAccountChanges.confirmedAt),
    isNull(payoutAccountChanges.cancelledAt)
  );

async function held(userId, scope) {
  const [[account], [pending]] = await Promise.all([
    db
      .select()
      .from(payoutAccounts)
      .where(and(eq(payoutAccounts.userId, userId), eq(payoutAccounts.scope, scope)))
      .limit(1),
    db.select().from(payoutAccountChanges).where(waiting(userId, scope)).limit(1),
  ]);
  return { account: asAccount(account) ?? null, pending: asPending(pending) ?? null };
}

// Send the letter for a change that is already recorded. Returns the token
// it was sent with, because the caller made it and we never store it.
async function tellThem({ user, change, token }) {
  const confirmUrl = `${SITE}/payouts/confirm?t=${encodeURIComponent(token)}`;
  await mailer.send({
    to: user.email,
    ...payoutChangeEmail({
      user,
      confirmUrl,
      bankName: change.bankName,
      last4: last4(change.accountNumber),
      hours: LINK_HOURS,
    }),
    kind: TRANSACTIONAL,
    template: "payout_change",
    userId: user.id,
  });
  return confirmUrl;
}

export default async function payoutRoutes(app) {
  const signedIn = { preHandler: authenticate() };

  const scopeOf = (request) => {
    const asked = z.enum(["creator", "printer"]).safeParse(request.query?.scope);
    return asked.success ? asked.data : null;
  };

  // 404 rather than 403 throughout, like the studio and the admin: a
  // refusal tells somebody the thing exists and is worth another try.
  const gone = (reply) => reply.code(404).send({ error: "Not found" });

  app.get("/me/payout-account", signedIn, async (request, reply) => {
    const scope = scopeOf(request);
    if (!scope) return reply.code(400).send({ error: "Which account: creator or printer?" });
    if (!(await mayBePaid(request.user, scope))) return gone(reply);
    return held(request.user.id, scope);
  });

  // The first one. Nothing to confirm it against, so it takes effect now.
  // If an account already exists this is the wrong door, and says so
  // rather than quietly overwriting where the money goes.
  app.post("/me/payout-account", signedIn, async (request, reply) => {
    const parsed = body.safeParse(request.body ?? {});
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return reply.code(400).send({ error: first.message, field: first.path[0] });
    }
    const { scope } = parsed.data;
    if (!(await mayBePaid(request.user, scope))) return gone(reply);

    const current = await held(request.user.id, scope);
    if (current.account) {
      return reply
        .code(409)
        .send({ error: "You already have an account. Ask to change it instead." });
    }

    await db
      .insert(payoutAccounts)
      .values({ userId: request.user.id, scope, ...fields(parsed.data) });

    return held(request.user.id, scope);
  });

  // Changing one that exists. This only asks. Nothing moves until the
  // link in the email is opened.
  app.put("/me/payout-account", signedIn, async (request, reply) => {
    const parsed = body.safeParse(request.body ?? {});
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return reply.code(400).send({ error: first.message, field: first.path[0] });
    }
    const { scope } = parsed.data;
    if (!(await mayBePaid(request.user, scope))) return gone(reply);

    const current = await held(request.user.id, scope);
    if (!current.account) {
      return reply.code(409).send({ error: "There is no account to change yet." });
    }

    const token = newToken();
    // A second request replaces the first rather than queueing behind it,
    // so the person is never asked to reason about two pending changes.
    await db
      .update(payoutAccountChanges)
      .set({ cancelledAt: new Date() })
      .where(waiting(request.user.id, scope));

    const [change] = await db
      .insert(payoutAccountChanges)
      .values({
        userId: request.user.id,
        scope,
        ...fields(parsed.data),
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + LINK_HOURS * 3_600_000),
      })
      .returning();

    const url = await tellThem({ user: request.user, change, token });
    return { ...(await held(request.user.id, scope)), ...devLink(url) };
  });

  // Send the letter again. Rate limited, because this one puts a message
  // in somebody's inbox.
  app.post(
    "/me/payout-account/resend",
    config.NODE_ENV === "test"
      ? signedIn
      : { ...signedIn, config: { rateLimit: { max: 3, timeWindow: "10 minutes" } } },
    async (request, reply) => {
      const scope = scopeOf(request);
      if (!scope) return reply.code(400).send({ error: "Which account: creator or printer?" });
      if (!(await mayBePaid(request.user, scope))) return gone(reply);

      const [change] = await db
        .select()
        .from(payoutAccountChanges)
        .where(waiting(request.user.id, scope))
        .limit(1);
      if (!change) return reply.code(409).send({ error: "There is no change waiting." });

      // We cannot read the old token back, so sending again means issuing
      // a new one. The old link stops working, which is the right way
      // round: the most recent letter is the live one.
      const token = newToken();
      await db
        .update(payoutAccountChanges)
        .set({
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + LINK_HOURS * 3_600_000),
        })
        .where(eq(payoutAccountChanges.id, change.id));

      const url = await tellThem({ user: request.user, change, token });
      return { ...(await held(request.user.id, scope)), ...devLink(url) };
    }
  );

  app.delete("/me/payout-account/change", signedIn, async (request, reply) => {
    const scope = scopeOf(request);
    if (!scope) return reply.code(400).send({ error: "Which account: creator or printer?" });
    if (!(await mayBePaid(request.user, scope))) return gone(reply);

    await db
      .update(payoutAccountChanges)
      .set({ cancelledAt: new Date() })
      .where(waiting(request.user.id, scope));

    return held(request.user.id, scope);
  });

  // What the link in the email does.
  //
  // Public on purpose: the person opening it is in their mailbox, which is
  // the thing being proved, and requiring a session as well would mean a
  // link that fails on the phone they read mail on.
  app.post(
    "/payouts/confirm",
    config.NODE_ENV === "test"
      ? {}
      : { config: { rateLimit: { max: 10, timeWindow: "10 minutes" } } },
    async (request, reply) => {
      const parsed = z
        .object({ token: z.string().min(10).max(200) })
        .safeParse(request.body ?? {});
      if (!parsed.success) return reply.code(400).send({ error: "That link is not complete." });

      const [change] = await db
        .select()
        .from(payoutAccountChanges)
        .where(eq(payoutAccountChanges.tokenHash, sha256(parsed.data.token)))
        .limit(1);

      // One message for every way of failing. Saying "already used" rather
      // than "no such link" tells somebody holding a stolen link which
      // guess was close.
      const no = () =>
        reply.code(400).send({
          error: "That link has expired or has already been used. Ask for the change again.",
        });

      if (!change) return no();
      if (change.confirmedAt || change.cancelledAt) return no();
      if (new Date(change.expiresAt) <= new Date()) return no();

      const now = new Date();

      // Claim it before applying it, not after.
      //
      // The three checks above read a row; the write below changes where
      // money goes. Between those two, a cancel, a resend or a second
      // confirm can land, and the version that marked the row confirmed
      // afterwards would apply a change that had been called off. A resend
      // rotates the token, so the link in the older email was in that gap
      // too.
      //
      // One conditional update decides it: whoever flips confirmedAt from
      // null is the one that proceeds, and everybody else is told the same
      // "expired or already used" as any other failure. This way round on
      // purpose. If the account write below then fails, the change is
      // marked used and not applied, so the money stays where it was and
      // they ask again. The other order would leave a usable token behind
      // a change that had already moved it.
      const claimed = await db
        .update(payoutAccountChanges)
        .set({ confirmedAt: now })
        .where(
          and(
            eq(payoutAccountChanges.id, change.id),
            isNull(payoutAccountChanges.confirmedAt),
            isNull(payoutAccountChanges.cancelledAt)
          )
        )
        .returning({ id: payoutAccountChanges.id });

      if (!claimed.length) return no();

      await db
        .insert(payoutAccounts)
        .values({
          userId: change.userId,
          scope: change.scope,
          countryCode: change.countryCode,
          kind: change.kind,
          fullName: change.fullName,
          nin: change.nin,
          companyName: change.companyName,
          rcNumber: change.rcNumber,
          tin: change.tin,
          bankName: change.bankName,
          bankCode: change.bankCode,
          accountNumber: change.accountNumber,
          accountName: change.accountName,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [payoutAccounts.userId, payoutAccounts.scope],
          set: {
            countryCode: change.countryCode,
            kind: change.kind,
            fullName: change.fullName,
            nin: change.nin,
            companyName: change.companyName,
            rcNumber: change.rcNumber,
            tin: change.tin,
            bankName: change.bankName,
            bankCode: change.bankCode,
            accountNumber: change.accountNumber,
            accountName: change.accountName,
            updatedAt: now,
          },
        });

      // confirmedAt was set by the claim above, before any of this ran.

      return {
        confirmed: true,
        scope: change.scope,
        bankName: change.bankName,
        last4: last4(change.accountNumber),
      };
    }
  );
}
