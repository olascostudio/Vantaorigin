// The four journeys, and the order of screens in each.
//
// One entry per party, because the question each of them is asking is
// different. A creator wants to know what they get paid. A reader wants to
// know when it arrives. A printer wants to know what to print and where to
// send it. You want to know that the money adds up.
import * as Buyer from "./buyer/BuyerScreens.jsx";
import * as Creator from "./creator/CreatorScreens.jsx";
import * as Printer from "./printer/PrinterScreens.jsx";
import * as Admin from "./admin/AdminScreens.jsx";

export const FLOWS = [
  {
    slug: "creator",
    name: "Creator flow",
    who: "Somebody with a book who wants printed copies of it sold.",
    tint: "#a855f7", // design-drift: allow
    screens: [
      {
        title: "Their dashboard",
        note: "What they have sold, what they are owed, and what is left to set up.",
        render: Creator.Dashboard,
      },
      {
        title: "Their books",
        note: "Each one says what it is waiting for, as a sentence rather than a status word.",
        render: Creator.Books,
      },
      {
        title: "Adding a book",
        note: "Title, format, page count, files, and the rights warranty.",
        render: Creator.AddBook,
      },
      {
        title: "Pricing it per country",
        note: "The screen the feature turns on: printing, delivery, fees, floor, price and what they keep, all on one line.",
        render: Creator.Pricing,
      },
      {
        title: "Putting it on their own site",
        note: "One script tag and one button. It carries the book's id and never a price.",
        render: Creator.Embed,
      },
      {
        title: "Their orders",
        note: "Every copy sold, where it is, and what it earned them.",
        render: Creator.Orders,
      },
    ],
  },
  {
    slug: "buyer",
    name: "Reader flow",
    who: "Somebody buying a printed copy, on their phone, from a link a creator shared.",
    tint: "#2f86e8", // design-drift: allow
    screens: [
      {
        title: "On the creator's own site",
        note: "The whole idea in one screen: the checkout opens over their page and the reader never leaves it.",
        render: Buyer.OnTheirSite,
      },
      {
        title: "Where are you?",
        note: "Country, then city. The city is what decides which presses are even in range.",
        render: Buyer.Where,
      },
      {
        title: "Printers near you",
        note: "The screen the model turns on. Each shop sets its own price, so the total moves with the one they pick.",
        render: Buyer.Printers,
      },
      {
        title: "What it comes to",
        note: "Only now is there a total, because the shop is what sets it.",
        render: Buyer.Total,
      },
      {
        title: "Where it goes",
        note: "A landmark field, because that is how an address actually works in Lagos.",
        render: Buyer.Details,
      },
      {
        title: "Paying",
        note: "Card, transfer or USSD. The card fields are the provider's own: we never see them.",
        render: Buyer.Pay,
      },
      {
        title: "Ordered",
        note: "What happens next, in the order it happens, with a date.",
        render: Buyer.Done,
      },
      {
        title: "Following it",
        note: "Opened by a link in the receipt. No account needed.",
        render: Buyer.Status,
      },
      {
        title: "Nowhere near them",
        note: "Not a dead end: it says how far the nearest press is, and offers to say when that changes.",
        render: Buyer.NoPrinter,
      },
    ],
  },
  {
    slug: "printer",
    name: "Printer flow",
    who: "A print shop we invited. They see what to print and where it goes, and no money.",
    tint: "#f5af32", // design-drift: allow
    screens: [
      {
        title: "The invitation",
        note: "The agreement comes before the account exists, which is the whole point of the screen.",
        render: Printer.Invite,
      },
      {
        title: "Jobs to print",
        note: "Oldest first, because somebody has been waiting for each of them.",
        render: Printer.Jobs,
      },
      {
        title: "One job",
        note: "Files on a link that dies in half an hour, the spec, the address, and the two buttons that move it.",
        render: Printer.Job,
      },
    ],
  },
  {
    slug: "admin",
    name: "Admin flow",
    who: "You. Costs, printers, the fulfilment queue, and where every naira went.",
    tint: "#4ea1ff", // design-drift: allow
    screens: [
      {
        title: "Costs and rates",
        note: "Every price on the site is worked out from these numbers. A guessed one is marked.",
        render: Admin.Rates,
      },
      {
        title: "Printers",
        note: "Who prints for us, how it is going, and the invitation that is the only way in.",
        render: Admin.Printers,
      },
      {
        title: "The fulfilment queue",
        note: "Everything waiting on somebody. Nothing assigns itself yet, on purpose.",
        render: Admin.Queue,
      },
      {
        title: "One order",
        note: "The two moves you make on it, and where every part of the money goes.",
        render: Admin.Order,
      },
      {
        title: "A damage claim",
        note: "Leads with what the reader said, not with what you can do about it.",
        render: Admin.Claim,
      },
      {
        title: "Payouts",
        note: "Who is owed what, and whether you can actually pay them.",
        render: Admin.Payouts,
      },
    ],
  },
];

export const flowBySlug = (slug) => FLOWS.find((flow) => flow.slug === slug);
