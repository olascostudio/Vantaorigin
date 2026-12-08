// The letters an order sends, and the only place that decides how to send
// them.
//
// Three routes need these: the printer's own update, the admin payment
// screen, and the application decision. Each could build a message and call
// the mailer itself, and then the rule that an email must never take down the
// request that triggered it would be written three times and obeyed twice.
// It is written once, here.
//
// The templates are pure functions that do not know what a request is. This
// is the layer between them and the database rows, so the templates stay
// callable from a test with nothing behind them.
import { config } from "../config.js";
import { mailer } from "../adapters/email.js";
import { TRANSACTIONAL } from "../email-classes.js";
import {
  orderShippedEmail,
  paymentReceivedEmail,
  printJobEmail,
  printerApplicationAcceptedEmail,
  printerApplicationDeclinedEmail,
} from "./templates.js";

const SITE = (config.SITE_URL || "https://www.vantaorigin.com").replace(/\/$/, "");

// The buyer's way back to their order. The token is the whole of the
// authorisation: it exists in this link and nowhere else, which is why the
// letter carrying it tells them to keep it.
export const orderLink = (order) =>
  `${SITE}/order/${encodeURIComponent(order?.publicId ?? "")}?token=${encodeURIComponent(
    order?.statusToken ?? ""
  )}`;

// A shop's one-time way in. Returned by the decide route once and stored only
// as a hash, so this letter is the only chance to put it in front of them.
export const inviteLink = (token) => `${SITE}/print/invite/${encodeURIComponent(token)}`;

export const printPortal = () => `${SITE}/print`;

// A rejected email must never take down the request that triggered it. The
// book still shipped, the shop was still approved, the payment was still
// recorded. Those are the facts; the letter is a courtesy, and a courtesy
// that throws would undo a fact.
//
// Returns whether it went, for a caller that wants to say so, and never
// throws.
//
// `about` is how the log line says which one: an order's public id, an
// application's id. Identifiers only, never the address. The address goes
// to email_log, which is the place that is meant to hold it.
async function tell(app, template, build, about = {}) {
  const which = { template, ...about };
  let message;
  try {
    // Building is as much a part of sending as the wire is. A row shaped
    // differently from what a template expected must not reach the route
    // that was only trying to be polite.
    message = { ...build(), kind: TRANSACTIONAL, template };
  } catch (error) {
    app?.log?.error({ err: error, ...which }, "could not build the email");
    return false;
  }

  if (!message.to) {
    app?.log?.warn({ ...which }, "no address to send to");
    return false;
  }
  try {
    const answer = await mailer.send(message);
    // The mailer refuses an address we have been told to stop writing to,
    // and says so rather than throwing. That is not a failure worth an error
    // line, but it is worth knowing happened.
    if (answer?.blocked) {
      app?.log?.info({ ...which, why: answer.reason }, "email not sent");
      return false;
    }
    return true;
  } catch (error) {
    app?.log?.error({ err: error, ...which }, "email failed");
    return false;
  }
}

// A payment was recorded. The buyer hears first, because they are the one
// who parted with the money and the only one waiting on confirmation that
// it arrived.
//
// This is the first letter they get at all. The order confirmation that
// would normally come before it carries instructions for how to pay, and
// those need an account to pay into that we do not have yet, so it stays
// unwired. That makes this letter the only place the buyer is given their
// order link, and the token in that link is the whole of their
// authorisation: it exists here and nowhere else.
export const tellBuyerWeArePaid = (app, { order, title }) =>
  tell(
    app,
    "payment_received",
    () => ({
      to: order?.buyerEmail,
      ...paymentReceivedEmail({
        name: order?.buyerName,
        title,
        // The whole of what they paid, not the book's share of it. Delivery
        // and fees were on the page they paid from, so a receipt that
        // quoted only the retail price would read as the wrong number.
        amountMinor: order?.totalMinor,
        currency: order?.currency,
        orderUrl: orderLink(order),
      }),
    }),
    { orderPublicId: order?.publicId }
  );

// The printer marked it shipped. The tracking number is the point.
export const tellBuyerItShipped = (app, { order, title }) =>
  tell(app, "order_shipped", () => ({
    to: order?.buyerEmail,
    ...orderShippedEmail({
      name: order?.buyerName,
      title,
      courier: order?.courier,
      trackingNumber: order?.trackingNumber,
      orderUrl: orderLink(order),
    }),
  }), { orderPublicId: order?.publicId });

// A payment was recorded, so the job is now visible to the shop it was
// assigned to at checkout. Until this existed, work arrived in a shop's
// portal with no signal at all: they had to think to go and look.
//
// The shop's own name is the greeting, because printers hold a trading name
// and a contact address but no contact person.
export const tellPrinterAboutJob = (app, { printer, order, item }) =>
  tell(app, "print_job", () => ({
    to: printer?.contactEmail,
    ...printJobEmail({
      contactName: printer?.name,
      title: item?.title,
      quantity: item?.quantity,
      // The town only. The street and the buyer's own details stay behind the
      // sign-in, because an email forwarded once would carry them with it.
      town: order?.address?.city,
      jobUrl: printPortal(),
    }),
  }), { orderPublicId: order?.publicId, printerId: printer?.id });

// Approved. Carries the invitation rather than the portal: a shop that has
// just been approved has no sign-in yet, and the invitation is where they
// accept the agreement and make one.
export const tellPrinterTheyAreIn = (app, { application, token, days }) =>
  tell(app, "printer_application_accepted", () => ({
    to: application?.email,
    ...printerApplicationAcceptedEmail({
      contactName: application?.askFor || application?.fullName,
      shopName: application?.tradingName,
      inviteUrl: inviteLink(token),
      days,
    }),
  }), { applicationId: application?.id });

// Declined. The note the admin typed is the reason, when they typed one.
export const tellPrinterNo = (app, { application, reason }) =>
  tell(app, "printer_application_declined", () => ({
    to: application?.email,
    ...printerApplicationDeclinedEmail({
      contactName: application?.askFor || application?.fullName,
      shopName: application?.tradingName,
      reason,
    }),
  }), { applicationId: application?.id });
