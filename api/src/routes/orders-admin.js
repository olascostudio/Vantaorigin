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
import { orderEvents, orderItems, orders } from "../db/schema.js";
import { requireAdmin } from "./admin.js";

const LIST_LIMIT = 100;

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
    const asked = z
      .object({
        status: z.string().trim().max(40).optional(),
        limit: z.coerce.number().int().min(1).max(LIST_LIMIT).optional(),
      })
      .safeParse(request.query ?? {});

    // A status nobody uses is an empty list rather than an error: this is a
    // filter on a screen, and the screen should not be able to break it.
    const status = asked.success ? asked.data.status : undefined;
    const limit = (asked.success && asked.data.limit) || LIST_LIMIT;

    const rows = await db
      .select()
      .from(orders)
      .where(status && status !== "all" ? eq(orders.status, status) : undefined)
      .orderBy(desc(orders.createdAt))
      .limit(limit);

    if (!rows.length) return { orders: [], waitingForPayment: 0 };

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

    // Counted separately from the filtered list, because the number worth
    // seeing is how many are waiting, whatever is on screen.
    const waiting = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.status, "pending_payment"));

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
        reference: z.string().trim().min(1).max(120),
        // How it arrived. Named rather than assumed, because the day a
        // provider is connected this column tells the two apart.
        provider: z.string().trim().min(1).max(40).optional(),
        note: z.string().trim().max(500).optional(),
      })
      .safeParse(request.body ?? {});

    if (!body.success) {
      return reply
        .code(400)
        .send({ error: "Recording a payment needs the reference it arrived with." });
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
      return reply.code(409).send({
        error:
          order.status === "cancelled"
            ? "This order was cancelled, so a payment against it needs looking at rather than recording."
            : `This order is already ${order.status}, so its payment has been recorded.`,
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
