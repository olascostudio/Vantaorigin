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
        title: "First time in Studio",
        render: Creator.FirstTime,
      },
      {
        title: "Your payout account",
        render: Creator.WhoWePay,
      },
      {
        title: "Where we send it",
        render: Creator.Bank,
      },
      {
        title: "Adding a book",
        render: Creator.AddBook,
      },
      {
        title: "Print files",
        render: Creator.PrintFiles,
      },
      {
        title: "What a reader sees",
        render: Creator.Preview,
      },
      {
        title: "Is this yours to sell?",
        render: Creator.Rights,
      },
      {
        title: "Pricing it per country",
        render: Creator.Pricing,
      },
      {
        title: "Put it on sale",
        render: Creator.Publish,
      },
      {
        title: "Your dashboard",
        render: Creator.Dashboard,
      },
      {
        title: "Your books",
        render: Creator.Books,
      },
      {
        title: "Putting it on your own site",
        render: Creator.Embed,
      },
      {
        title: "Your orders",
        render: Creator.Orders,
      },
      {
        title: "One order",
        render: Creator.OneOrder,
      },
      {
        title: "A claim on your book",
        render: Creator.Claim,
      },
      {
        title: "Earnings",
        render: Creator.Money,
      },
      {
        title: "Request a payment",
        render: Creator.RequestPayment,
      },
      {
        title: "Payment requested",
        render: Creator.Requested,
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
        render: Buyer.OnTheirSite,
      },
      {
        title: "Where are you?",
        render: Buyer.Where,
      },
      {
        title: "Print shops near you",
        render: Buyer.Printers,
      },
      {
        title: "What it comes to",
        render: Buyer.Total,
      },
      {
        title: "Where it goes",
        render: Buyer.Details,
      },
      {
        title: "Paying",
        render: Buyer.Pay,
      },
      {
        title: "Ordered",
        render: Buyer.Done,
      },
      {
        title: "Following it",
        render: Buyer.Status,
      },
      {
        title: "Rating the print shop",
        render: Buyer.Rate,
      },
      {
        title: "Nowhere near them",
        render: Buyer.NoPrinter,
      },
    ],
  },
  {
    slug: "printer",
    name: "Printer flow",
    who: "A print shop we invited. They set their own prices, take the jobs they can, and see what they are paid.",
    tint: "#f5af32", // design-drift: allow
    screens: [
      {
        title: "The invitation",
        render: Printer.Invite,
      },
      {
        title: "Your sign-in",
        render: Printer.Account,
      },
      {
        title: "The shop",
        render: Printer.Shop,
      },
      {
        title: "Registration and tax",
        render: Printer.Registration,
      },
      {
        title: "What you run",
        render: Printer.Machines,
      },
      {
        title: "What you can print",
        render: Printer.Capability,
      },
      {
        title: "Your prices",
        render: Printer.Prices,
      },
      {
        title: "Getting paid",
        render: Printer.Payment,
      },
      {
        title: "With us for review",
        render: Printer.Verification,
      },
      {
        title: "Jobs to print",
        render: Printer.Jobs,
      },
      {
        title: "One job",
        render: Printer.Job,
      },
      {
        title: "Turning a job down",
        render: Printer.Decline,
      },
      {
        title: "A reprint",
        render: Printer.Reprint,
      },
      {
        title: "Capacity",
        render: Printer.Capacity,
      },
      {
        title: "Earnings and your record",
        render: Printer.Money,
      },
      {
        title: "Request a payment",
        render: Printer.RequestPayment,
      },
      {
        title: "Payment requested",
        render: Printer.Requested,
      },
    ],
  },
  {
    slug: "admin",
    name: "Admin flow",
    who: "You. Where we sell, who prints, what goes wrong, and where every naira went.",
    tint: "#4ea1ff", // design-drift: allow
    screens: [
      {
        title: "Distribution",
        render: Admin.Overview,
      },
      {
        title: "Where we sell",
        render: Admin.Countries,
      },
      {
        title: "Can we actually print?",
        render: Admin.Coverage,
      },
      {
        title: "Readers waiting",
        render: Admin.Waiting,
      },
      {
        title: "Presses",
        render: Admin.Presses,
      },
      {
        title: "Shops waiting on you",
        render: Admin.Review,
      },
      {
        title: "Stopping a press",
        render: Admin.Stop,
      },
      {
        title: "Orders that went wrong",
        render: Admin.Queue,
      },
      {
        title: "One order",
        render: Admin.Order,
      },
      {
        title: "A damage claim",
        render: Admin.Claim,
      },
      {
        title: "Money back",
        render: Admin.Refund,
      },
      {
        title: "A rights complaint",
        render: Admin.Rights,
      },
      {
        title: "A review that needs you",
        render: Admin.Reviews,
      },
      {
        title: "Creators selling",
        render: Admin.Creators,
      },
      {
        title: "Payment requests",
        render: Admin.Requests,
      },
      {
        title: "One payment request",
        render: Admin.OneRequest,
      },
      {
        title: "Payouts",
        render: Admin.Payouts,
      },
    ],
  },
];

export const flowBySlug = (slug) => FLOWS.find((flow) => flow.slug === slug);
