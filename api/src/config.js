// Every value that can differ between a laptop, managed hosting and a VPS
// lives here and comes from the environment. Nothing else in the codebase
// reads process.env, so moving providers is an .env change.
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(8080),
  HOST: z.string().default("0.0.0.0"),

  // postgres://user:password@host:5432/database, the same shape locally,
  // on managed hosting and on a VPS.
  DATABASE_URL: z.string().min(1),

  // Where this API itself is reachable, used to build URLs for files served
  // by the API in local development.
  API_PUBLIC_URL: z.string().optional(),

  // Where the browser app runs, for cookies and CORS. Several are allowed,
  // comma separated.
  APP_ORIGIN: z.string().default("http://localhost:5173"),
  // Lets preview deployments through, e.g. ".vercel.app".
  //
  // A suffix on its own is not enough, and ALLOWED_ORIGIN_PREFIXES below is
  // required alongside it: ".vercel.app" is a public suffix, so matching on
  // it alone trusts every site anybody has ever deployed to Vercel. With
  // credentials on and SameSite=None, that is a working cross-site read of
  // a signed-in person's data.
  ALLOWED_ORIGIN_SUFFIXES: z.string().optional(),
  // What a preview host for THIS project starts with, e.g. "vantaorigin".
  // Narrows the suffix above to this project's own deployments.
  ALLOWED_ORIGIN_PREFIXES: z.string().optional(),
  COOKIE_DOMAIN: z.string().optional(),
  // The API and the front end sit on different domains in production, so the
  // session cookie has to be SameSite=None (which also forces Secure).
  // Locally they are both localhost, where "lax" is right.
  COOKIE_SAMESITE: z.enum(["lax", "none", "strict"]).default("lax"),

  // Storage: any S3-compatible service (Cloudflare R2 now, MinIO on a VPS).
  STORAGE_DRIVER: z.enum(["s3", "memory"]).default("memory"),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_URL: z.string().optional(), // CDN/base URL files are served from

  // Signing in with Google. Leave these out and that button simply says it
  // is not set up, rather than failing halfway through.
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // Email: Resend for now, SMTP or anything else later.
  EMAIL_DRIVER: z.enum(["resend", "console"]).default("console"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("VantaOrigin <noreply@vantaorigin.com>"),
  // Two streams on two subdomains, so a complaint about the newsletter never
  // slows a password reset. Both fall back to EMAIL_FROM, so this changes
  // nothing until the subdomains exist in DNS and are warmed.
  EMAIL_FROM_TRANSACTIONAL: z.string().optional(),
  EMAIL_FROM_MARKETING: z.string().optional(),
  // The welcome letter asks for a reply, so replies must reach a person.
  EMAIL_REPLY_TO: z.string().default("hello@vantaorigin.com"),
  // Defaults to the app itself, which serves /emails/banner.jpg.
  EMAIL_BANNER_URL: z.string().optional(),

  // Creators emailing their subscribers. While it is off, drafts work and
  // nothing leaves.
  // Anything that is not a yes is a no, and none of it stops the API starting.
  CREATOR_EMAILS: z
    .string()
    .default("off")
    .transform((value) => (/^(on|true|yes|1)$/i.test(value) ? "on" : "off")),
  // How many of those may leave in 24 hours, all creators together. Resend's
  // free plan is 100 a day for the whole site, and sign-in codes need room.
  CREATOR_EMAILS_A_DAY: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.number().int().min(0).default(40).catch(40)
  ),

  // The Monday report to creators. Goes only by Amazon, and shares the
  // daily number above. "off" stops it.
  WEEKLY_REPORTS: z
    .string()
    .default("on")
    .transform((value) => (/^(off|false|no|0)$/i.test(value.trim()) ? "off" : "on")),

  // Amazon SES, for creators' emails and the weekly report. All three or none: with one
  // missing they wait, and never fall back to Resend.
  SES_ACCESS_KEY_ID: z.string().default(""),
  SES_SECRET_ACCESS_KEY: z.string().default(""),
  // The topic Amazon reports bounces and spam to. It also says which region
  // to send from.
  SES_TOPIC_ARN: z.string().default(""),

  // Polar, which takes the money for Premium. Payments stay closed until the
  // token, both products and the webhook secret are all here.
  POLAR_ACCESS_TOKEN: z.string().default(""),
  POLAR_WEBHOOK_SECRET: z.string().default(""),
  POLAR_PRODUCT_MONTH: z.string().default(""),
  POLAR_PRODUCT_YEAR: z.string().default(""),
  // "sandbox" is pretend money. Refused in production, where a made-up card
  // would buy real Premium.
  POLAR_SERVER: z
    .string()
    .default("production")
    .transform((value) => (/^sandbox$/i.test(value.trim()) ? "sandbox" : "production")),

  // Who may open the admin dashboard, by email, comma separated. Kept in
  // the environment rather than a column, so granting or taking away access
  // needs neither a deploy nor a migration.
  ADMIN_EMAILS: z.string().default(""),

  // Where the public site lives. Every link a crawler is handed points here,
  // never at the API's own address.
  SITE_URL: z.string().default("https://www.vantaorigin.com"),

  // Proves to Bing, Yandex and Seznam that we own the site, so a published
  // character can be handed to them at once. The same value has to sit in a
  // file at the site root; without it the pings are simply skipped.
  INDEXNOW_KEY: z.string().default("2b65c57d946548f247cf5236c4dcf43c"),

  // Proves a webhook really came from the sender. Taken from the webhook's
  // own page in the Resend dashboard, one secret per endpoint.
  //
  // Empty by default and that is not a quiet fallback: with no secret the
  // endpoint refuses every request rather than trusting unsigned ones. A
  // webhook nobody can forge is the entire reason it may write to the
  // suppression list, and an endpoint that accepts anything is a way for a
  // stranger to stop your mail reaching whoever they name.
  RESEND_WEBHOOK_SECRET: z.string().default(""),

  SESSION_TTL_DAYS: z.coerce.number().default(30),
});

// Values typed into a hosting dashboard often arrive wrapped in quotes or
// with stray spaces. Clean them before anything else reads them.
//
// They also arrive, now and then, as the example from the instructions:
// "<the client id>", "<account-id>". A setting like that is worse than a
// missing one, because everything carries on as though it were real and the
// failure surfaces somewhere else entirely: Google answering "invalid
// client", a storage endpoint refusing to parse. Anything still wearing
// angle brackets is treated as not set, and said so out loud.
export const placeholders = [];

const clean = (value) => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim().replace(/^["']|["']$/g, "");
  return trimmed;
};

export const looksLikePlaceholder = (value) =>
  typeof value === "string" && /^<.*>$/.test(value.trim());

const cleaned = Object.fromEntries(
  Object.entries(process.env)
    .map(([key, value]) => [key, clean(value)])
    .filter(([key, value]) => {
      if (!looksLikePlaceholder(value)) return true;
      placeholders.push(key);
      return false; // as good as unset, and the warning below says why
    })
);

const parsed = schema.safeParse(cleaned);

if (!parsed.success) {
  const missing = parsed.error.issues.map((issue) => `  ${issue.path.join(".")}: ${issue.message}`);
  throw new Error(`Bad configuration:\n${missing.join("\n")}`);
}

export const config = parsed.data;
export const isProduction = config.NODE_ENV === "production";

// Settings that are optional to the schema and not optional in practice.
//
// These have defaults so that a laptop and the test suite can run without
// them, which is right. In production the default is a silent failure, and
// RESEND_WEBHOOK_SECRET is the one that proved it: unset, the webhook route
// refuses every event, correctly, because it has no way to tell a real one
// from a forgery. Resend retries, keeps getting 401, and after ten days
// disables the endpoint. Not one line in our own logs said so. The first we
// heard was Resend's email telling us it had stopped.
//
// Warned about here rather than fatally, because the rest of the service is
// fine and refusing to boot over a webhook is a worse outage than the one it
// prevents. Said at import, which is before anything else can throw.
export const SILENTLY_IMPORTANT = [
  [
    "RESEND_WEBHOOK_SECRET",
    "the Resend webhook refuses every event, so bounces and complaints go unrecorded and the suppression list stops growing",
  ],
  [
    "API_PUBLIC_URL",
    "keep-awake cannot knock on our own door so the host will sleep the service, and we cannot build an unsubscribe link, which stops the newsletter from going out at all",
  ],
];

export const missingInProduction = () =>
  isProduction ? SILENTLY_IMPORTANT.filter(([name]) => !config[name]) : [];

for (const [name, consequence] of missingInProduction()) {
  console.warn(`[config] ${name} is not set: ${consequence}.`);
}

// Set rather than unset, and wrong.
//
// EMAIL_DRIVER defaults to "console", which prints mail to the terminal
// instead of sending it. In production that is not a degraded service: no
// verification, no password reset, no order confirmation and no payout
// confirmation ever leaves the building, while every route answers as
// though it did. render.yaml sets it, so the intended deploy is fine; any
// other one inherits the default and looks healthy.
//
// Said separately from the list above because that list asks whether a
// value is missing, and this one is present and wrong. Warned rather than
// fatal, for the same reason given there: the routes that hand out dev
// codes and confirm links now refuse in production whatever this says, so
// a missed warning no longer costs the guarantee, only the mail.
// Reads config rather than the isProduction const above, so a test can
// ask the question without pretending to be a production boot. The gates
// in routes/payouts.js and routes/auth.js that this backs up read config
// the same way, for the same reason.
export const consoleEmailInProduction = () =>
  config.NODE_ENV === "production" && config.EMAIL_DRIVER === "console";

if (consoleEmailInProduction()) {
  console.warn(
    "[config] EMAIL_DRIVER is \"console\" in production: no email is being sent, " +
      "it is only printed to this log. Set EMAIL_DRIVER=resend."
  );
}

// Said, as opposed to assumed.
//
// NODE_ENV has a default of "development" at the top of this file, which
// is right for a laptop and is an assumption on a host that was handed
// everything except this one line. Read at call time rather than once at
// import so a test can ask the question both ways.
export const nodeEnvWasSet = () =>
  typeof process.env.NODE_ENV === "string" && process.env.NODE_ENV.trim() !== "";

// May a response carry a development-only value: the sign-in code in
// routes/auth.js, the payout confirm link in routes/payouts.js.
//
// Those two gates used to read "EMAIL_DRIVER is console AND NODE_ENV is
// not production", which reads as careful and is not: with NODE_ENV unset
// the default above makes it "development", so a deployment given a
// database and nothing else answered "not production" and handed both
// values straight back to whoever asked. The comment in payouts.js said
// one missing variable should not be able to do that, while the gate
// itself rested on a variable being present.
//
// So all three of these are positive statements somebody made, and an
// unset variable states nothing, which means no.
export const devValuesAllowed = () =>
  nodeEnvWasSet() && config.NODE_ENV !== "production" && config.EMAIL_DRIVER === "console";

// Worth a line at boot either way: on a host it explains why sign-in codes
// and confirm links are being withheld, and on a laptop it explains why
// they are not appearing.
if (!nodeEnvWasSet()) {
  console.warn(
    `[config] NODE_ENV is not set, so "${config.NODE_ENV}" is being assumed. ` +
      "Sign-in codes and payout confirm links are withheld from responses " +
      "until it is set, because an unset variable cannot vouch for a machine."
  );
}
