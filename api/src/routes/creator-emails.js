// A creator's emails to their subscribers.
//
// Like the rest of the creator dashboard, everything is keyed to the signed
// in account. An email id that belongs to somebody else is answered exactly
// like one that does not exist.
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { config } from "../config.js";
import { db } from "../db/client.js";
import { characters, creatorEmails, highlights } from "../db/schema.js";
import { verified } from "../auth/auth.js";
import { exploreLink } from "../explore-link.js";
import { cleanMessage, ourPicture } from "../creator-html.js";
import {
  deliverWaiting,
  highlightCard,
  publicCharacter,
  queue,
  refuse,
  sendTest,
  standing,
  theirHighlight,
} from "../creator-emails.js";
import { requireCreatorTerms } from "./creator-dashboard.js";
import { nameOf } from "./subscriptions.js";

const LONGEST_MESSAGE = 60_000;
const MOST_DRAFTS = 50;
const SHOWN = 100;

const writing = z.object({
  subject: z.string().max(120, "Keep the subject under 120 characters.").default(""),
  body: z.string().max(LONGEST_MESSAGE, "That message is too long.").default(""),
  characterId: z.string().uuid().nullish(),
  highlightId: z.string().uuid().nullish(),
  button: z.object({ text: z.string().trim().min(1).max(40), url: z.string() }).nullish(),
});

const guard = { preHandler: [verified(), requireCreatorTerms] };
const SEND_LIMIT =
  config.NODE_ENV === "test" ? {} : { config: { rateLimit: { max: 10, timeWindow: "10 minutes" } } };

const theirs = (request) => {
  const id = z.string().uuid().safeParse(request.params.id);
  if (!id.success) throw refuse(404, "That email doesn’t exist.");
  return and(eq(creatorEmails.id, id.data), eq(creatorEmails.creatorId, request.user.id));
};

const find = async (request) => {
  const [row] = await db.select().from(creatorEmails).where(theirs(request)).limit(1);
  if (!row) throw refuse(404, "That email doesn’t exist.");
  return row;
};

// What arrives from the editor, as it may be stored.
const cleaned = async (request) => {
  const asked = writing.parse(request.body ?? {});

  const { html, strangers } = cleanMessage(asked.body, request.user.id);
  if (strangers) {
    throw refuse(400, "A picture in your message is on another site. Take it out and upload it here.");
  }

  const url = asked.button ? exploreLink(asked.button.url) : null;
  if (asked.button && !url) throw refuse(400, "The button needs a full link that starts with https://");

  if (asked.characterId && !(await publicCharacter(request.user.id, asked.characterId))) {
    throw refuse(400, "That character isn’t public. Choose another one.");
  }

  if (asked.highlightId && !(await theirHighlight(request.user, asked.highlightId))) {
    throw refuse(400, "That highlight isn’t on your page anymore. Choose another one.");
  }

  return {
    subject: asked.subject.replace(/\s+/g, " ").trim(),
    body: html,
    characterId: asked.characterId ?? null,
    highlightId: asked.highlightId ?? null,
    buttonText: url ? asked.button.text : null,
    buttonUrl: url,
    updatedAt: new Date(),
  };
};

const cardOf = (one) => (one ? { ...one, imageUrl: ourPicture(one.imageUrl) } : null);

export default async function creatorEmailRoutes(app) {
  app.get("/me/creator/emails", guard, async (request) => {
    const [now, rows, mine, posts] = await Promise.all([
      standing(request.user.id),
      db
        .select()
        .from(creatorEmails)
        .where(eq(creatorEmails.creatorId, request.user.id))
        .orderBy(desc(creatorEmails.updatedAt))
        .limit(SHOWN),
      db
        .select({ id: characters.id, name: characters.name, imageUrl: characters.coverUrl })
        .from(characters)
        .where(and(eq(characters.userId, request.user.id), eq(characters.isPublic, true)))
        .orderBy(desc(characters.createdAt)),
      db
        .select()
        .from(highlights)
        .where(eq(highlights.userId, request.user.id))
        .orderBy(desc(highlights.createdAt)),
    ]);
    const cards = posts.map((post) => highlightCard(request.user, post));

    return {
      ...now,
      creator: { name: nameOf(request.user), avatarUrl: ourPicture(request.user.avatarUrl) },
      characters: mine.map(cardOf),
      highlights: cards,
      emails: rows.map((row) => ({
        id: row.id,
        status: row.status,
        subject: row.subject,
        body: row.body,
        character:
          row.status === "draft"
            ? cardOf(mine.find((one) => one.id === row.characterId))
            : row.characterCard,
        highlight:
          row.status === "draft"
            ? cards.find((one) => one.id === row.highlightId) ?? null
            : row.highlightCard,
        button: row.buttonUrl ? { text: row.buttonText, url: row.buttonUrl } : null,
        updatedAt: row.updatedAt,
        sentAt: row.sentAt,
        count: row.status === "sent" ? row.sentCount : row.recipientCount,
      })),
    };
  });

  app.post("/me/creator/emails", guard, async (request, reply) => {
    const values = await cleaned(request);
    const drafts = await db
      .select({ id: creatorEmails.id })
      .from(creatorEmails)
      .where(and(eq(creatorEmails.creatorId, request.user.id), eq(creatorEmails.status, "draft")))
      .limit(MOST_DRAFTS);
    if (drafts.length >= MOST_DRAFTS) {
      throw refuse(409, `You have ${MOST_DRAFTS} drafts. Delete one to start another.`);
    }

    const [row] = await db
      .insert(creatorEmails)
      .values({ creatorId: request.user.id, ...values })
      .returning();
    return reply.code(201).send({ id: row.id, body: row.body });
  });

  app.patch("/me/creator/emails/:id", guard, async (request) => {
    await find(request);
    const values = await cleaned(request);
    // Asked in the update itself, so an email that starts going out in the
    // meantime is not changed halfway through.
    const [row] = await db
      .update(creatorEmails)
      .set(values)
      .where(and(theirs(request), eq(creatorEmails.status, "draft")))
      .returning();
    if (!row) throw refuse(409, "This one has already been sent.");
    return { id: row.id, body: row.body };
  });

  app.delete("/me/creator/emails/:id", guard, async (request) => {
    await find(request);
    const [gone] = await db
      .delete(creatorEmails)
      .where(and(theirs(request), eq(creatorEmails.status, "draft")))
      .returning({ id: creatorEmails.id });
    if (!gone) throw refuse(409, "This one has already been sent.");
    return { ok: true };
  });

  app.post("/me/creator/emails/:id/test", { ...guard, ...SEND_LIMIT }, async (request) => {
    const row = await find(request);
    try {
      await sendTest(request.user, row);
    } catch (error) {
      if (error.statusCode) throw error;
      request.log.error({ err: error }, "creator email test failed");
      throw refuse(422, "That test copy didn’t go out. Try again.");
    }
    return { ok: true };
  });

  app.post("/me/creator/emails/:id/send", { ...guard, ...SEND_LIMIT }, async (request) => {
    const { id } = await find(request);
    const { count } = await queue(request.user, id);
    // Answered now. The copies go out behind it.
    deliverWaiting(request.log).catch((err) => request.log.error({ err }, "creator emails failed"));
    return { count };
  });
}
