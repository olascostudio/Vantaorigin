// The Monday report to each creator about their own page.
//
// Weeks run Monday to Sunday in Lagos, and the letters leave from eight on
// the Monday after. Each creator's figures are worked out once and written
// down, then the letters go out one at a time from that list.
import { randomBytes } from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import { config } from "./config.js";
import { db } from "./db/client.js";
import { users, weeklyReports } from "./db/schema.js";
import { mailer } from "./adapters/email.js";
import { sesState } from "./adapters/ses.js";
import { PLANS, isOpen as creatorsCanSend, refusedUs, roomToday } from "./creator-emails.js";
import { paysFor } from "./premium.js";
import { PRODUCT_NOTIFICATION } from "./email-classes.js";
import { weeklyReport } from "./emails/weekly-report.js";
import { goal } from "./emails/weekly-report-copy.js";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// Lagos is an hour ahead of UTC all year.
const LAGOS = HOUR;
// A server that was down on Monday may still send on Tuesday. By Wednesday
// it is old news.
const SEND_FROM = 8 * HOUR;
const SEND_UNTIL = 2 * DAY;

const PACE_MS = config.NODE_ENV === "test" ? 0 : 550;
const STUCK_MS = 10 * 60 * 1000;

const SITE = (config.SITE_URL || "https://www.vantaorigin.com").replace(/\/$/, "");
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// By Amazon or not at all: Resend's hundred a day belong to sign-in codes.
export const reportsOn = () =>
  config.WEEKLY_REPORTS === "on" &&
  Boolean(config.API_PUBLIC_URL) &&
  (sesState() === "ready" || config.NODE_ENV === "test");

const written = (date, withYear) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(date);

// The week that ended most recently, and whether its letters may leave now.
export function lastWeek(now = new Date()) {
  const local = new Date(now.getTime() + LAGOS);
  const sinceMonday = (local.getUTCDay() + 6) % 7;
  const monday = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - sinceMonday);
  const first = new Date(monday - 7 * DAY);
  const last = new Date(monday - DAY);
  const into = local.getTime() - monday;
  return {
    week: first.toISOString().slice(0, 10),
    from: new Date(first.getTime() - LAGOS).toISOString(),
    until: new Date(monday - LAGOS).toISOString(),
    range: `${written(first, first.getUTCFullYear() !== last.getUTCFullYear())} to ${written(last, true)}`,
    sending: into >= SEND_FROM && into < SEND_UNTIL,
  };
}

// Everybody with something to be told. A page with no subscribers and a week
// with nothing in it gets no letter.
const figuresFor = async ({ week, from, until }) => {
  const result = await db.execute(sql`
    WITH subs AS (
      SELECT creator_id AS id,
        count(*) FILTER (WHERE consent_at >= ${from}::timestamptz AND consent_at < ${until}::timestamptz) AS gained,
        count(*) FILTER (WHERE status = 'unsubscribed'
          AND unsubscribed_at >= ${from}::timestamptz AND unsubscribed_at < ${until}::timestamptz) AS lost,
        count(*) FILTER (WHERE consent_at < ${until}::timestamptz
          AND (status = 'subscribed' OR unsubscribed_at >= ${until}::timestamptz)) AS total
      FROM creator_subscriptions GROUP BY creator_id
    ), liked AS (
      SELECT c.user_id AS id, c.name, count(*) AS likes,
        sum(count(*)) OVER (PARTITION BY c.user_id) AS every,
        row_number() OVER (PARTITION BY c.user_id ORDER BY count(*) DESC, c.created_at, c.id) AS place
      FROM character_likes l JOIN characters c ON c.id = l.character_id
      WHERE c.is_public AND l.created_at >= ${from}::timestamptz AND l.created_at < ${until}::timestamptz
      GROUP BY c.id
    ), made AS (
      SELECT user_id AS id, count(*) AS n FROM characters
      WHERE is_public AND coalesce(published_at, created_at) >= ${from}::timestamptz
        AND coalesce(published_at, created_at) < ${until}::timestamptz
      GROUP BY user_id
    ), posted AS (
      SELECT user_id AS id, count(*) AS n FROM highlights
      WHERE created_at >= ${from}::timestamptz AND created_at < ${until}::timestamptz
      GROUP BY user_id
    )
    SELECT u.id, u.username, u.first_name AS "firstName",
      coalesce(subs.gained, 0)::int AS gained, coalesce(subs.lost, 0)::int AS lost,
      coalesce(subs.total, 0)::int AS total,
      coalesce(liked.every, 0)::int AS likes, liked.name AS "topCharacter",
      coalesce(liked.likes, 0)::int AS "topLikes",
      coalesce(made.n, 0)::int AS characters, coalesce(posted.n, 0)::int AS highlights,
      CASE WHEN m.plan = 'premium' OR ${paysFor(sql`u.id`)} THEN 'premium' ELSE 'free' END AS plan,
      (m.paused_at IS NOT NULL) AS "mailPaused",
      (SELECT count(*) FROM creator_emails e
        WHERE e.creator_id = u.id AND e.queued_at >= date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')::int AS used,
      (SELECT count(*) FROM weekly_reports w
        WHERE w.user_id = u.id AND w.week < ${week}::date AND w.status = 'sent')::int AS before
    FROM users u
    LEFT JOIN subs ON subs.id = u.id
    LEFT JOIN liked ON liked.id = u.id AND liked.place = 1
    LEFT JOIN made ON made.id = u.id
    LEFT JOIN posted ON posted.id = u.id
    LEFT JOIN email_preferences p ON p.user_id = u.id
    LEFT JOIN creator_mail m ON m.user_id = u.id
    WHERE u.email_verified_at IS NOT NULL
      AND coalesce(p.notify_weekly_report, true)
      AND (p.paused_until IS NULL OR p.paused_until <= now())
      AND NOT EXISTS (SELECT 1 FROM suppression_list s WHERE lower(s.email) = lower(u.email))
      AND (subs.total > 0 OR subs.gained > 0 OR subs.lost > 0
        OR liked.id IS NOT NULL OR made.id IS NOT NULL OR posted.id IS NOT NULL)`);
  return result.rows ?? result;
};

const reportOn = (row, range) => {
  const handle = String(row.username).replace(/^@/, "");
  const { gained, lost, total, likes, characters, highlights, topCharacter, topLikes } = row;
  const canSend = creatorsCanSend() && !row.mailPaused;
  const report = {
    weekNumber: row.before + 1,
    range,
    name: row.firstName || handle,
    handle,
    gained,
    lost,
    total,
    likes,
    characters,
    highlights,
    topCharacter,
    topLikes,
    // Never asked to send more than their plan lets them.
    updatesLeft: canSend ? Math.max(0, PLANS[row.plan].updates - row.used) : 0,
  };
  return { ...report, goal: goal(report) };
};

// All together or not at all, so a week that has any rows has all of them.
async function prepare(period) {
  const [already] = await db
    .select({ id: weeklyReports.id })
    .from(weeklyReports)
    .where(eq(weeklyReports.week, period.week))
    .limit(1);
  if (already) return;

  const rows = (await figuresFor(period)).map((row) => ({
    userId: row.id,
    week: period.week,
    figures: reportOn(row, period.range),
    token: randomBytes(24).toString("base64url"),
  }));
  await db.transaction(async (tx) => {
    for (let i = 0; i < rows.length; i += 500) {
      await tx.insert(weeklyReports).values(rows.slice(i, i + 500)).onConflictDoNothing();
    }
  });
}

async function claimOne(week) {
  const result = await db.execute(sql`
    UPDATE weekly_reports SET status = 'claimed', attempted_at = now()
    WHERE id = (
      SELECT id FROM weekly_reports WHERE week = ${week}::date AND status = 'waiting'
      ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED
    )
    RETURNING id, user_id, figures, token`);
  return (result.rows ?? result)[0] ?? null;
}

const settle = (id, set) => db.update(weeklyReports).set(set).where(eq(weeklyReports.id, id));

export const reportsOffLink = (token) =>
  `${String(config.API_PUBLIC_URL || "").replace(/\/$/, "")}/weekly-reports/off?token=${encodeURIComponent(token)}`;

// False when there is no point carrying on for now.
async function sendOne(row, log) {
  const [person] = await db.select({ email: users.email }).from(users).where(eq(users.id, row.user_id));
  if (!person) return true;
  const offUrl = reportsOffLink(row.token);
  try {
    const answer = await mailer.send({
      to: person.email,
      kind: PRODUCT_NOTIFICATION,
      category: "weekly_report",
      template: "weekly-report",
      userId: row.user_id,
      replyTo: config.EMAIL_REPLY_TO,
      unsubscribeUrl: offUrl,
      ...weeklyReport({
        week: row.figures,
        dashboardUrl: `${SITE}/creators-hub/subscribers`,
        pageUrl: `${SITE}/creator/${encodeURIComponent(row.figures.handle)}`,
        siteUrl: SITE,
        offUrl,
      }),
    });
    await settle(
      row.id,
      answer?.blocked
        ? { status: "skipped", reason: String(answer.reason).slice(0, 300) }
        : { status: "sent" }
    );
  } catch (error) {
    if (refusedUs(error)) {
      log?.error({ err: error }, "weekly reports stopped: the sending service refused");
      await settle(row.id, { status: "waiting", attemptedAt: null });
      return false;
    }
    log?.error({ err: error, reportId: row.id }, "weekly report failed");
    await settle(row.id, { status: "failed", reason: String(error?.message).slice(0, 300) });
  }
  return true;
}

async function work(log, now) {
  const period = lastWeek(now);
  if (!reportsOn() || !period.sending) return;
  await prepare(period);

  // Cut off by a restart. It may have left, so it is not sent again.
  await db
    .update(weeklyReports)
    .set({ status: "failed", reason: "interrupted" })
    .where(
      and(
        eq(weeklyReports.status, "claimed"),
        lt(weeklyReports.attemptedAt, new Date(Date.now() - STUCK_MS))
      )
    );

  while ((await roomToday()) > 0) {
    const row = await claimOne(period.week);
    if (!row || !(await sendOne(row, log))) break;
    await pause(PACE_MS);
  }
}

// How the latest week went, for the admin page. Counts only, no names.
export async function lastSending(now = new Date()) {
  const result = await db.execute(sql`
    SELECT week::text AS week, min(figures->>'range') AS range,
      count(*) FILTER (WHERE status = 'sent')::int AS sent,
      count(*) FILTER (WHERE status IN ('waiting', 'claimed'))::int AS waiting,
      count(*) FILTER (WHERE status = 'failed')::int AS failed,
      count(*) FILTER (WHERE status = 'skipped')::int AS skipped
    FROM weekly_reports GROUP BY week ORDER BY week DESC LIMIT 1`);
  const [row] = result.rows ?? result;
  if (!row) return { on: reportsOn(), last: null };

  // Once its two days are over, whatever is still waiting will never go.
  const { week, waiting, ...last } = row;
  const period = lastWeek(now);
  const open = period.sending && period.week === week;
  return {
    on: reportsOn(),
    last: { ...last, waiting: open ? waiting : 0, missed: open ? 0 : waiting },
  };
}

let running = null;
export function sendWeeklyReports(log, now = new Date()) {
  running ??= work(log, now).finally(() => {
    running = null;
  });
  return running;
}

export function startWeeklyReports(log, { every = 60_000 } = {}) {
  if (!reportsOn()) return null;
  const look = () => sendWeeklyReports(log).catch((err) => log?.error({ err }, "weekly reports failed"));
  look();
  const timer = setInterval(look, every);
  timer.unref?.();
  return timer;
}
