// Counting what ads bring, and showing it to whoever pays for them.
import { eq, gte, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import { adVisits, signupSources, users } from "../db/schema.js";
import { countVisit } from "../ad-source.js";
import { requireAdmin } from "./admin.js";

// The ad companies open every link themselves to check it. Cubot makes
// phones.
const A_ROBOT = /(?<!cu)bot|crawl|spider|preview|facebookexternalhit|facebookcatalog|headless/i;

export default async function adRoutes(app) {
  // Somebody arrived from an ad. Nothing about them is kept, only the tally.
  app.post("/public/visits", async (request, reply) => {
    if (!A_ROBOT.test(request.headers["user-agent"] || "")) await countVisit(request.body);
    return reply.code(204).send();
  });

  // Each ad: how many came, and how far they got. `others` is everybody who
  // joined without one.
  app.get("/admin/ads", { preHandler: requireAdmin() }, async (request) => {
    const days = Math.min(Math.max(Math.trunc(Number(request.query.days)) || 30, 1), 365);
    const from = new Date(Date.now() - days * 86_400_000);

    const has = (more) =>
      sql`count(*) filter (where exists (select 1 from characters c where c.user_id = ${users.id} ${more}))::int`;
    const [visits, people] = await Promise.all([
      db
        .select({
          source: adVisits.source,
          campaign: adVisits.campaign,
          ad: adVisits.ad,
          visits: sql`sum(${adVisits.visits})::int`,
        })
        .from(adVisits)
        .where(gte(adVisits.day, from.toISOString().slice(0, 10)))
        .groupBy(adVisits.source, adVisits.campaign, adVisits.ad),
      db
        .select({
          source: signupSources.source,
          campaign: signupSources.campaign,
          ad: signupSources.ad,
          joined: sql`count(*)::int`,
          verified: sql`count(${users.emailVerifiedAt})::int`,
          made: has(sql``),
          published: has(sql`and c.is_public`),
        })
        .from(users)
        .leftJoin(signupSources, eq(signupSources.userId, users.id))
        .where(gte(users.createdAt, from))
        .groupBy(signupSources.source, signupSources.campaign, signupSources.ad),
    ]);

    const none = { visits: 0, joined: 0, verified: 0, made: 0, published: 0 };
    const rows = new Map();
    let others = { ...none };
    for (const row of [...visits, ...people]) {
      if (row.source === null) {
        others = { ...none, joined: row.joined, verified: row.verified, made: row.made, published: row.published };
        continue;
      }
      const key = JSON.stringify([row.source, row.campaign, row.ad]);
      rows.set(key, { ...none, ...rows.get(key), ...row });
    }
    const ads = [...rows.values()].sort((a, b) => b.joined - a.joined || b.visits - a.visits);
    return { days, ads, others };
  });
}
