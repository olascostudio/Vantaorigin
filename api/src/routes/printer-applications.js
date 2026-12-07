// A print shop asking to work with us, and somebody here deciding.
//
// The submit route is public and unauthenticated, because the shop has no
// account yet: that is the whole reason this exists. Until now the only
// way in was an invitation, so a shop that found us on its own had nowhere
// to knock, and we had no record that it had tried.
//
// Approving one does not make anybody a printer. It creates the shop and
// an invitation, and the invitation is the door that already existed: the
// applicant still accepts the agreement through that link before they can
// see a job or a buyer's address. Nothing here shortcuts that, because the
// agreement is what makes it lawful to hand them somebody's home address.
import { and, desc, eq, sql } from "drizzle-orm";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

import { db } from "../db/client.js";
import {
  bookFormats,
  printerApplications,
  printerCosts,
  printerInvites,
  printers,
} from "../db/schema.js";
import { requireAdmin } from "./admin.js";
import { AGREEMENT_VERSION } from "../distribution/print-agreement.js";
import { costsFor } from "../distribution/application-costs.js";
import { config } from "../config.js";
import { tellPrinterNo, tellPrinterTheyAreIn } from "../emails/order-mail.js";

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

const INVITE_DAYS = 14;
const MOST = 200;
const PROSE = 2000;

// Our own catalogue. An application can only tick what we actually sell,
// so a shop cannot invent a trim size nobody else quoted.
const FORMATS = ["a5", "a4", "comic", "trade", "digest", "mag", "letter", "square"];

const digits = (value) => String(value ?? "").replace(/\D/g, "");

// Naira as the form types it, kobo as everything else here stores it.
// A float would eventually lose a kobo, and these are prices we pay.
const toMinor = (value) => {
  const whole = Number(digits(value));
  return Number.isFinite(whole) ? whole * 100 : null;
};

const body = z
  .object({
    tradingName: z.string().trim().min(1).max(MOST),
    phone: z.string().trim().min(1).max(40),
    email: z.string().trim().email().max(MOST),
    street: z.string().trim().min(1).max(MOST),
    area: z.string().trim().max(MOST).optional().default(""),
    city: z.string().trim().min(1).max(MOST),
    country: z.string().trim().max(MOST).optional().default("Nigeria"),
    askFor: z.string().trim().max(MOST).optional().default(""),

    kind: z.enum(["person", "company"]),
    fullName: z.string().trim().max(MOST).optional().default(""),
    nin: z.string().trim().max(40).optional().default(""),
    companyName: z.string().trim().max(MOST).optional().default(""),
    rcNumber: z.string().trim().max(MOST).optional().default(""),
    tin: z.string().trim().max(MOST).optional().default(""),
    vat: z.string().trim().max(MOST).optional().default(""),

    presses: z.string().trim().min(1).max(PROSE),
    finishing: z.string().trim().max(PROSE).optional().default(""),
    shopNote: z.string().trim().max(PROSE).optional().default(""),

    formats: z.array(z.enum(FORMATS)).min(1).max(FORMATS.length),
    minPages: z.coerce.number().int().min(1).max(9999),
    maxPages: z.coerce.number().int().min(1).max(9999),
    paper: z.string().trim().max(PROSE).optional().default(""),
    turnaround: z.coerce.number().int().min(1).max(99),
    workingDays: z.string().trim().max(MOST).optional().default(""),

    mono: z.coerce.number().int().min(1).max(9_999_999),
    colour: z.coerce.number().int().min(1).max(9_999_999),
    saddle: z.coerce.number().int().min(1).max(9_999_999),
    perfect: z.coerce.number().int().min(1).max(9_999_999),
    pack: z.coerce.number().int().min(1).max(9_999_999),
    included: z.string().trim().max(PROSE).optional().default(""),
  })
  .superRefine((value, ctx) => {
    const say = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
    if (value.kind === "person") {
      if (!value.fullName) say("fullName", "Your full name, as your bank has it.");
      if (digits(value.nin).length !== 11)
        say("nin", `A NIN is 11 digits. Yours has ${digits(value.nin).length}.`);
    } else {
      if (!value.companyName) say("companyName", "The name exactly as the certificate reads.");
      if (!value.rcNumber) say("rcNumber", "The registration number on the certificate.");
    }
    if (value.maxPages < value.minPages)
      say("maxPages", "The most pages cannot be fewer than the fewest.");
  });

// Which of our countries this is. The form offers names; the rest of the
// system speaks in codes.
const CODES = {
  Nigeria: "NG",
  Ghana: "GH",
  Kenya: "KE",
  "South Africa": "ZA",
  "United Kingdom": "GB",
};

// What an admin sees in the queue. The NIN never leaves the database: a
// reviewer is deciding whether this is a real shop, and nobody needs
// somebody's national identification number on screen to do that.
const asRow = (row) => ({
  id: row.id,
  status: row.status,
  tradingName: row.tradingName,
  email: row.email,
  phone: row.phone,
  where: [row.area, row.city].filter(Boolean).join(", "),
  countryCode: row.countryCode,
  kind: row.kind,
  who: row.kind === "person" ? row.fullName : row.companyName,
  registration: row.kind === "person" ? null : row.rcNumber,
  // Said rather than shown: enough for a reviewer to know it was given.
  identified: row.kind === "person" ? Boolean(row.nin) : Boolean(row.rcNumber),
  formats: row.formats,
  pages: { from: row.minPages, to: row.maxPages },
  turnaroundDays: row.turnaroundDays,
  prices: {
    monoMinor: row.priceMonoMinor,
    colourMinor: row.priceColourMinor,
    saddleMinor: row.priceSaddleMinor,
    perfectMinor: row.pricePerfectMinor,
    packMinor: row.pricePackMinor,
  },
  presses: row.presses,
  finishing: row.finishing,
  paper: row.paper,
  workingDays: row.workingDays,
  included: row.included,
  shopNote: row.shopNote,
  street: row.street,
  askFor: row.askFor,
  appliedAt: row.createdAt,
  decidedAt: row.decidedAt,
  decisionNote: row.decisionNote,
  printerId: row.printerId,
});

export default async function printerApplicationRoutes(app) {
  // ---- applying ----

  app.post(
    "/printer-applications",
    // Public and unauthenticated, so the only thing between us and a
    // flooded queue is this. Stood down under test, where a suite that
    // can only apply five times is a suite that tests three things.
    config.NODE_ENV === "test"
      ? {}
      : { config: { rateLimit: { max: 3, timeWindow: "1 hour" } } },
    async (request, reply) => {
      const parsed = body.safeParse(request.body ?? {});
      if (!parsed.success) {
        const first = parsed.error.issues[0];
        return reply.code(400).send({ error: first.message, field: first.path[0] });
      }
      const given = parsed.data;

      // A shop that fills the form twice is a shop that was not sure it
      // went through, not two shops. Say so plainly rather than letting
      // the unique index throw.
      const [already] = await db
        .select({ id: printerApplications.id })
        .from(printerApplications)
        .where(
          and(
            eq(printerApplications.status, "waiting"),
            sql`lower(${printerApplications.email}) = lower(${given.email})`
          )
        )
        .limit(1);
      if (already) {
        return reply.code(409).send({
          error: "We already have an application from that address. We will be in touch.",
        });
      }

      const [made] = await db
        .insert(printerApplications)
        .values({
          tradingName: given.tradingName,
          phone: given.phone,
          email: given.email,
          street: given.street,
          area: given.area,
          city: given.city,
          countryCode: CODES[given.country] ?? "NG",
          askFor: given.askFor,

          kind: given.kind,
          fullName: given.kind === "person" ? given.fullName : "",
          nin: given.kind === "person" ? digits(given.nin) : "",
          companyName: given.kind === "company" ? given.companyName : "",
          rcNumber: given.kind === "company" ? given.rcNumber : "",
          tin: given.kind === "company" ? given.tin : "",
          vat: given.kind === "company" ? given.vat : "",

          presses: given.presses,
          finishing: given.finishing,
          shopNote: given.shopNote,

          formats: given.formats,
          minPages: given.minPages,
          maxPages: given.maxPages,
          paper: given.paper,
          turnaroundDays: given.turnaround,
          workingDays: given.workingDays,

          priceMonoMinor: toMinor(given.mono),
          priceColourMinor: toMinor(given.colour),
          priceSaddleMinor: toMinor(given.saddle),
          pricePerfectMinor: toMinor(given.perfect),
          pricePackMinor: toMinor(given.pack),
          included: given.included,
        })
        .returning();

      // The applicant gets back what we have and nothing about the queue:
      // how many are waiting, or how long it takes, is not theirs.
      return reply.code(201).send({
        sent: {
          id: made.id,
          tradingName: made.tradingName,
          email: made.email,
          formats: made.formats,
          appliedAt: made.createdAt,
        },
      });
    }
  );

  // ---- deciding ----

  app.get("/admin/printer-applications", { preHandler: requireAdmin() }, async (request) => {
    const status = z
      .enum(["waiting", "approved", "declined", "all"])
      .safeParse(request.query?.status);
    const only = status.success ? status.data : "waiting";

    const rows = await db
      .select()
      .from(printerApplications)
      .where(only === "all" ? undefined : eq(printerApplications.status, only))
      .orderBy(desc(printerApplications.createdAt))
      .limit(200);

    return { applications: rows.map(asRow) };
  });

  app.post(
    "/admin/printer-applications/:id/decide",
    { preHandler: requireAdmin() },
    async (request, reply) => {
      const parsed = z
        .object({
          decision: z.enum(["approved", "declined"]),
          note: z.string().trim().max(PROSE).optional().default(""),
        })
        .safeParse(request.body ?? {});
      if (!parsed.success) return reply.code(400).send({ error: "Approve it or decline it." });

      const [found] = await db
        .select()
        .from(printerApplications)
        .where(eq(printerApplications.id, request.params.id))
        .limit(1);
      if (!found) return reply.code(404).send({ error: "No such application" });

      // Deciding twice is almost always a double click or a second tab,
      // and the second one would make a second shop.
      if (found.status !== "waiting") {
        return reply
          .code(409)
          .send({ error: `That application was already ${found.status}.` });
      }

      const now = new Date();

      // Claim it before acting on it.
      //
      // The check above reads a row and the writes below create a company
      // and an invitation. Two clicks landing together both passed that
      // check and both went on to make a shop, because nothing held the
      // row in between. PGlite runs requests one after another so it never
      // showed up in a test, and real Postgres does not.
      //
      // Whoever moves the status off "waiting" is the one that proceeds.
      // Everybody else is told what it already is, read fresh rather than
      // from the stale copy above.
      const claimed = await db
        .update(printerApplications)
        .set({
          status: parsed.data.decision,
          decidedAt: now,
          decidedBy: request.user.id,
          decisionNote: parsed.data.note,
        })
        .where(
          and(
            eq(printerApplications.id, found.id),
            eq(printerApplications.status, "waiting")
          )
        )
        .returning({ id: printerApplications.id });

      if (!claimed.length) {
        const [already] = await db
          .select({ status: printerApplications.status })
          .from(printerApplications)
          .where(eq(printerApplications.id, found.id))
          .limit(1);
        return reply
          .code(409)
          .send({ error: `That application was already ${already?.status ?? "decided"}.` });
      }

      if (parsed.data.decision === "declined") {
        // The note the admin typed is the reason, when they typed one. A
        // shop that applied and heard nothing back is the complaint this
        // answers.
        await tellPrinterNo(app, { application: found, reason: parsed.data.note });
        return { decided: "declined" };
      }

      // Approved: the shop, and the invitation that is the real door.
      //
      // If any of it throws, what was made is taken back out and the claim
      // is undone, so somebody can try again and get one shop rather than
      // a second one. An application stuck at "approved" with no shop
      // behind it is a dead end nobody would notice; back at "waiting" it
      // is simply still waiting, which is true.
      //
      // The first version of this put the claim back and left the shop
      // standing. A retry then made a second shop, which is the exact bug
      // the claim was added to prevent, arrived at the long way round.
      let shop;
      let token;
      let costs = { bands: [], skipped: [] };
      try {
        [shop] = await db
          .insert(printers)
          .values({
            name: found.tradingName,
            countryCode: found.countryCode,
            contactEmail: found.email,
            contactPhone: found.phone,
            notes: `From application ${found.id}`,
          })
          .returning();

        token = newToken();
        await db.insert(printerInvites).values({
          printerId: shop.id,
          email: found.email,
          tokenHash: sha256(token),
          agreementVersion: AGREEMENT_VERSION,
          expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
        });

        // What it costs this shop to print, which is the difference between
        // a shop that exists and a shop that can be given work.
        //
        // Until this was here, approving made a company and a login and
        // nothing else. printer_costs is the table the pricing engine reads
        // to decide which shop prices an order, so a shop with no rows in it
        // could sign in, accept the agreement, and then sit looking at an
        // empty screen for ever. The prices have been sitting on the
        // application the whole time, in minor units, quoted by the shop
        // itself.
        //
        // Formats the shop ticked that we cannot use are not an error: they
        // come back in the response so the admin is told why six ticks
        // became two bands.
        costs = costsFor({
          application: found,
          formats: await db.select().from(bookFormats),
        });

        // No quotedAt. That date belongs to a real quote and to nothing
        // else, and these arrive as placeholders for somebody to confirm;
        // a row saying both at once is the one question this table exists
        // to answer. The costs screen stamps it when it confirms the band.
        if (costs.bands.length) {
          await db
            .insert(printerCosts)
            .values(costs.bands.map((band) => ({ ...band, printerId: shop.id })));
        }

        // Inside the try as well, so a failure here is cleaned up like any
        // other rather than leaving a shop and an invitation with nothing
        // pointing at them.
        await db
          .update(printerApplications)
          .set({ printerId: shop.id })
          .where(eq(printerApplications.id, found.id));
      } catch (error) {
        // Newest first, and each step guarded on its own: a failure while
        // clearing up must not replace the error that caused it, which is
        // the one worth reading.
        //
        // There are no foreign keys from these tables back to printers, so
        // each one has to go by hand. They are deleted by printer rather
        // than by id because the ids are only known when that insert is the
        // one that succeeded.
        //
        // The cost bands matter most here. A band left behind does not sit
        // quietly: bandFor gives ties to the dearest band, so a stray row
        // from a half-made shop would go on raising the floor under every
        // book of that format.
        try {
          if (shop?.id) {
            await db.delete(printerCosts).where(eq(printerCosts.printerId, shop.id));
            await db.delete(printerInvites).where(eq(printerInvites.printerId, shop.id));
            await db.delete(printers).where(eq(printers.id, shop.id));
          }
        } catch (sweeping) {
          request.log.error(
            { err: sweeping, applicationId: found.id, printerId: shop?.id },
            "approval failed and the shop it made could not be removed"
          );
        }

        try {
          await db
            .update(printerApplications)
            .set({ status: "waiting", decidedAt: null, decidedBy: null, decisionNote: "" })
            .where(eq(printerApplications.id, found.id));
        } catch (sweeping) {
          request.log.error(
            { err: sweeping, applicationId: found.id },
            "approval failed and the application could not be put back to waiting"
          );
        }

        throw error;
      }

      // Outside the try, and after the rollback path above: a bounced letter
      // must not undo a real approval. tellPrinterTheyAreIn never throws.
      //
      // The token is readable here and nowhere else afterwards, since only
      // its hash is stored. The response still carries it as well, for an
      // admin who needs to pass it on by hand.
      await tellPrinterTheyAreIn(app, { application: found, token, days: INVITE_DAYS });

      return {
        decided: "approved",
        printer: { id: shop.id, name: shop.name },
        email: found.email,
        // What is waiting to be confirmed, and what did not get that far.
        //
        // The admin approved a shop that ticked several formats, and the
        // bands below are filled in but switched off, so they need telling
        // both things: that there is a step left, and why six ticks became
        // two bands.
        costs: {
          made: costs.bands.map((band) => ({
            formatSlug: band.formatSlug,
            unitCostMinor: band.unitCostMinor,
            perPageMinor: band.perPageMinor,
            packagingMinor: band.packagingMinor,
          })),
          skipped: costs.skipped,
        },
        // Returned once, here, exactly as the hand-made invite does. We
        // keep only the hash, so this is the only moment the link is
        // readable: if it is lost, withdraw the invite and send another.
        token,
      };
    }
  );
}
