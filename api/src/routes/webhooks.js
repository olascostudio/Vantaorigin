// What the sender tells us afterwards.
//
// Until this existed, the suppression list was read before every send and
// written by nothing. The machinery to stop writing to dead addresses was
// all there; it had no way to learn which addresses were dead. A mailbox
// that no longer exists was written to for ever, and hard bounce rate is
// what decides whether the mail that matters reaches anybody at all.
//
// Three things happen here, in this order, and the order is the design:
//
//   1. The signature is checked. Nothing else runs first, because
//      everything below this line acts on what the body says.
//   2. The event is written down, keyed by the sender's own id. A unique
//      index makes the second copy of a retry lose, and losing means the
//      work below is skipped entirely.
//   3. Only then is anything changed.
import { and, eq, inArray, sql } from "drizzle-orm";
import { config } from "../config.js";
import { db } from "../db/client.js";
import { emailLog, suppressionList, webhookEvents } from "../db/schema.js";
import { cameBack } from "../creator-emails.js";
import { sesRegion } from "../adapters/ses.js";
import { confirmSubscription, whyNotOurs } from "../webhooks/sns.js";
import {
  bounceTypeIn,
  isPermanentBounce,
  messageIdsIn,
  recipientIn,
  whyNotSigned,
} from "../webhooks/signature.js";

// How far along a message is. A webhook for an earlier stage may arrive
// after a later one -- retries reorder freely -- so a status only ever moves
// forward and never back. Without this, a replayed "delivered" arriving
// after "opened" would walk the record backwards.
const PROGRESS = { queued: 0, sent: 1, delivered: 2, opened: 3, clicked: 4 };

// The end of the road. These outrank everything whenever they arrive. A
// complaint especially: it is the most consequential thing anybody can tell
// us about a message, and an "opened" turning up afterwards must not bury
// it.
//
// `blocked` belongs here too. It means our own rules refused to send, so
// walking it forward to "delivered" would be the record claiming we
// delivered something we never sent. A blocked row carries no provider id,
// so nothing can match it today -- which is exactly why it is worth
// nailing down now rather than after something starts setting one.
const FINAL = new Set(["bounced", "complained", "failed", "blocked"]);

const statusFor = {
  "email.delivered": "delivered",
  "email.bounced": "bounced",
  "email.complained": "complained",
  "email.opened": "opened",
  "email.clicked": "clicked",
};

const laterOf = (was, now) => {
  if (FINAL.has(was)) return was;
  if (FINAL.has(now)) return now;
  return (PROGRESS[now] ?? -1) > (PROGRESS[was] ?? -1) ? now : was;
};

// Stop writing to this address. Idempotent by the unique index on
// lower(email), so a mailbox that bounces every week keeps one row.
const suppress = async (email, reason, note, on = db) => {
  if (!email) return;
  await on
    .insert(suppressionList)
    .values({ email, reason, note: note.slice(0, 500) })
    .onConflictDoNothing();
};

// Forward only. A row is found by any id the payload might carry, because
// Resend's documentation does not say which of them matches what a send
// recorded.
const moveOn = async (ids, status, on = db) => {
  if (!ids.length) return;
  const rows = await on
    .select({ id: emailLog.id, status: emailLog.status })
    .from(emailLog)
    .where(inArray(emailLog.providerMessageId, ids));

  for (const row of rows) {
    const next = laterOf(row.status, status);
    if (next === row.status) continue;
    await on
      .update(emailLog)
      .set({ status: next, updatedAt: new Date() })
      .where(eq(emailLog.id, row.id));
  }
};

// Amazon calls it one thing or the other depending on how the topic was
// attached.
const sesType = (news) => news?.notificationType ?? news?.eventType;

// "bounced", "complained", or null for anything that should change nothing.
// An out of office reply or a full mailbox is a bounce, and the address is
// still good. Somebody taking a letter out of their spam folder arrives as a
// complaint, and is the opposite of one.
const sesOutcome = (news) => {
  if (sesType(news) === "Bounce") {
    return news.bounce?.bounceType === "Permanent" ? "bounced" : null;
  }
  if (sesType(news) === "Complaint") {
    return news.complaint?.complaintFeedbackType === "not-spam" ? null : "complained";
  }
  return null;
};

const actOnSes = async (news, outcome, log, on) => {
  const ids = [news.mail?.messageId].filter((id) => typeof id === "string" && id);
  const people =
    outcome === "bounced" ? news.bounce.bouncedRecipients : news.complaint?.complainedRecipients;

  await moveOn(ids, outcome, on);
  for (const person of Array.isArray(people) ? people : []) {
    const email = String(person?.emailAddress || "").trim().toLowerCase();
    if (outcome === "bounced") {
      const kind = `${news.bounce.bounceType}/${news.bounce.bounceSubType}`;
      await suppress(email, "hard_bounce", `bounced permanently: ${kind}`, on);
    } else {
      await suppress(email, "complaint", "reported as spam", on);
    }
  }
  await cameBack(ids, outcome, log, on);
};

export default async function webhookRoutes(app) {
  // The signature is over the exact bytes that arrived. Fastify's JSON
  // parser would hand the route an object, and re-serialising an object
  // changes whitespace and key order, so the body is kept as text and
  // parsed by hand below.
  //
  // Registered inside this plugin rather than on the whole app: every other
  // route should keep getting parsed JSON.
  app.addContentTypeParser("application/json", { parseAs: "string" }, (request, body, done) => {
    done(null, body);
  });

  app.post("/webhooks/resend", async (request, reply) => {
    const raw = typeof request.body === "string" ? request.body : "";

    const refusal = whyNotSigned({
      secret: config.RESEND_WEBHOOK_SECRET,
      id: request.headers["svix-id"],
      timestamp: request.headers["svix-timestamp"],
      signature: request.headers["svix-signature"],
      body: raw,
    });

    if (refusal) {
      // Said in the log, never in the answer. Telling an unsigned caller
      // which part of their forgery failed is telling them how to fix it.
      request.log.warn({ reason: refusal, id: request.headers["svix-id"] }, "webhook refused");
      return reply.code(401).send({ error: "Not signed" });
    }

    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      return reply.code(400).send({ error: "Not JSON" });
    }

    const type = String(payload?.type || "");
    const ids = messageIdsIn(payload);
    const email = recipientIn(payload);

    // Written down before anything is acted on, and this insert is the whole
    // replay defence. A second copy of the same delivery conflicts, returns
    // no row, and everything below is skipped.
    const [fresh] = await db
      .insert(webhookEvents)
      .values({
        providerEventId: String(request.headers["svix-id"]),
        eventType: type,
        providerMessageId: ids[0] ?? null,
        email,
        payload,
      })
      .onConflictDoNothing()
      .returning({ id: webhookEvents.id });

    // A replay. Answered 200 on purpose: it is not an error, and anything
    // else only earns another retry.
    if (!fresh) return { ok: true, repeat: true };

    const status = statusFor[type];
    if (!status) {
      // Something we do not handle yet -- a scheduled or failed event, or
      // one that did not exist when this was written. Kept, not acted on.
      return { ok: true, ignored: type };
    }

    await moveOn(ids, status);

    if (type === "email.bounced") {
      const kind = bounceTypeIn(payload);
      if (isPermanentBounce(payload)) {
        await suppress(email, "hard_bounce", `bounced permanently: ${kind}`);
        await cameBack(ids, "bounced", request.log);
      } else {
        // On purpose. A mailbox that was full this morning is not a mailbox
        // that is gone, and suppressing it would stop their mail for good
        // over a bad afternoon. The type is logged so the real set of
        // values can be read off the log, since the documentation gives
        // two different lists.
        request.log.info({ kind, email }, "bounce that does not suppress");
      }
    }

    if (type === "email.complained") {
      // Somebody pressed "report spam". Nothing marketing goes to them
      // again. What still reaches them is decided in email-classes.js, not
      // here: a complaint does not cancel a password reset, and it does not
      // cancel a change to the terms.
      await suppress(email, "complaint", "reported as spam");
      await cameBack(ids, "complained", request.log);
    }

    return { ok: true, type, status };
  });

  // The same news from Amazon, about creators' letters. It arrives through an
  // SNS topic, as JSON labelled text/plain.
  //
  // Amazon gives up on a message answered 4xx and tries again after a 5xx, so
  // only what we are sure about gets the first.
  app.post("/webhooks/ses", async (request, reply) => {
    let message;
    try {
      message = JSON.parse(request.body);
    } catch {
      return reply.code(400).send({ error: "Not JSON" });
    }

    const region = sesRegion();
    let refusal;
    try {
      refusal = await whyNotOurs(message, { topic: config.SES_TOPIC_ARN, region });
    } catch (err) {
      request.log.error({ err }, "could not check an SES message");
      return reply.code(503).send({ error: "Try again" });
    }
    if (refusal) {
      request.log.warn({ reason: refusal }, "SES webhook refused");
      return reply.code(401).send({ error: "Not signed" });
    }

    if (message.Type === "SubscriptionConfirmation") {
      try {
        await confirmSubscription(message, region);
      } catch (err) {
        request.log.error({ err }, "could not confirm the SES topic");
        return reply.code(503).send({ error: "Try again" });
      }
      request.log.info("the SES topic is connected");
      return { ok: true, confirmed: true };
    }
    if (message.Type !== "Notification") {
      request.log.warn({ type: message.Type }, "the SES topic was disconnected");
      return { ok: true, ignored: message.Type };
    }

    let news;
    try {
      news = JSON.parse(message.Message);
    } catch {
      news = null;
    }
    // Amazon posts a plain sentence when the topic is first attached.
    const type = sesType(news);
    if (typeof type !== "string") {
      request.log.info("SES message that is not about a letter");
      return { ok: true, ignored: "not about a letter" };
    }

    // Written down and acted on together or not at all. If it stops halfway,
    // the next try must not look like a repeat, or the address would never be
    // blocked.
    const outcome = sesOutcome(news);
    const to = news.mail?.destination?.[0];
    return db.transaction(async (tx) => {
      const [fresh] = await tx
        .insert(webhookEvents)
        .values({
          providerEventId: message.MessageId,
          // The outcome where there is one. The sender looks for it, for news
          // that got here before the letter was written down as sent.
          eventType: `ses.${outcome ?? type}`,
          providerMessageId: news.mail?.messageId ?? null,
          email: typeof to === "string" ? to.trim().toLowerCase() : null,
          payload: news,
        })
        .onConflictDoNothing()
        .returning({ id: webhookEvents.id });
      if (!fresh) return { ok: true, repeat: true };
      if (outcome) await actOnSes(news, outcome, request.log, tx);
      return { ok: true, type };
    });
  });
}
