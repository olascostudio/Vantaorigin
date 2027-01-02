// The rules for a creator emailing their subscribers, and the sending.
//
// Pressing send does one thing in the database: it writes down who the email
// is for. The copies then go out one at a time from that list, so a restart
// carries on from where it stopped and nobody can be sent it twice.
import { and, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { config } from "./config.js";
import { db } from "./db/client.js";
import {
  characters,
  highlights,
  creatorEmailRecipients,
  creatorEmails,
  creatorMail,
  creatorSubscriptions,
  emailLog,
  suppressionList,
  users,
  webhookEvents,
  weeklyReports,
} from "./db/schema.js";
import { planOf } from "./premium.js";
import { mailer } from "./adapters/email.js";
import { sesState } from "./adapters/ses.js";
import { CREATOR_EMAIL, TRANSACTIONAL } from "./email-classes.js";
import { creatorEmail } from "./emails/creator-email.js";
import { ourPicture, saysNothing } from "./creator-html.js";
import { creatorUnsubscribeLink, nameOf } from "./routes/subscriptions.js";

export const PLANS = {
  free: { updates: 2, reach: 100 },
  premium: { updates: 8, reach: 2000 },
};

const TEST_TEMPLATE = "creator-email-test";
const TESTS_A_DAY = 10;
const DAY = 24 * 60 * 60 * 1000;

// Resend allows two a second. Amazon allows more, and starting slowly suits it.
const PACE_MS = config.NODE_ENV === "test" ? 0 : 550;
// A copy taken this long ago and never finished was cut off by a restart.
const STUCK_MS = 10 * 60 * 1000;

const SITE = (config.SITE_URL || "https://www.vantaorigin.com").replace(/\/$/, "");
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Shut unless somebody has opened it, shut if we could not build the
// unsubscribe link every copy has to carry, and shut if Amazon is only half
// set up.
export const isOpen = () =>
  config.CREATOR_EMAILS === "on" && Boolean(config.API_PUBLIC_URL) && sesState() !== "incomplete";

// Answered to the person as it is written, by the handler in app.js.
export const refuse = (statusCode, message) => Object.assign(new Error(message), { statusCode });

const monthStart = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

// Midday, so it is the 1st on the calendar of whoever reads it.
const nextMonth = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 12));

const countOf = async (query) => Number((await query)[0]?.value ?? 0);
const howMany = { value: sql`count(*)::int` };

const usedThisMonth = (creatorId, on = db) =>
  countOf(
    on
      .select(howMany)
      .from(creatorEmails)
      .where(and(eq(creatorEmails.creatorId, creatorId), gte(creatorEmails.queuedAt, monthStart())))
  );

// Subscribed, and not an address we have been told to leave alone.
const reachable = (creatorId) => sql`
  ${creatorSubscriptions.creatorId} = ${creatorId}
  AND ${creatorSubscriptions.status} = 'subscribed'
  AND NOT EXISTS (
    SELECT 1 FROM ${suppressionList}
    WHERE lower(${suppressionList.email}) = lower(${users.email})
  )`;

export async function standing(creatorId) {
  const [[mail], used, audience] = await Promise.all([
    db.select().from(creatorMail).where(eq(creatorMail.userId, creatorId)).limit(1),
    usedThisMonth(creatorId),
    countOf(
      db
        .select(howMany)
        .from(creatorSubscriptions)
        .innerJoin(users, eq(users.id, creatorSubscriptions.subscriberId))
        .where(reachable(creatorId))
    ),
  ]);
  const plan = await planOf(creatorId, mail);
  return {
    open: isOpen(),
    paused: Boolean(mail?.pausedAt),
    audience,
    allowance: {
      plan,
      limit: PLANS[plan].updates,
      reach: PLANS[plan].reach,
      used,
      resetsOn: nextMonth(),
      ...PLANS,
    },
  };
}

const cardFor = (character) => ({
  id: character.id,
  name: character.name,
  imageUrl: ourPicture(character.coverUrl),
  url: `${SITE}/character/${character.slug || character.id}`,
});

// Theirs, and public: a card that leads to a page nobody can open is worse
// than no card.
export async function publicCharacter(creatorId, id, on = db) {
  if (!id) return null;
  const [row] = await on
    .select()
    .from(characters)
    .where(and(eq(characters.id, id), eq(characters.userId, creatorId), eq(characters.isPublic, true)))
    .limit(1);
  return row ? cardFor(row) : null;
}

const shortened = (words, most) => {
  // Counted as people see them, so an emoji is never cut in half.
  const all = Array.from(new Intl.Segmenter().segment(words), ({ segment }) => segment);
  return all.length > most ? `${all.slice(0, most).join("").replace(/[\s.,;:!?]+$/, "")}…` : words;
};

// A highlight has no name of its own when the creator left the title empty,
// so its first words stand in for one.
export const highlightCard = (creator, post) => {
  const title = post.title.replace(/\s+/g, " ").trim();
  const words = post.content.replace(/\s+/g, " ").trim();
  const handle = encodeURIComponent(creator.username.replace(/^@/, ""));
  return {
    id: post.id,
    title: title || shortened(words, 60) || "Highlight",
    text: title ? shortened(words, 160) : "",
    imageUrl: ourPicture(post.images?.[0]),
    url: `${SITE}/creator/${handle}?highlight=${post.id}`,
  };
};

export async function theirHighlight(creator, id, on = db) {
  if (!id) return null;
  const [post] = await on
    .select()
    .from(highlights)
    .where(and(eq(highlights.id, id), eq(highlights.userId, creator.id)))
    .limit(1);
  return post ? highlightCard(creator, post) : null;
}

const notReady = (row) => {
  if (!row.subject.trim()) return "Add a subject.";
  if (saysNothing(row.body)) return "Write a message.";
  return null;
};

const letterFrom = (creator, row, { character, highlight }, unsubscribeUrl) =>
  creatorEmail({
    creator: { name: nameOf(creator), avatarUrl: ourPicture(creator.avatarUrl) },
    subject: row.subject,
    body: row.body,
    character,
    highlight,
    action: row.buttonUrl ? { text: row.buttonText, url: row.buttonUrl } : null,
    unsubscribeUrl,
  });

// How many more may leave in this 24 hours, for every creator together, with
// the weekly reports counted in.
export async function roomToday() {
  const since = new Date(Date.now() - DAY);
  const [copies, tests, reports] = await Promise.all([
    countOf(
      db
        .select(howMany)
        .from(creatorEmailRecipients)
        .where(
          and(
            gte(creatorEmailRecipients.attemptedAt, since),
            sql`${creatorEmailRecipients.status} <> 'skipped'`
          )
        )
    ),
    countOf(
      db
        .select(howMany)
        .from(emailLog)
        .where(and(eq(emailLog.template, TEST_TEMPLATE), gte(emailLog.createdAt, since)))
    ),
    countOf(
      db
        .select(howMany)
        .from(weeklyReports)
        .where(and(gte(weeklyReports.attemptedAt, since), sql`${weeklyReports.status} <> 'skipped'`))
    ),
  ]);
  return config.CREATOR_EMAILS_A_DAY - copies - tests - reports;
}

// One copy to the person who wrote it, at the address on their account and
// nowhere else.
export async function sendTest(creator, row) {
  if (!isOpen()) throw refuse(409, "Sending isn’t open yet. Your draft is saved.");
  const problem = notReady(row);
  if (problem) throw refuse(400, problem);

  const today = await countOf(
    db
      .select(howMany)
      .from(emailLog)
      .where(
        and(
          eq(emailLog.template, TEST_TEMPLATE),
          eq(emailLog.userId, creator.id),
          gte(emailLog.createdAt, new Date(Date.now() - DAY))
        )
      )
  );
  if (today >= TESTS_A_DAY) {
    throw refuse(429, "That’s all the test copies for today. Try again tomorrow.");
  }
  if ((await roomToday()) <= 0) {
    throw refuse(429, "Test copies are busy right now. Try again tomorrow.");
  }

  const cards = {
    character: await publicCharacter(creator.id, row.characterId),
    highlight: await theirHighlight(creator, row.highlightId),
  };
  const letter = letterFrom(creator, row, cards, creatorUnsubscribeLink("test"));
  const answer = await mailer.send({
    to: creator.email,
    kind: TRANSACTIONAL,
    template: TEST_TEMPLATE,
    creatorTest: true,
    userId: creator.id,
    fromName: nameOf(creator),
    ...letter,
    subject: `[Test] ${letter.subject}`,
  });
  if (answer?.blocked) throw refuse(409, "We can’t deliver to your address. Contact us.");
}

// Pressing send. Everything that decides whether it may go is asked again
// here with the creator's row held, so two presses at once are taken one
// after the other and the second sees what the first one did.
export async function queue(creator, id) {
  if (!isOpen()) throw refuse(409, "Sending isn’t open yet. Your draft is saved.");

  return db.transaction(async (tx) => {
    await tx.insert(creatorMail).values({ userId: creator.id }).onConflictDoNothing();
    const [mail] = await tx
      .select()
      .from(creatorMail)
      .where(eq(creatorMail.userId, creator.id))
      .for("update");
    if (mail.pausedAt) throw refuse(409, "Sending is paused on your account.");

    const [row] = await tx
      .select()
      .from(creatorEmails)
      .where(and(eq(creatorEmails.id, id), eq(creatorEmails.creatorId, creator.id)))
      .for("update");
    if (!row) throw refuse(404, "That email doesn’t exist.");
    if (row.status !== "draft") throw refuse(409, "This one has already been sent.");

    const problem = notReady(row);
    if (problem) throw refuse(400, problem);

    const plan = PLANS[await planOf(creator.id, mail, tx)];
    if ((await usedThisMonth(creator.id, tx)) >= plan.updates) {
      throw refuse(409, `You’ve sent all ${plan.updates} emails for this month.`);
    }

    await tx.execute(sql`
      INSERT INTO creator_email_recipients (email_id, subscriber_id)
      SELECT ${row.id}::uuid, ${creatorSubscriptions.subscriberId}
      FROM ${creatorSubscriptions}
      JOIN ${users} ON ${users.id} = ${creatorSubscriptions.subscriberId}
      WHERE ${reachable(creator.id)}
      ORDER BY ${creatorSubscriptions.createdAt}, ${creatorSubscriptions.id}
      LIMIT ${plan.reach}`);
    const count = await countOf(
      tx.select(howMany).from(creatorEmailRecipients).where(eq(creatorEmailRecipients.emailId, row.id))
    );
    if (!count) throw refuse(400, "You have no subscribers yet.");

    const now = new Date();
    await tx
      .update(creatorEmails)
      .set({
        status: "sending",
        queuedAt: now,
        updatedAt: now,
        recipientCount: count,
        characterCard: await publicCharacter(creator.id, row.characterId, tx),
        highlightCard: await theirHighlight(creator, row.highlightId, tx),
      })
      .where(eq(creatorEmails.id, row.id));

    return { count };
  });
}

// ---- the sending ----

// Takes one copy off the list. The email that has waited longest since its
// last copy goes next, so one long list does not hold up everybody else.
async function claimOne() {
  const result = await db.execute(sql`
    UPDATE creator_email_recipients SET status = 'claimed', attempted_at = now()
    WHERE id = (
      SELECT r.id FROM creator_email_recipients r
      JOIN creator_emails e ON e.id = r.email_id
      LEFT JOIN creator_mail m ON m.user_id = e.creator_id
      WHERE r.status = 'waiting' AND e.status = 'sending' AND m.paused_at IS NULL
      ORDER BY e.last_copy_at NULLS FIRST, e.queued_at, r.created_at, r.id
      LIMIT 1
      FOR UPDATE OF r SKIP LOCKED
    )
    RETURNING id, email_id, subscriber_id`);
  return (result.rows ?? result)[0] ?? null;
}

const settle = (id, set) =>
  db.update(creatorEmailRecipients).set(set).where(eq(creatorEmailRecipients.id, id));

// The service refusing us rather than the letter: too many, or a bad key.
// Everybody still waiting would be refused the same way.
export const refusedUs = (error) => /^Email failed \((401|403|429)\)/.test(String(error?.message));

// A bounce can beat us here, before the copy had an id to be found by.
async function alreadyBack(id, log) {
  const [event] = await db
    .select({ type: webhookEvents.eventType })
    .from(webhookEvents)
    .where(
      and(
        eq(webhookEvents.providerMessageId, id),
        inArray(webhookEvents.eventType, ["ses.bounced", "ses.complained"])
      )
    )
    .limit(1);
  if (!event) return;
  const status = event.type.slice("ses.".length);
  await db
    .update(emailLog)
    .set({ status, updatedAt: new Date() })
    .where(eq(emailLog.providerMessageId, id));
  await cameBack([id], status, log);
}

// False when there is no point carrying on for now.
async function sendOne(copy, log) {
  await db
    .update(creatorEmails)
    .set({ lastCopyAt: new Date() })
    .where(eq(creatorEmails.id, copy.email_id));

  const [row] = await db.select().from(creatorEmails).where(eq(creatorEmails.id, copy.email_id));
  if (!row) return true;
  const [[creator], [reader]] = await Promise.all([
    db.select().from(users).where(eq(users.id, row.creatorId)),
    db
      .select({ email: users.email, token: creatorSubscriptions.token })
      .from(users)
      .innerJoin(creatorSubscriptions, eq(creatorSubscriptions.subscriberId, users.id))
      .where(and(eq(users.id, copy.subscriber_id), eq(creatorSubscriptions.creatorId, row.creatorId))),
  ]);
  if (!creator || !reader) {
    await settle(copy.id, { status: "skipped", reason: "no longer there" });
    return true;
  }

  const unsubscribeUrl = creatorUnsubscribeLink(reader.token);
  try {
    const answer = await mailer.send({
      to: reader.email,
      kind: CREATOR_EMAIL,
      creatorId: row.creatorId,
      template: `creator-email:${row.id}`,
      userId: copy.subscriber_id,
      fromName: nameOf(creator),
      unsubscribeUrl,
      ...letterFrom(
        creator,
        row,
        { character: row.characterCard, highlight: row.highlightCard },
        unsubscribeUrl
      ),
    });
    await settle(
      copy.id,
      answer?.blocked
        ? { status: "skipped", reason: String(answer.reason).slice(0, 300) }
        : { status: "sent", providerMessageId: answer?.id ?? null }
    );
    // On its own: the letter has gone, whatever happens to this look.
    if (answer?.id) {
      await alreadyBack(answer.id, log).catch((err) =>
        log?.error({ err }, "could not look for an early bounce")
      );
    }
  } catch (error) {
    if (refusedUs(error)) {
      log?.error({ err: error }, "creator emails stopped: the sending service refused");
      await settle(copy.id, { status: "waiting", attemptedAt: null });
      return false;
    }
    log?.error({ err: error, emailId: row.id }, "creator email copy failed");
    await settle(copy.id, { status: "failed", reason: String(error?.message).slice(0, 300) });
  }
  return true;
}

const closeFinished = () =>
  db.execute(sql`
    UPDATE creator_emails e SET status = 'sent', sent_at = now(), sent_count = (
      SELECT count(*) FROM creator_email_recipients r
      WHERE r.email_id = e.id AND r.status IN ('sent', 'bounced', 'complained')
    )
    WHERE e.status = 'sending' AND NOT EXISTS (
      SELECT 1 FROM creator_email_recipients r
      WHERE r.email_id = e.id AND r.status IN ('waiting', 'claimed')
    )`);

async function work(log) {
  // Whether these left is not known, so they are not sent again. Missing
  // one is better than getting it twice.
  await db
    .update(creatorEmailRecipients)
    .set({ status: "failed", reason: "interrupted" })
    .where(
      and(
        eq(creatorEmailRecipients.status, "claimed"),
        lt(creatorEmailRecipients.attemptedAt, new Date(Date.now() - STUCK_MS))
      )
    );

  while (isOpen() && (await roomToday()) > 0) {
    const copy = await claimOne();
    if (!copy) break;
    if (!(await sendOne(copy, log))) break;
    await pause(PACE_MS);
  }
  await closeFinished();
}

// One run at a time in this process. Asking while one is going waits for it.
let running = null;
export function deliverWaiting(log) {
  running ??= work(log).finally(() => {
    running = null;
  });
  return running;
}

// Looks every minute for anything still waiting: a restart, or a new day
// after the last one ran out of room.
export function startCreatorEmails(log, { every = 60_000 } = {}) {
  if (!isOpen()) return null;
  const look = () => deliverWaiting(log).catch((err) => log?.error({ err }, "creator emails failed"));
  look();
  const timer = setInterval(look, every);
  timer.unref?.();
  return timer;
}

// ---- what comes back ----

const LOOK_BACK_MS = 30 * DAY;

// Enough of both a number and a share, so one unlucky address on a list of
// ten does not stop anybody. The shares are where Amazon and Gmail start
// holding it against the sender, which is everybody here.
const tooMany = (n, sent, atLeast, share) => n >= atLeast && n / sent >= share;

// The sender told us copies bounced or were marked as spam. Called from the
// webhook, with "bounced" or "complained".
export async function cameBack(messageIds, status, log, on = db) {
  if (!messageIds.length) return;
  const touched = await on
    .update(creatorEmailRecipients)
    .set({ status })
    .where(inArray(creatorEmailRecipients.providerMessageId, messageIds))
    .returning({ emailId: creatorEmailRecipients.emailId });
  if (!touched.length) return;

  const [{ creatorId }] = await on
    .select({ creatorId: creatorEmails.creatorId })
    .from(creatorEmails)
    .where(eq(creatorEmails.id, touched[0].emailId));

  // Held while counting, so two reports at once are counted one after the
  // other and the second sees the first.
  await on.insert(creatorMail).values({ userId: creatorId }).onConflictDoNothing();
  await on.select().from(creatorMail).where(eq(creatorMail.userId, creatorId)).for("update");

  const [seen] = await on
    .select({
      sent: sql`count(*) FILTER (WHERE ${creatorEmailRecipients.status} IN ('sent', 'bounced', 'complained'))::int`,
      bounced: sql`count(*) FILTER (WHERE ${creatorEmailRecipients.status} = 'bounced')::int`,
      complained: sql`count(*) FILTER (WHERE ${creatorEmailRecipients.status} = 'complained')::int`,
    })
    .from(creatorEmailRecipients)
    .innerJoin(creatorEmails, eq(creatorEmails.id, creatorEmailRecipients.emailId))
    .where(
      and(
        eq(creatorEmails.creatorId, creatorId),
        gte(creatorEmailRecipients.attemptedAt, new Date(Date.now() - LOOK_BACK_MS))
      )
    );

  const reason = tooMany(seen.complained, seen.sent, 2, 0.003)
    ? "spam reports"
    : tooMany(seen.bounced, seen.sent, 5, 0.05)
      ? "bounces"
      : null;
  if (!reason) return;

  const now = new Date();
  await on
    .update(creatorMail)
    .set({ pausedAt: now, pausedReason: reason, updatedAt: now })
    .where(and(eq(creatorMail.userId, creatorId), isNull(creatorMail.pausedAt)));
  log?.warn({ creatorId, reason, ...seen }, "creator emails paused");
}
