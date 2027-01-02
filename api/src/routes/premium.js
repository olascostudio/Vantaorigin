// Paying for Premium. Polar's pages do the paying and the cancelling; these
// routes only send people there and say how things stand.
import { z } from "zod";
import { config } from "../config.js";
import { authenticate, verified } from "../auth/auth.js";
import { createCheckout, createPortal, PolarError } from "../adapters/polar.js";
import { canPay, customerOf, premiumFor, refresh, refreshOne } from "../premium.js";
import { polarKeys, whyNotSigned } from "../webhooks/signature.js";

const page = () => `${config.SITE_URL.replace(/\/$/, "")}/premium`;
const limited = (max) =>
  config.NODE_ENV === "test" ? {} : { config: { rateLimit: { max, timeWindow: "1 minute" } } };

// Every call to Polar that a person is waiting on.
const orSaySo = async (request, reply, work) => {
  try {
    return await work();
  } catch (err) {
    if (!(err instanceof PolarError)) throw err;
    request.log.error({ err }, "Polar did not do as asked");
    return reply.code(502).send({ error: "We can’t reach the payment page right now. Try again in a minute." });
  }
};

export default async function premiumRoutes(app) {
  app.get("/premium", async () => ({ open: canPay() }));

  // No creator rules to accept first: what somebody pays for is theirs to see.
  app.get("/me/premium", { preHandler: authenticate() }, (request) => premiumFor(request.user.id));

  // Asked by the page they land on after paying.
  app.post("/me/premium/check", { preHandler: authenticate(), ...limited(20) }, (request, reply) =>
    orSaySo(request, reply, async () => {
      let trouble;
      if (canPay()) await refresh(request.user.id, request.log).catch((err) => (trouble = err));
      // The webhook may have got here first, whatever Polar says now.
      const now = await premiumFor(request.user.id);
      if (trouble && now.plan !== "premium") throw trouble;
      return now;
    })
  );

  app.post("/me/premium/checkout", { preHandler: verified(), ...limited(10) }, async (request, reply) => {
    const { every } = z.object({ every: z.enum(["month", "year"]) }).parse(request.body ?? {});
    if (!canPay()) return reply.code(409).send({ error: "Premium isn’t open yet." });

    return orSaySo(request, reply, async () => {
      // Asked again here, so paying in one tab is seen by the other.
      await refresh(request.user.id, request.log);
      const now = await premiumFor(request.user.id);
      if (now.plan === "premium" || now.paid) {
        return reply.code(409).send({
          error:
            now.plan === "premium"
              ? "You already have Premium. Reload this page to manage it."
              : "Your Premium is paused. Reload this page to manage it.",
        });
      }
      const order = {
        products: [every === "year" ? config.POLAR_PRODUCT_YEAR : config.POLAR_PRODUCT_MONTH],
        external_customer_id: request.user.id,
        // Copied onto the subscription. This is how we know whose it is.
        metadata: { user_id: request.user.id },
        success_url: `${page()}?paid=1`,
        return_url: page(),
      };
      // Polar turns down some addresses. Then they type one on its page.
      const { url } = await createCheckout({ ...order, customer_email: request.user.email }).catch((err) => {
        if (err.polarStatus !== 422) throw err;
        return createCheckout(order);
      });
      return { url };
    });
  });

  // Polar's own page for changing the card, cancelling and receipts.
  app.post("/me/premium/manage", { preHandler: authenticate(), ...limited(10) }, async (request, reply) => {
    const customer = await customerOf(request.user.id);
    if (!customer) return reply.code(404).send({ error: "There is no subscription to manage." });
    return orSaySo(request, reply, async () => {
      const { customer_portal_url: url } = await createPortal({ customer_id: customer, return_url: page() });
      return { url };
    });
  });

  // Inside its own plugin, because the signature is over the exact text.
  await app.register(async (hooks) => {
    hooks.addContentTypeParser("application/json", { parseAs: "string" }, (request, body, done) =>
      done(null, body)
    );

    hooks.post("/webhooks/polar", async (request, reply) => {
      const raw = typeof request.body === "string" ? request.body : "";
      const refusal = whyNotSigned({
        secret: config.POLAR_WEBHOOK_SECRET,
        keys: polarKeys(config.POLAR_WEBHOOK_SECRET),
        id: request.headers["webhook-id"],
        timestamp: request.headers["webhook-timestamp"],
        signature: request.headers["webhook-signature"],
        body: raw,
      });
      if (refusal) {
        request.log.warn({ reason: refusal }, "Polar webhook refused");
        return reply.code(401).send({ error: "Not signed" });
      }

      let news;
      try {
        news = JSON.parse(raw);
      } catch {
        return reply.code(400).send({ error: "Not JSON" });
      }
      const id = news?.data?.id;
      if (!String(news?.type).startsWith("subscription.") || typeof id !== "string") {
        return { ok: true, ignored: true };
      }

      // Closed means closed here too, or pretend money could buy the real thing.
      if (!canPay()) return reply.code(503).send({ error: "Payments are closed" });

      // Anything but a yes makes Polar try again, and asking twice is harmless.
      try {
        return { ok: true, kept: await refreshOne(id, request.log) };
      } catch (err) {
        if (!(err instanceof PolarError)) throw err;
        request.log.error({ err, subscription: id }, "could not fetch a subscription");
        return reply.code(503).send({ error: "Try again" });
      }
    });
  });
}
