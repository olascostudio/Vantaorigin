// The four journeys, and the order of screens in each.
//
// One entry per party, because the question each of them is asking is
// different. A creator wants to know what they get paid. A reader wants to
// know when it arrives. A printer wants to know what to print and where to
// send it. You want to know that the money adds up.
import * as Buyer from "./buyer/BuyerScreens.jsx";

export const FLOWS = [
  {
    slug: "creator",
    name: "Creator flow",
    who: "Somebody with a book who wants printed copies of it sold.",
    tint: "#a855f7", // design-drift: allow
    screens: [],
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
        title: "Price and delivery",
        note: "Phone first at 390px. The total is visible before anything is typed.",
        render: Buyer.Price,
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
        title: "A country we cannot print in",
        note: "Not a dead end: it says why, and offers to say when that changes.",
        render: Buyer.Waitlist,
      },
    ],
  },
  {
    slug: "printer",
    name: "Printer flow",
    who: "A print shop we invited. They see what to print and where it goes, and no money.",
    tint: "#f5af32", // design-drift: allow
    screens: [],
  },
  {
    slug: "admin",
    name: "Admin flow",
    who: "You. Costs, printers, the fulfilment queue, and where every naira went.",
    tint: "#4ea1ff", // design-drift: allow
    screens: [],
  },
];

export const flowBySlug = (slug) => FLOWS.find((flow) => flow.slug === slug);
