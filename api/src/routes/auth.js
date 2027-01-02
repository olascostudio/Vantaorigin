import { z } from "zod";
import { stopPaying } from "../premium.js";
import { config, devValuesAllowed } from "../config.js";
import { eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { emailPreferences, sessions, users } from "../db/schema.js";
import { mailer } from "../adapters/email.js";
import { userByHandle } from "../db/handles.js";
import { resetEmail, verificationEmail, welcomeEmail } from "../emails/templates.js";
import { MARKETING, TRANSACTIONAL } from "../email-classes.js";
import { confirmLink, subscribeQuietly, unsubscribeLink } from "../newsletter.js";
import { joinStudio } from "./studio.js";
// While emails only print to the terminal (local development), the code is
// also returned so you can finish the flow without an inbox.
//
// Handed back only where somebody has said in the environment that this
// is a development machine. EMAIL_DRIVER defaults to "console", so a
// deployment that forgets to set it would otherwise hand every
// verification code back to whoever asked for it, which is the same as
// having no verification at all. An unset NODE_ENV used to be enough to
// open this, which is the hole devValuesAllowed closes; the reasoning is
// written out there and in routes/payouts.js.
const devCode = (code) => (devValuesAllowed() ? { devCode: code } : {});

// Guessing a password should be slow.
//
// These routes had only the app-wide limit, 120 requests a minute, which is
// 120 guesses a minute and about 172,000 a day from one address. Argon2id
// makes each guess expensive for us and no cheaper for somebody working
// through a list of passwords leaked from somewhere else, which is how
// accounts are actually taken: the hashing protects the stored password, not
// the login form.
//
// Ten a minute is far more than a person who has forgotten which password
// they used, and far less than a list is worth working through. Signing up
// and asking for a reset are limited too: both send mail to an address the
// sender chooses, so an open one is a way to post mail in our name.
//
// Lifted in tests, which sign in repeatedly on purpose.
const SLOW = (max, timeWindow) =>
  config.NODE_ENV === "test" ? {} : { config: { rateLimit: { max, timeWindow } } };

const GUESSING = SLOW(10, "1 minute");
const SENDING_MAIL = SLOW(5, "10 minutes");

// A rejected email must never take down the request that triggered it: the
// account still exists, and the code can be asked for again.
async function trySend(app, message) {
  try {
    await mailer.send(message);
    return true;
  } catch (error) {
    app.log.error({ err: error, to: message.to }, "email failed");
    return false;
  }
}

import {
  SESSION_COOKIE,
  CODE_TTL_MINUTES,
  authenticate,
  checkCode,
  codeCooldown,
  clearSessionCookie,
  createSession,
  destroySession,
  hashPassword,
  issueCode,
  publicUser,
  setSessionCookie,
  verifyPassword,
} from "../auth/auth.js";
import { rememberAd } from "../ad-source.js";

const credentials = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Use at least 8 characters"),
});

// Signing in takes an email address or a username, so it cannot reuse
// `credentials`: that one means a real address, which is right for signing
// up and wrong here. The field is still called `email` because that is what
// it is called on the wire, and the two halves of the deploy do not land at
// the same moment.
const signInBody = z.object({
  email: z.string().trim().min(1, "Enter your email address or username"),
  password: z.string().min(8, "Use at least 8 characters"),
});

const signUpBody = credentials.extend({
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^@?[a-z0-9_.]+$/i, "Letters, numbers, dots and underscores only"),
  // The ad they came from, if any. Whatever is in it, it never stops a
  // sign-up: see ad-source.js.
  from: z.any(),
});

export default async function authRoutes(app) {
  app.post("/auth/signup", SENDING_MAIL, async (request, reply) => {
    const body = signUpBody.parse(request.body);
    const email = body.email.toLowerCase();
    const username = body.username.startsWith("@") ? body.username : `@${body.username}`;

    // Check both unique columns up front, so the answer names the problem
    // instead of arriving as a database error.
    const [byEmail] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
    if (byEmail) {
      return reply.code(409).send({
        error: "That email is already registered. Try signing in, or reset your password.",
        field: "email",
      });
    }

    // @Obaalu and @obaalu would share a page address, so one of them has
    // to pick again.
    const byUsername = await userByHandle(username, { id: users.id });
    if (byUsername) {
      return reply.code(409).send({ error: "That username is taken. Try another.", field: "username" });
    }

    let user;
    try {
      [user] = await db
        .insert(users)
        .values({ email, username, passwordHash: await hashPassword(body.password) })
        .returning();
    } catch (error) {
      // Two people registering the same name at the same moment land here.
      if (error?.cause?.code === "23505" || error?.code === "23505") {
        return reply.code(409).send({ error: "That email or username was just taken. Try again." });
      }
      throw error;
    }

    await joinStudio(user.id);
    await rememberAd(user.id, body.from, request.log);

    const code = await issueCode(user.id, "verify_email");
    const sent = await trySend(app, {
      to: email,
      // Their own sign-up asked for it, and somebody locked out of their
      // account cannot be made to want it less.
      kind: TRANSACTIONAL,
      template: "verification",
      userId: user.id,
      ...verificationEmail({ user, code, minutes: CODE_TTL_MINUTES }),
    });

    // Making an account is not asking for the newsletter. They start
    // pending, and the welcome letter asks; nothing marketing reaches them
    // until they answer. The address still goes on the list so there is a
    // token to put in that link, and the list is not what decides anything
    // for somebody with an account.
    const listed = await subscribeQuietly(app, email, "signup");
    await db
      .insert(emailPreferences)
      .values({
        userId: user.id,
        marketingStatus: "pending",
        consentSource: "signup",
        consentIp: request.ip ?? null,
      })
      .onConflictDoNothing();
    const leaveLink = listed?.subscriber?.token
      ? unsubscribeLink(config.API_PUBLIC_URL, listed.subscriber.token)
      : "";

    // The welcome letter is its own message: it is not urgent, and it must
    // not hold up the answer to a sign-up, so it goes without being waited on.
    trySend(app, {
      to: email,
      // Transactional. The primary purpose is onboarding the account they
      // just made: what it is, and the three things to do first. It was
      // marketing until double opt-in arrived, and then it could not be:
      // a new account is pending until they say yes to the newsletter, so
      // sending the welcome as marketing meant never sending it at all.
      // The ask itself rides along inside it rather than as a second email.
      kind: TRANSACTIONAL,
      template: "welcome",
      userId: user.id,
      replyTo: config.EMAIL_REPLY_TO,
      unsubscribeUrl: leaveLink,
      ...welcomeEmail({
        user,
        unsubscribeUrl: leaveLink,
        confirmUrl: listed?.subscriber?.token
          ? confirmLink(config.API_PUBLIC_URL, listed.subscriber.token)
          : "",
      }),
    });

    const session = await createSession(user.id);
    setSessionCookie(reply, session.token, session.expiresAt);
    return reply.code(201).send({ user: publicUser(user), emailSent: sent, ...devCode(code) });
  });

  app.post("/auth/signin", GUESSING, async (request, reply) => {
    const body = signInBody.parse(request.body);
    const typed = body.email.trim();

    // The address first, then the handle. userByHandle compares in lower
    // case and signup refuses two names that differ only by their capitals,
    // so there is exactly one account a handle can mean. An address sent
    // through it normalises to "@me@example.com", which no username can be,
    // so there is no crossing over between the two.
    const [byEmail] = await db
      .select()
      .from(users)
      .where(eq(users.email, typed.toLowerCase()))
      .limit(1);
    const user = byEmail ?? (await userByHandle(typed));

    // Same answer whichever half is wrong, so neither an address nor a
    // username can be discovered from this form.
    if (!user || !(await verifyPassword(user.passwordHash, body.password))) {
      return reply.code(401).send({ error: "Email, username or password is incorrect" });
    }

    const session = await createSession(user.id);
    setSessionCookie(reply, session.token, session.expiresAt);
    return { user: publicUser(user) };
  });

  app.post("/auth/signout", async (request, reply) => {
    await destroySession(request.cookies?.[SESSION_COOKIE]);
    clearSessionCookie(reply);
    return { ok: true };
  });

  app.get("/auth/me", { preHandler: authenticate({ required: false }) }, async (request) => ({
    user: request.user ? publicUser(request.user) : null,
  }));

  // The person is signed in straight after signing up, so the code is checked
  // against their session rather than an email typed in again.
  app.post("/auth/verify-email", { preHandler: authenticate() }, async (request, reply) => {
    const { code } = z.object({ code: z.string().length(4) }).parse(request.body);
    const result = await checkCode(request.user.id, "verify_email", code, { consume: true });

    if (result === "too_many") {
      return reply.code(429).send({ error: "Too many attempts. Ask for a new code." });
    }
    if (result !== "ok") return reply.code(400).send({ error: "That code is wrong or expired" });

    await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, request.user.id));
    return { ok: true };
  });

  app.post("/auth/resend-code", { preHandler: authenticate() }, async (request, reply) => {
    // Without this, four taps send four codes and only the last one works.
    const wait = await codeCooldown(request.user.id, "verify_email");
    if (wait) {
      return reply.code(429).send({
        error: `Your code is on its way. You can ask for another in ${wait} seconds.`,
        retryAfter: wait,
      });
    }

    const code = await issueCode(request.user.id, "verify_email");
    const sent = await trySend(app, {
      to: request.user.email,
      kind: TRANSACTIONAL,
      template: "verification",
      userId: request.user.id,
      ...verificationEmail({ user: request.user, code, minutes: CODE_TTL_MINUTES }),
    });
    if (!sent) {
      return reply.code(502).send({
        error:
          "We couldn't deliver the code to that address yet. Our email domain is still being set up. Email hello@vantaorigin.com and we'll verify your account by hand.",
      });
    }
    return { ...devCode(code), ok: true };
  });

  app.post("/auth/forgot-password", SENDING_MAIL, async (request) => {
    const { email } = z.object({ email: z.string().email() }).parse(request.body);
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    let sentCode = null;
    // The same wait as above. The answer is the same either way, so asking
    // twice quickly simply sends nothing the second time.
    if (user && !(await codeCooldown(user.id, "reset_password"))) {
      const code = await issueCode(user.id, "reset_password");
      sentCode = code;
      await trySend(app, {
        to: user.email,
        // Somebody locked out of their account still needs this, whatever
        // they have unsubscribed from.
        kind: TRANSACTIONAL,
        template: "reset",
        userId: user.id,
        ...resetEmail({ user, code, minutes: CODE_TTL_MINUTES }),
      });
    }
    // Always the same reply, so the form cannot reveal who has an account.
    return { ok: true, ...(sentCode ? devCode(sentCode) : {}) };
  });

  // Step one of a reset: is this code right? Checked but not used up, so the
  // next screen can set the new password.
  app.post("/auth/check-reset-code", GUESSING, async (request, reply) => {
    const { email, code } = z
      .object({ email: z.string().email(), code: z.string().length(4) })
      .parse(request.body);

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    const result = user ? await checkCode(user.id, "reset_password", code) : "invalid";
    if (result === "too_many") {
      return reply.code(429).send({ error: "Too many attempts. Ask for a new code." });
    }
    if (result !== "ok") return reply.code(400).send({ error: "That code is wrong or expired" });
    return { ok: true };
  });

  // Step two: the code is used up here.
  app.post("/auth/reset-password", GUESSING, async (request, reply) => {
    const { email, code, password } = z
      .object({ email: z.string().email(), code: z.string().length(4), password: z.string().min(8) })
      .parse(request.body);

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    const result = user
      ? await checkCode(user.id, "reset_password", code, { consume: true })
      : "invalid";
    if (result !== "ok") return reply.code(400).send({ error: "That code is wrong or expired" });

    await db
      .update(users)
      .set({ passwordHash: await hashPassword(password), updatedAt: new Date() })
      .where(eq(users.id, user.id));

    // Signing out everywhere is the point of a reset.
    await db.delete(sessions).where(eq(sessions.userId, user.id));
    return { ok: true };
  });

  // Changing a password while signed in: the current one must be right.
  app.post("/me/password", { preHandler: authenticate() }, async (request, reply) => {
    const { currentPassword, password } = z
      .object({ currentPassword: z.string(), password: z.string().min(8) })
      .parse(request.body);

    if (!(await verifyPassword(request.user.passwordHash, currentPassword))) {
      return reply.code(400).send({ error: "Your current password is not right" });
    }

    await db
      .update(users)
      .set({ passwordHash: await hashPassword(password), updatedAt: new Date() })
      .where(eq(users.id, request.user.id));

    return { ok: true };
  });

  // Deleting an account removes it along with everything filed under it:
  // categories, characters, artwork records, highlights and every session.
  // The database does the cascade, so nothing is left orphaned.
  app.delete("/me", { preHandler: authenticate() }, async (request, reply) => {
    const { password } = z.object({ password: z.string() }).parse(request.body);

    // Ask for the password, so a borrowed session cannot delete an account.
    if (!(await verifyPassword(request.user.passwordHash, password))) {
      return reply.code(400).send({ error: "That password is not right" });
    }

    try {
      await stopPaying(request.user.id, request.log);
    } catch (err) {
      request.log.error({ err }, "could not end Premium before deleting an account");
      return reply.code(502).send({
        error: "We couldn’t stop your Premium payments, so nothing was deleted. Try again in a minute.",
      });
    }

    await db.delete(users).where(eq(users.id, request.user.id));
    clearSessionCookie(reply);
    return { ok: true };
  });

  // Profile settings (the Settings page).
  app.patch("/me", { preHandler: authenticate() }, async (request) => {
    const body = z
      .object({
        firstName: z.string().max(80).optional(),
        lastName: z.string().max(80).optional(),
        username: z.string().min(3).max(30).optional(),
        bio: z.string().max(500).optional(),
        dateOfBirth: z.string().max(20).optional(),
        avatarUrl: z.string().nullable().optional(),
        bannerUrl: z.string().nullable().optional(),
        allowEmbeds: z.boolean().optional(),
      })
      .parse(request.body);

    const [user] = await db
      .update(users)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(users.id, request.user.id))
      .returning();

    return { user: publicUser(user) };
  });
}
