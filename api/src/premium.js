// Who has Premium, and what Polar says about it.
//
// Polar's news can arrive late, twice or out of order. So news is only ever
// a nudge: the subscription is fetched again and what comes back is kept.
import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { config } from "./config.js";
import { db } from "./db/client.js";
import { creatorMail, premiumGone, premiumSubscriptions, users } from "./db/schema.js";
import {
  endSubscription,
  getSubscription,
  newestSubscriptions,
  subscriptionsOf,
  whyClosed,
} from "./adapters/polar.js";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// A failed payment keeps Premium while Polar tries the card again. Polar
// ends the subscription itself when it gives up.
const HAS_PREMIUM = ["active", "trialing", "past_due"];
const given = and(inArray(premiumSubscriptions.status, HAS_PREMIUM), isNull(premiumSubscriptions.endedAt));
// Nothing left to manage, so they may buy it again. Polar calls it "unpaid"
// when it has given up on the card.
const OVER = ["canceled", "unpaid", "incomplete", "incomplete_expired", "trial_ended"];
// Could still take money one day, so a deleted account has to stop these too.
const couldCharge = ({ status, endedAt }) =>
  !endedAt && !["canceled", "incomplete_expired"].includes(status);
const isLive = (row) => !row.endedAt && !OVER.includes(row.status);

// The same question inside a bigger query. `id` is the user's id there.
export const paysFor = (id) => sql`EXISTS (
  SELECT 1 FROM premium_subscriptions ps
  WHERE ps.user_id = ${id} AND ps.ended_at IS NULL AND ps.status IN (${sql.join(
    HAS_PREMIUM.map((status) => sql`${status}`),
    sql`, `
  )})
)`;

export const canPay = () => whyClosed() === null;

const rowsOf = (userId, on = db) =>
  on
    .select()
    .from(premiumSubscriptions)
    .where(eq(premiumSubscriptions.userId, userId))
    .orderBy(sql`${premiumSubscriptions.currentPeriodEnd} DESC NULLS LAST`);

// `mail` is their creator_mail row, whose plan is Premium given by hand.
export async function planOf(userId, mail, on = db) {
  if (mail?.plan === "premium") return "premium";
  const [paid] = await on
    .select({ id: premiumSubscriptions.polarId })
    .from(premiumSubscriptions)
    .where(and(eq(premiumSubscriptions.userId, userId), given))
    .limit(1);
  return paid ? "premium" : "free";
}

const date = (value) => (value ? new Date(value) : null);

// Paid for after the account was deleted. Only an account we know we deleted:
// an id we have never heard of may belong to another copy of this server.
async function stopIfGone(subscription, userId, log) {
  const [gone] = UUID.test(userId ?? "")
    ? await db.select().from(premiumGone).where(eq(premiumGone.userId, userId))
    : [];
  const about = { subscription: subscription.id };
  if (!gone) {
    log?.warn(about, "a Polar subscription with no account here");
  } else if (couldCharge({ status: subscription.status, endedAt: subscription.ended_at })) {
    await endSubscription(subscription.id);
    log?.error(about, "stopped Premium paid for after the account was deleted: refund it");
  }
}

// Keeps what Polar says about one subscription. Whose it is was written on it
// by our own checkout, and never changes afterwards.
export async function record(subscription, log) {
  const marked = subscription.metadata?.user_id ?? subscription.customer?.external_id;
  const ours = [config.POLAR_PRODUCT_MONTH, config.POLAR_PRODUCT_YEAR];
  const [known] = await db
    .select({ userId: premiumSubscriptions.userId })
    .from(premiumSubscriptions)
    .where(eq(premiumSubscriptions.polarId, subscription.id));
  const userId = known?.userId ?? marked;

  if (!known) {
    // One already known keeps counting after the products are replaced.
    if (!ours.includes(subscription.product_id)) {
      log?.warn({ subscription: subscription.id }, "a Polar subscription to something that is not Premium");
      return false;
    }
    const [person] = UUID.test(userId ?? "")
      ? await db.select({ id: users.id }).from(users).where(eq(users.id, userId))
      : [];
    if (!person) {
      await stopIfGone(subscription, userId, log);
      return false;
    }
  }

  const values = {
    customerId: subscription.customer_id,
    productId: subscription.product_id,
    status: subscription.status,
    currentPeriodEnd: date(subscription.current_period_end),
    cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
    endedAt: date(subscription.ended_at),
    updatedAt: date(subscription.modified_at ?? subscription.created_at),
  };
  await db
    .insert(premiumSubscriptions)
    .values({ polarId: subscription.id, userId, ...values })
    .onConflictDoUpdate({
      target: premiumSubscriptions.polarId,
      set: values,
      // Two fetches can finish in the wrong order. The older one loses.
      setWhere: sql`${premiumSubscriptions.updatedAt} <= ${values.updatedAt.toISOString()}::timestamptz`,
    });

  // Polar is set to allow one each. Two means that setting was changed, and
  // somebody is paying twice.
  const live = (await rowsOf(userId)).filter(isLive);
  if (live.length > 1) log?.error({ userId, count: live.length }, "paying for Premium twice: refund one");
  return true;
}

// Everything Polar holds for one person. For when they have just paid and
// the webhook has not arrived.
export async function refresh(userId, log) {
  for (const subscription of await subscriptionsOf(userId)) {
    if (subscription.metadata?.user_id === userId) await record(subscription, log);
  }
}

export async function refreshOne(id, log) {
  return record(await getSubscription(id), log);
}

export async function premiumFor(userId) {
  const [[mail], rows] = await Promise.all([
    db.select({ plan: creatorMail.plan }).from(creatorMail).where(eq(creatorMail.userId, userId)).limit(1),
    rowsOf(userId),
  ]);
  const live = rows.filter(isLive);
  const mine = live.find((row) => HAS_PREMIUM.includes(row.status)) ?? live[0];
  return {
    open: canPay(),
    plan: await planOf(userId, mail),
    paid: mine
      ? {
          every: mine.productId === config.POLAR_PRODUCT_YEAR ? "year" : "month",
          until: mine.currentPeriodEnd,
          ending: mine.cancelAtPeriodEnd,
          late: mine.status === "past_due",
        }
      : null,
  };
}

export const customerOf = async (userId) => (await rowsOf(userId)).find(isLive)?.customerId ?? null;

// Before an account goes, so nobody is charged for one that no longer exists.
// Throws when something we know of would not stop.
export async function stopPaying(userId, log) {
  if (canPay()) {
    // Polar being down must not trap somebody who never paid. If it turns out
    // they just had, the note below stops it as soon as we hear.
    await refresh(userId, log).catch((err) => log?.error({ err }, "could not ask Polar before a deletion"));
  }
  // Written even while a setting is missing: a payment page opened before then
  // can still be paid.
  if (whyClosed() !== "off") {
    await db.insert(premiumGone).values({ userId }).onConflictDoUpdate({
      target: premiumGone.userId,
      set: { goneAt: new Date() },
    });
  }
  for (const row of (await rowsOf(userId)).filter(couldCharge)) await endSubscription(row.polarId);
}

// A webhook can go missing. Every hour the newest subscriptions are read
// again, and any here that Polar should have moved on by now.
export async function catchUp(log) {
  if (!canPay()) return;
  await db.delete(premiumGone).where(lt(premiumGone.goneAt, new Date(Date.now() - 14 * 24 * 3600_000)));

  const attempt = async (id, work) => {
    try {
      await work();
    } catch (err) {
      log?.error({ err, subscription: id }, "could not check a Premium subscription");
    }
  };
  await attempt("newest", async () => {
    for (const subscription of await newestSubscriptions()) {
      await attempt(subscription.id, () => record(subscription, log));
    }
  });

  const waiting = await db
    .select({ id: premiumSubscriptions.polarId })
    .from(premiumSubscriptions)
    .where(
      or(
        and(given, lt(premiumSubscriptions.currentPeriodEnd, new Date(Date.now() - 3600_000))),
        and(
          inArray(premiumSubscriptions.status, ["unpaid", "paused", "incomplete"]),
          isNull(premiumSubscriptions.endedAt)
        )
      )
    )
    .orderBy(sql`${premiumSubscriptions.currentPeriodEnd} DESC`)
    .limit(100);
  for (const { id } of waiting) {
    await attempt(id, async () => {
      try {
        await refreshOne(id, log);
      } catch (err) {
        if (err.polarStatus !== 404) throw err;
        await db
          .update(premiumSubscriptions)
          .set({ endedAt: new Date() })
          .where(eq(premiumSubscriptions.polarId, id));
      }
    });
  }
}

export function startPremium(log, { every = 3600_000 } = {}) {
  const closed = whyClosed();
  if (closed && closed !== "off") console.warn(`[config] Premium payments are closed: ${closed}.`);
  if (closed) return null;
  const look = () => catchUp(log).catch((err) => log?.error({ err }, "premium check failed"));
  look();
  const timer = setInterval(look, every);
  timer.unref?.();
  return timer;
}
