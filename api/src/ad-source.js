// Which ad somebody came from, as the labels on its link say it.
//
// The labels are typed by whoever made the ad and can be edited by whoever
// opens it, so they are cut down to a short plain word before they are kept,
// and never trusted for anything but counting.
import { sql } from "drizzle-orm";
import { db } from "./db/client.js";
import { signupSources } from "./db/schema.js";

export const label = (value) =>
  typeof value === "string"
    ? [...value.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}_.]+/gu, "-")]
        .slice(0, 60)
        .join("")
        .replace(/^-+|-+$/g, "")
    : "";

// Null when there is no ad to speak of, which is the ordinary case.
export const adIn = (from) => {
  const source = label(from?.source);
  return source ? { source, campaign: label(from.campaign), ad: label(from.ad) } : null;
};

// Beside a new account. Never at the cost of the account itself.
export async function rememberAd(userId, from, log) {
  const ad = adIn(from);
  if (!ad) return;
  try {
    await db.insert(signupSources).values({ userId, ...ad }).onConflictDoNothing();
  } catch (err) {
    log?.error({ err }, "could not keep where a sign-up came from");
  }
}

// Far more ads than anybody runs in a day. Past it only known ones are
// counted, so made-up links cannot fill the table.
const ADS_A_DAY = 300;

export async function countVisit(from) {
  const ad = adIn(from);
  if (!ad) return;
  await db.execute(sql`
    INSERT INTO ad_visits AS v (day, source, campaign, ad, visits)
    SELECT (now() AT TIME ZONE 'utc')::date, ${ad.source}::text, ${ad.campaign}::text, ${ad.ad}::text, 1
    WHERE (SELECT count(*) FROM ad_visits WHERE day = (now() AT TIME ZONE 'utc')::date) < ${ADS_A_DAY}
       OR EXISTS (
         SELECT 1 FROM ad_visits
         WHERE day = (now() AT TIME ZONE 'utc')::date
           AND source = ${ad.source} AND campaign = ${ad.campaign} AND ad = ${ad.ad}
       )
    ON CONFLICT (day, source, campaign, ad) DO UPDATE SET visits = v.visits + 1`);
}
