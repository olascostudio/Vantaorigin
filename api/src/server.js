// Entry point. Applies any pending migrations, then listens. The same command
// runs on a laptop, on managed hosting and on a VPS.
import { buildApp } from "./app.js";
import { config, isProduction } from "./config.js";
import { migrate } from "./db/migrate.js";
import { endConnection } from "./db/client.js";
import { startKeepAwake } from "./keep-awake.js";
import { startCreatorEmails } from "./creator-emails.js";
import { startPremium } from "./premium.js";
import { startWeeklyReports } from "./weekly-reports.js";
import { sesState } from "./adapters/ses.js";

const ran = await migrate();
if (ran.length) console.log(`Applied migrations: ${ran.join(", ")}`);

const app = await buildApp();

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    await app.close();
    await endConnection();
    process.exit(0);
  });
}

await app.listen({ port: config.PORT, host: config.HOST });
console.log(`API listening on http://localhost:${config.PORT}`);

// Only where the host actually sleeps; locally there is nothing to keep up.
startKeepAwake({ url: config.API_PUBLIC_URL, enabled: isProduction });

// Picks up creators' emails a restart cut short. Does nothing while they are
// switched off.
startCreatorEmails(app.log);
startWeeklyReports(app.log);
startPremium(app.log);
if (sesState() === "incomplete") {
  console.warn(
    "[config] Amazon SES is half set up, so creators' emails are waiting. It needs " +
      "SES_ACCESS_KEY_ID, SES_SECRET_ACCESS_KEY and a valid SES_TOPIC_ARN together."
  );
}
