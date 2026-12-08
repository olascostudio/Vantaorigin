// Orders, for whoever runs this, and the one thing only they can do.
//
// Nothing charges a card yet. checkout.js writes the order, freezes every
// figure on it, and leaves it at pending_payment for a provider that is not
// connected. Until now nothing anywhere moved it off that, so every order
// ever placed sat there: the print shop could see the job in its queue and
// got a 409 trying to start it, nothing shipped, and the creator's
// "awaiting fulfilment" never counted anything. The chain stopped one step
// after the reader pressed buy.
//
// So this records a payment that arrived some other way, which for a
// Nigerian shop mostly means a transfer into the bank. It is not a
// workaround for the provider: a transfer still has to be recorded by hand
// the day one is connected, because the money did not come through it.
//
// What it does not do is take payment details, hold a card, or decide an
// amount. The amount was decided when the order was written. This says the
// money arrived, who says so, and what reference says it did.
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { db } from "../db/client.js";
import { orderEvents, orderItems, orders, printers } from "../db/schema.js";
import { requireAdmin } from "./admin.js";
import { tellBuyerWeArePaid, tellPrinterAboutJob } from "../emails/order-mail.js";

const LIST_LIMIT = 100;

// Exactly what 0038 allows in the column. A free string here meant anything
// off this list reached Postgres, broke the CHECK, and came back as a 500
// saying nothing. The select on the screen only ever offers these four, but
// the screen is not the contract.
const PROVIDERS = ["bank_transfer", "cash", "paystack", "stripe"];

// A NUL byte survives trim and a length check, and Postgres refuses the
// byte itself, so a bad reference became a 500 rather than a refusal.
const noControlCharacters = (text) => !/[\u0000-\u001f\u007f]/.test(text);

// What an order is, in words. The raw status is a column name, not
// something to show somebody: "in_production" is not a thing a person says.
const SAYS = {
  pending_payment: "still waiting for payment",
  paid: "already paid for",
  in_production: "already being printed",
  shipped: "already on its way",
  delivered: "already delivered",
  completed: "already completed",
  cancelled: "cancelled",
  refunded: "refunded",
  returned: "returned",
  disputed: "disputed",
};

// The order as the admin screen needs it: the figures already on the row,
// plus what was bought. No status token, ever: that is the buyer's key to
// their own order and has no business on an admin screen.
const forAdmin = (order, items) => ({
  publicId: order.publicId,
  status: order.status,
  countryCode: order.countryCode,
  currency: order.currency,
  buyerName: order.buyerName,
  buyerEmail: order.buyerEmail,
  address: order.address,
  retailMinor: order.retailMinor,
  deliveryMinor: order.deliveryMinor,
  totalMinor: order.totalMinor,
  printerCostMinor: order.printerCostMinor,
  platformFeeMinor: order.platformFeeMinor,
  printerId: order.printerId,
  paymentProvider: order.paymentProvider,
  providerReference: order.providerReference,
  courier: order.courier,
  trackingNumber: order.trackingNumber,
  createdAt: order.createdAt,
  updatedAt: order.updatedAt,
  items: items.map((item) => ({
    title: item.title,
    quantity: item.quantity,
    bookId: item.bookId,
  })),
});

export default async function orderAdminRoutes(app) {
  app.get("/admin/orders", { preHandler: requireAdmin() }, async (request) => {
    // Read apart, not together. One safeParse over both fields meant a
    // limit that failed validation threw the status away with it and handed
    // back every order in the system: "?status=paid&limit=abc" returned the
    // cancelled and refunded ones too. A filter that cannot be read must
    // narrow or refuse. It must never widen.
    const query = request.query ?? {};
    const askedStatus = z.string().trim().max(40).optional().safeParse(query.status);
    const askedLimit = z.coerce
      .number()
      .int()
      .min(1)
      .max(LIST_LIMIT)
      .optional()
      .safeParse(query.limit);

    // Counted before anything else, and never from the filtered list,
    // because the number worth seeing is how many are waiting whatever is
    // on screen. Counting it after an early return meant every filter that
    // happened to be empty reported nothing waiting, so an admin pressing
    // "On its way" on day one was told nothing was waiting for payment
    // while three orders were.
    const waiting = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.status, "pending_payment"));

    // A status nobody uses is an empty list rather than an error: this is a
    // filter on a screen, and the screen should not be able to break it.
    // One that cannot be parsed at all is the same answer, for the same
    // reason, and crucially not "everything".
    if (!askedStatus.success) return { orders: [], waitingForPayment: waiting.length };

    const status = askedStatus.data;
    const limit = askedLimit.success ? askedLimit.data ?? LIST_LIMIT : LIST_LIMIT;

    const rows = await db
      .select()
      .from(orders)
      .where(status && status !== "all" ? eq(orders.status, status) : undefined)
      .orderBy(desc(orders.createdAt))
      .limit(limit);

    if (!rows.length) return { orders: [], waitingForPayment: waiting.length };

    const items = await db
      .select()
      .from(orderItems)
      .where(
        inArray(
          orderItems.orderId,
          rows.map((row) => row.id)
        )
      );

    const byOrder = new Map();
    for (const item of items) {
      byOrder.set(item.orderId, [...(byOrder.get(item.orderId) ?? []), item]);
    }

    return {
      orders: rows.map((row) => forAdmin(row, byOrder.get(row.id) ?? [])),
      waitingForPayment: waiting.length,
    };
  });

  app.post("/admin/orders/:publicId/payment", { preHandler: requireAdmin() }, async (request, reply) => {
    const body = z
      .object({
        // What proves it arrived. A transfer has one, and an order marked
        // paid with nothing to point at is a claim rather than a record.
        reference: z.string().trim().min(1).max(120).refine(noControlCharacters),
        // How it arrived. Named rather than assumed, because the day a
        // provider is connected this column tells the two apart. Held to
        // the four the column allows, so a fifth is refused here with a
        // reason instead of further down with none.
        provider: z
          .preprocess((given) => (typeof given === "string" ? given.trim() : given), z.enum(PROVIDERS))
          .optional(),
        note: z.string().trim().max(500).refine(noControlCharacters).optional(),
      })
      .safeParse(request.body ?? {});

    if (!body.success) {
      const bad = body.error.issues[0];
      return reply.code(400).send({
        error:
          bad?.path?.[0] === "provider"
            ? `We do not record payments as "${String(request.body?.provider ?? "").slice(0, 40)}". Choose how it arrived.`
            : "Recording a payment needs the reference it arrived with.",
      });
    }

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.publicId, request.params.publicId))
      .limit(1);

    if (!order) return reply.code(404).send({ error: "No such order" });

    // Claimed, not read and then written. Two people on the same order, or
    // one person pressing twice, must not produce two payments against it:
    // the second finds nothing left at pending_payment and is told what
    // actually happened rather than quietly writing over the first.
    const [paid] = await db
      .update(orders)
      .set({
        status: "paid",
        paymentProvider: body.data.provider ?? "bank_transfer",
        providerReference: body.data.reference,
        updatedAt: new Date(),
      })
      .where(and(eq(orders.id, order.id), eq(orders.status, "pending_payment")))
      .returning();

    if (!paid) {
      // Read again rather than reported from the row above. That one was
      // fetched before the claim and is stale by the time the claim loses,
      // so saying what it held would tell a genuine concurrent loser "this
      // order is already pending_payment", which is both wrong and absurd.
      const [now] = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1);
      const state = now?.status ?? order.status;

      return reply.code(409).send({
        error:
          state === "cancelled"
            ? "This order was cancelled, so a payment against it needs looking at rather than recording."
            : state === "pending_payment"
              ? "Somebody recorded a payment against this order a moment ago. Open it again to see what was recorded."
              : `This order is ${SAYS[state] ?? state}, so there is no payment left to record against it.`,
      });
    }

    await db.insert(orderEvents).values({
      orderId: paid.id,
      status: "paid",
      // The reference belongs in the trail, not only in the column, so that
      // correcting the column later does not erase what was first recorded.
      note: [`Recorded by ${request.user.email}`, `reference ${body.data.reference}`, body.data.note]
        .filter(Boolean)
        .join(". "),
      actor: "admin",
    });

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, paid.id));

    // The buyer first: they paid, and until this letter they have had
    // nothing from us at all. It also carries the only copy of their order
    // link, so it is the one thing standing between them and an order they
    // cannot look at.
    await tellBuyerWeArePaid(app, { order: paid, title: items[0]?.title });

    // The shop was chosen at checkout, from the cost band the buyer's price
    // was built from, so there is nothing to decide here: either this order
    // has a printer or no shop can price it and it needs a human.
    //
    // After the claim and after the event, so a mail failure cannot undo a
    // payment that was recorded. tellPrinterAboutJob never throws.
    if (paid.printerId) {
      const [shop] = await db
        .select()
        .from(printers)
        .where(eq(printers.id, paid.printerId))
        .limit(1);
      await tellPrinterAboutJob(app, { printer: shop, order: paid, item: items[0] });
    } else {
      // Worth a line in the log rather than silence: an order nobody can
      // print is paid for and sitting still, and the admin who recorded the
      // payment has no way to see that from the screen.
      request.log.warn({ orderPublicId: paid.publicId }, "paid order has no printer assigned");
    }

    return forAdmin(paid, items);
  });

  // The trail for one order, which is the thing to read when somebody asks
  // what happened to it.
  app.get("/admin/orders/:publicId", { preHandler: requireAdmin() }, async (request, reply) => {
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.publicId, request.params.publicId))
      .limit(1);

    if (!order) return reply.code(404).send({ error: "No such order" });

    const [items, events] = await Promise.all([
      db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
      db
        .select()
        .from(orderEvents)
        .where(eq(orderEvents.orderId, order.id))
        .orderBy(desc(orderEvents.createdAt)),
    ]);

    return { ...forAdmin(order, items), events };
  });
}
