// Turning the Monday report off from the letter itself, with nobody signed in.
import { eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { weeklyReports } from "../db/schema.js";
import { SITE, page } from "./subscriptions.js";
import { stopWeeklyReports } from "./preferences.js";

const stopFor = async (token) => {
  const [row] = await db
    .select({ userId: weeklyReports.userId })
    .from(weeklyReports)
    .where(eq(weeklyReports.token, String(token || "").replace(/\0/g, "").trim()))
    .limit(1);
  if (row) await stopWeeklyReports(row.userId);
  return Boolean(row);
};

export default async function weeklyReportRoutes(app) {
  app.get("/weekly-reports/off", async (request, reply) => {
    const found = await stopFor(request.query.token);
    const settings = { text: "Email settings", url: `${SITE}/newsletter/preferences` };
    return reply
      .type("text/html; charset=utf-8")
      .send(
        found
          ? page("Weekly reports are off", "You can turn them back on in your email settings.", settings)
          : page("That link didn’t work", "Sign in and turn weekly reports off in your email settings.", settings)
      );
  });

  // The button a mail app draws. It posts a web form, which Fastify refuses
  // unless told how to read one, here and nowhere else.
  app.register(async (mail) => {
    mail.addContentTypeParser(
      "application/x-www-form-urlencoded",
      { parseAs: "string" },
      (request, body, done) => done(null, Object.fromEntries(new URLSearchParams(body)))
    );
    mail.post("/weekly-reports/off", async (request, reply) => {
      await stopFor(request.query.token || request.body?.token);
      return reply.code(204).send();
    });
  });
}
