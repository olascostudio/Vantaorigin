// Polar, which sells Premium for us. It takes the card, the tax and the
// refund; nothing about a card ever reaches this server.
//
// Field names come from Polar's published spec, version 2026-10, and the
// version is sent with every call so an update there changes nothing here.
import { config, isProduction } from "../config.js";

const HOSTS = { production: "https://api.polar.sh", sandbox: "https://sandbox-api.polar.sh" };

// Why nobody can pay, or null when they can. Pretend money is refused in
// production, where a made-up card would buy real Premium.
export const whyClosed = (live = isProduction) => {
  const given = [config.POLAR_ACCESS_TOKEN, config.POLAR_PRODUCT_MONTH, config.POLAR_PRODUCT_YEAR];
  if (!given.some(Boolean)) return "off";
  if (!given.every(Boolean)) {
    return "POLAR_ACCESS_TOKEN, POLAR_PRODUCT_MONTH and POLAR_PRODUCT_YEAR are needed together";
  }
  if (live && config.POLAR_SERVER === "sandbox") return "POLAR_SERVER is sandbox, which is pretend money";
  if (live && !config.POLAR_WEBHOOK_SECRET) return "POLAR_WEBHOOK_SECRET is missing";
  return null;
};

export class PolarError extends Error {
  constructor(status, detail) {
    super(`Polar answered ${status}${detail ? `: ${detail}` : ""}`);
    this.polarStatus = status;
  }
}

async function call(method, path, body) {
  let response;
  try {
    response = await fetch(`${HOSTS[config.POLAR_SERVER]}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${config.POLAR_ACCESS_TOKEN}`,
        "polar-version": "2026-10",
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      // Polar gives a webhook ten seconds, and this is called inside one.
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    throw new PolarError("nothing", error.name);
  }
  const text = await response.text();
  if (!response.ok) throw new PolarError(response.status, text.slice(0, 300));
  return JSON.parse(text);
}

export const createCheckout = (body) => call("POST", "/v1/checkouts/", body);
export const createPortal = (body) => call("POST", "/v1/customer-sessions/", body);
export const getSubscription = (id) => call("GET", `/v1/subscriptions/${encodeURIComponent(id)}`);
// Stops it at once. Throws unless it has stopped: one that is gone, or that
// Polar says was ended before, counts.
export const endSubscription = async (id) => {
  try {
    await call("DELETE", `/v1/subscriptions/${encodeURIComponent(id)}`);
  } catch (err) {
    const already = err.polarStatus === 403 && /AlreadyCanceledSubscription/.test(err.message);
    if (err.polarStatus !== 404 && !already) throw err;
  }
};
// Everybody's, newest first.
export const newestSubscriptions = async () =>
  (await call("GET", "/v1/subscriptions/?sorting=-started_at&limit=100")).items;
export const subscriptionsOf = async (userId) =>
  (await call("GET", `/v1/subscriptions/?${new URLSearchParams({ "metadata[user_id]": userId, limit: "100" })}`))
    .items;
