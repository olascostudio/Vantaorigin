// The messages themselves. Each returns { subject, html, text }. The plain
// version matters: an email with no text part is treated as more likely to be
// junk, and some people read their mail that way.
import { button, codeBlock, escape, factLines, facts, link, p, shell, strong } from "./layout.js";

// Where creators can put their work forward for the network.
const SUBMIT_WORK = "https://forms.gle/etXJkqVVKKCmHSft6";

// "@name" reads oddly in a greeting.
const firstName = (user) =>
  (user?.firstName || "").trim() || (user?.username || "").replace(/^@/, "") || "there";

export function verificationEmail({ user, code, minutes }) {
  const name = firstName(user);
  const body = `
    ${p(`Hi ${escape(name)},`, { top: 0 })}
    ${p("To complete your action, please use the verification code below:")}
    ${codeBlock(code)}
    ${p(
      `This code will expire in ${strong(`${minutes} minutes`)} for security purposes. If you did not request this code, please ignore this email.`
    )}
    ${p("Stay secured,", { top: 34 })}
    ${p(strong("VantaOrigin Security Team."), { top: 2 })}
  `;

  return {
    subject: "Your VantaOrigin Verification Code",
    html: shell({ preview: `Your code is ${code}`, body }),
    text: [
      `Hi ${name},`,
      "",
      "To complete your action, please use the verification code below:",
      "",
      `    ${code}`,
      "",
      `This code will expire in ${minutes} minutes for security purposes. If you did not request this code, please ignore this email.`,
      "",
      "Stay secured,",
      "VantaOrigin Security Team.",
    ].join("\n"),
  };
}

export function resetEmail({ user, code, minutes }) {
  const name = firstName(user);
  const body = `
    ${p(`Hi ${escape(name)},`, { top: 0 })}
    ${p("Use the code below to set a new password on your VantaOrigin account:")}
    ${codeBlock(code)}
    ${p(
      `This code will expire in ${strong(`${minutes} minutes`)} for security purposes. If you did not ask to reset your password, ignore this email, and your password stays as it is.`
    )}
    ${p("Stay secured,", { top: 34 })}
    ${p(strong("VantaOrigin Security Team."), { top: 2 })}
  `;

  return {
    subject: "Your VantaOrigin Password Reset Code",
    html: shell({ preview: `Your reset code is ${code}`, body }),
    text: [
      `Hi ${name},`,
      "",
      "Use the code below to set a new password on your VantaOrigin account:",
      "",
      `    ${code}`,
      "",
      `This code will expire in ${minutes} minutes. If you did not ask to reset your password, ignore this email, and your password stays as it is.`,
      "",
      "Stay secured,",
      "VantaOrigin Security Team.",
    ].join("\n"),
  };
}

// The founder's letter, in his words. It asks for a reply, so it is sent with
// a reply-to that reaches a person.
export function welcomeEmail({ user, unsubscribeUrl = "", confirmUrl = "" }) {
  const name = firstName(user);
  const body = `
    ${p(`Hey ${escape(name)},`, { top: 0 })}
    ${p("Welcome to VantaOrigin!")}
    ${p("I'm Ola, the founder and leader of the VantaOrigin team.")}
    ${p(
      "I created VantaOrigin because I wanted creators to have a dedicated place to bring their characters and creative work together, instead of having everything scattered across different platforms."
    )}
    ${p("But there's a bigger reason behind it too.")}
    ${p(
      "I wanted to find a better way to create awareness around indie-created work and help more creators get discovered. We're building a growing network of creators and creative projects under one banner, giving indie creators another way to put their work in front of people who may discover, follow, support, or work with them."
    )}
    ${p(
      `If you'd like to be part of this network, you can submit your creative work for free ${link(
        "here",
        SUBMIT_WORK
      )}. You'll be able to tell us about your project, share your social media and shop links, Kickstarter or other project pages, and provide a description of your work.`
    )}
    ${p(
      "VantaOrigin gives you a place to create your own page, build character profiles, showcase your creative work, and share everything through one simple link."
    )}
    ${p(strong("Here are 3 things you can do to get started:"), { top: 26 })}
    <ol style="margin:10px 0 0;padding-left:22px;color:#39435a;font-size:16px;line-height:1.7;">
      <li>Create your page</li>
      <li>Add your characters and build their profiles</li>
      <li>Share your page with your audience</li>
    </ol>
    ${p(
      "You can also explore other creators, discover their characters, and find creative services through VantaOrigin Studios."
    )}
    ${
      confirmUrl
        ? p(
            `${strong("One more thing.")} Making an account is not the same as asking for the newsletter, so we have not put you on it. ${link("Say yes here", confirmUrl)} for creator updates, featured work and the occasional opportunity.`,
            { top: 26 }
          )
        : ""
    }
    ${p("Welcome to VantaOrigin,", { top: 30 })}
    ${p(`${strong("Ola")}<br />Founder &amp; Leader, VantaOrigin`, { top: 2 })}
  `;

  return {
    subject: "Welcome to VantaOrigin",
    html: shell({
      preview: "A place for your characters, and one link to share them.",
      body,
      unsubscribeUrl,
    }),
    text: [
      `Hey ${name},`,
      "",
      "Welcome to VantaOrigin!",
      "",
      "I'm Ola, the founder and leader of the VantaOrigin team.",
      "",
      "I created VantaOrigin because I wanted creators to have a dedicated place to bring their characters and creative work together, instead of having everything scattered across different platforms.",
      "",
      "But there's a bigger reason behind it too.",
      "",
      "I wanted to find a better way to create awareness around indie-created work and help more creators get discovered. We're building a growing network of creators and creative projects under one banner, giving indie creators another way to put their work in front of people who may discover, follow, support, or work with them.",
      "",
      `If you'd like to be part of this network, you can submit your creative work for free here: ${SUBMIT_WORK}`,
      "You'll be able to tell us about your project, share your social media and shop links, Kickstarter or other project pages, and provide a description of your work.",
      "",
      "VantaOrigin gives you a place to create your own page, build character profiles, showcase your creative work, and share everything through one simple link.",
      "",
      "Here are 3 things you can do to get started:",
      "  1. Create your page",
      "  2. Add your characters and build their profiles",
      "  3. Share your page with your audience",
      "",
      "You can also explore other creators, discover their characters, and find creative services through VantaOrigin Studios.",
      "",
      "Welcome to VantaOrigin,",
      "Ola",
      "Founder & Leader, VantaOrigin",
      ...(unsubscribeUrl
        ? ["", "--", `You are also on the creator newsletter. To leave it: ${unsubscribeUrl}`]
        : []),
    ].join("\n"),
  };
}

// Asking whether they really want the newsletter.
//
// Double opt-in: somebody typing an address into a form is not yet consent,
// because the address might not be theirs. One click on this is, and it is
// the click we can point at later when asked how we got permission.
//
// Transactional, and not a contradiction: they asked for something and this
// is the thing that completes it. It sells nothing. A confirmation sent as
// marketing could never arrive, because the person is pending until they
// answer it.
export function confirmSubscriptionEmail({ user, confirmUrl }) {
  const name = user?.firstName || user?.username?.replace("@", "") || "there";

  const body = `
    ${p(`Hi ${escape(name)},`, { top: 0 })}
    ${p("One tap and the VantaOrigin creator newsletter is yours: creator updates, featured work and the occasional opportunity.")}
    ${button("Yes, send it to me", confirmUrl)}
    ${p(
      "If you did not ask for this, ignore it. Nothing is sent until you tap, and we will not ask again.",
      { top: 26, size: 14 }
    )}
  `;

  return {
    subject: "Confirm your VantaOrigin newsletter",
    html: shell({ preview: "One tap to confirm the newsletter.", body }),
    text: [
      `Hi ${name},`,
      "",
      "One tap and the VantaOrigin creator newsletter is yours: creator updates, featured work and the occasional opportunity.",
      "",
      `Confirm here: ${confirmUrl}`,
      "",
      "If you did not ask for this, ignore it. Nothing is sent until you tap, and we will not ask again.",
    ].join("\n"),
  };
}

// Confirming a subscription to a creator.
//
// Transactional: they pressed a button and this completes it. It carries
// the way out, and it says plainly what was shared and with whom, because
// that is the part somebody may not have read on the page.
export function subscribedEmail({ user, creatorName, creatorUrl, unsubscribeUrl = "" }) {
  const name = firstName(user);
  const who = escape(creatorName);

  const body = `
    ${p(`Hi ${escape(name)},`, { top: 0 })}
    ${p(`You are subscribed to ${strong(who)} on VantaOrigin.`)}
    ${p(
      `Your email address and the date you subscribed have been shared with ${who}, so they can send you updates about their work. Nobody else gets it.`
    )}
    ${button(`See ${who}'s page`, creatorUrl)}
    ${p(
      "You can unsubscribe at any time using the link at the bottom of this email, or from their page.",
      { top: 26, size: 14 }
    )}
  `;

  return {
    subject: `You are subscribed to ${creatorName}`,
    html: shell({ preview: `You are subscribed to ${creatorName}.`, body, unsubscribeUrl }),
    text: [
      `Hi ${name},`,
      "",
      `You are subscribed to ${creatorName} on VantaOrigin.`,
      "",
      `Your email address and the date you subscribed have been shared with ${creatorName}, so they can send you updates about their work. Nobody else gets it.`,
      "",
      `Their page: ${creatorUrl}`,
      "",
      "You can unsubscribe at any time using the link below, or from their page.",
      ...(unsubscribeUrl ? ["", "--", `Unsubscribe: ${unsubscribeUrl}`] : []),
    ].join("\n"),
  };
}

// Telling somebody the terms have changed.
//
// Not a newsletter and not a favour: it is the document governing the
// account they hold, and they are entitled to know what moved and by when.
// So it leads with the date it takes effect rather than burying it, says
// what changed in the words of whoever wrote the change, and sends them to
// read the thing itself rather than trusting a summary.
//
// There is no unsubscribe link and the notice at the top explains why, so
// nobody has to go looking for one that is not there.
export function termsChangeEmail({ user, version, effectiveDate, summary, url = "/terms" }) {
  const name = firstName(user);
  const when = effectiveDate
    ? new Date(effectiveDate).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";
  const full = `https://www.vantaorigin.com${url.startsWith("/") ? url : `/${url}`}`;

  const body = `
    ${p(`Hi ${escape(name)},`, { top: 0 })}
    ${p(
      when
        ? `We are changing the VantaOrigin terms. The new version takes effect on ${strong(escape(when))}.`
        : "We are changing the VantaOrigin terms."
    )}
    ${summary ? p(`${strong("What is changing:")} ${escape(summary)}`) : ""}
    ${p(
      "Please read the new terms in full. Carrying on using VantaOrigin after the date above means you accept them."
    )}
    ${button("Read the new terms", full)}
    ${p(
      `If you would rather not accept them, you can close your account from your settings before that date, and we will delete it.`,
      { top: 26, size: 14 }
    )}
    ${version ? p(`This is version ${escape(version)}.`, { top: 14, size: 13 }) : ""}
  `;

  return {
    subject: when ? `The VantaOrigin terms are changing on ${when}` : "The VantaOrigin terms are changing",
    html: shell({
      preview: when ? `New terms from ${when}.` : "The VantaOrigin terms are changing.",
      body,
      newsletter: false,
    }),
    text: [
      `Hi ${name},`,
      "",
      when
        ? `We are changing the VantaOrigin terms. The new version takes effect on ${when}.`
        : "We are changing the VantaOrigin terms.",
      ...(summary ? ["", `What is changing: ${summary}`] : []),
      "",
      "Please read the new terms in full. Carrying on using VantaOrigin after the date above means you accept them.",
      "",
      `Read them here: ${full}`,
      "",
      "If you would rather not accept them, you can close your account from your settings before that date, and we will delete it.",
      ...(version ? ["", `This is version ${version}.`] : []),
    ].join("\n"),
  };
}

// Somebody has asked to change where their money is sent.
//
// This is the whole security of the payout account: until this link is
// opened, the money keeps going to the old account, so getting into the
// login is not enough to redirect a payout. The letter therefore has to
// do two jobs at once. It has to let the person who asked finish the job
// in one click, and it has to tell the person who did not ask, loudly
// enough that they act on it, that somebody is moving their money.
export function payoutChangeEmail({ user, confirmUrl, bankName, last4, hours }) {
  const name = firstName(user);
  const body = `
    ${p(`Hi ${escape(name)},`, { top: 0 })}
    ${p(
      `Somebody asked to send your VantaOrigin payments to a new account: ${strong(
        `${bankName}, ending ${last4}`
      )}.`
    )}
    ${p(
      `We have not changed anything. Your money is still going to the account you already had, and it will keep going there until you press the button below.`
    )}
    ${button("Yes, use the new account", confirmUrl)}
    ${p(`This link works once and expires in ${strong(`${hours} hours`)}.`)}
    ${p(
      `${strong(
        "If this was not you"
      )}, do not press it. Change your password straight away and tell us at hello@vantaorigin.com. Your money has not moved.`
    )}
    ${p("Stay secured,", { top: 34 })}
    ${p(strong("VantaOrigin Security Team."), { top: 2 })}
  `;

  return {
    subject: "Confirm where your VantaOrigin payments go",
    html: shell({ preview: `Confirm the new account ending ${last4}`, body }),
    text: [
      `Hi ${name},`,
      "",
      `Somebody asked to send your VantaOrigin payments to a new account: ${bankName}, ending ${last4}.`,
      "",
      "We have not changed anything. Your money is still going to the account you already had, and it will keep going there until you open the link below.",
      "",
      confirmUrl,
      "",
      `This link works once and expires in ${hours} hours.`,
      "",
      "If this was not you, do not open it. Change your password straight away and tell us at hello@vantaorigin.com. Your money has not moved.",
      "",
      "Stay secured,",
      "VantaOrigin Security Team.",
    ].join("\n"),
  };
}
// ---------------------------------------------------------------------------
// Orders: the letters a printed book generates.
//
// Nine of them, and the shape is the same every time: one line saying what
// happened, the facts in a list, one button. No pictures beyond the masthead
// and no second call to action, because each of these is read once, in a
// hurry, usually on a phone, to answer a single question.
//
// They take plain values rather than a database row. A template that reaches
// into `order.items[0].title` is a template that breaks when the query
// changes, and these have to be callable from a test with nothing behind
// them.
//
// Every one of them has to survive being handed less than it asked for. These
// are sent from inside a payment flow: a letter that throws is an order
// confirmation that never arrives, and a letter that prints the word
// "undefined" where a tracking number should be is worse than no letter. So
// each missing value degrades to a sentence that is still true, and the two
// that would be dangerous to guess at, the account to pay into and the link
// back to the order, are left out entirely rather than faked.
// ---------------------------------------------------------------------------

// Kobo and pence into something to read.
//
// The front end has its own copy in src/data/checkout.js and the two have to
// agree: a reader shown one total on the page and a different one in the
// email will not trust either. They are apart because the API and the front
// end are separate packages with no module between them, which is worth
// knowing the next time one of them changes.
//
// The locale is pinned rather than the machine's. A server in another region
// would otherwise group thousands its own way and the same order would read
// differently depending on where the container happened to be. Note that the
// front end's copy is NOT pinned, so the two drift apart for a reader whose
// browser is not English: see the overnight report.
const money = (minor, currency) => {
  if (typeof minor !== "number" || !Number.isFinite(minor)) return "";
  const symbol = currency === "NGN" ? "₦" : currency === "GBP" ? "£" : "";
  const units = minor / 100;
  return `${symbol}${units.toLocaleString("en-US", {
    // A fraction only where there is one. A GBP parcel of 290 is 2.90, and
    // rounding it to 3 loses real money on the line where somebody decides
    // whether to pay it.
    minimumFractionDigits: Number.isInteger(units) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

// Anything that is not a value becomes nothing, rather than the word
// "undefined".
//
// escape() already does this for the sheet, because it has a default
// parameter. The subject line, the inbox preview and the plain part all
// interpolate raw, and those are the three places a reader actually looks:
// `escape(null)` is "null", and `String(undefined)` in a subject is how an
// inbox ends up holding "New print job: undefined".
const safe = (value) =>
  value === null || value === undefined || (typeof value === "number" && Number.isNaN(value))
    ? ""
    : String(value);

// Creators type the title and print shops type the shop name, so these
// strings are not ours. Two kinds of character have to come out before one
// reaches a subject line:
//
// A newline is header injection. A subject of "Shipped\r\nBcc: somebody" is
// two headers if anything downstream writes headers by hand.
//
// A bidi override reverses what follows it, so a title can be made to read
// on screen as something other than the characters it contains. It is the
// same trick that makes a filename look like a different extension.
//
// Whitespace is collapsed on the way through, which also tidies a title
// somebody pasted across three lines.
// Two kinds of character have to come out of anything a person typed
// before it reaches a subject line.
//
// A newline is header injection: a title of "Shipped\\r\\nBcc: somebody"
// becomes two headers anywhere downstream that writes headers by hand.
//
// A bidi override reverses what follows it, so a creator-typed title can be
// made to read on screen as something other than the characters it holds.
// It is the trick that makes a filename look like a different extension.
const CONTROL_OR_BIDI = /[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const trimmed = (value) =>
  safe(value)
    .replace(CONTROL_OR_BIDI, " ")
    .replace(/\s+/g, " ")
    .trim();

// A subject line is not the place for a four hundred character title, and a
// creator types the title. RFC 5322 stops a header at 998 bytes and mail apps
// show perhaps sixty characters of it.
const short = (value, max = 80) => {
  const text = trimmed(value);
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

// A link we cannot build is a link we do not draw.
//
// Every URL in these letters is built by our own routes, so an empty one
// means something upstream is broken. Drawing `href=""` gives the reader a
// button that silently does nothing, under a sentence promising it is the way
// back to their order. Better to say less. The scheme is checked as well as
// the emptiness, so a value that reached here from somewhere unexpected
// cannot put `javascript:` behind a button.
const linked = (url) => (/^https:\/\/[^\s"]+$/.test(trimmed(url)) ? trimmed(url) : "");

// A buyer may have no account, so there may be no name to use.
const who = (name) => trimmed(name) || "there";

// What was ordered. Shared by the three letters to the buyer so that the
// order reads identically in all of them.
const ordered = ({ title, quantity, totalMinor, currency }) => [
  ["Book", short(title, 120)],
  ["Quantity", quantity || quantity === 0 ? safe(quantity) : ""],
  ["Total", money(totalMinor, currency)],
];

// An account is all four fields or it is none of them.
//
// Testing the object alone was a real bug: `{ accountNumber: "0123456789" }`
// passed the guard, facts() dropped the three empty rows, and the letter went
// out carrying a bare ten digit NUBAN with no bank named, under a sentence
// telling the reader to transfer money to it. The same ten digits exist at
// several Nigerian banks. A half an account is more dangerous than none, so a
// partial one is treated exactly like a missing one.
const payableTo = (payTo) =>
  payTo && trimmed(payTo.bankName) && trimmed(payTo.accountName) && trimmed(payTo.accountNumber)
    ? {
        bankName: trimmed(payTo.bankName),
        accountName: trimmed(payTo.accountName),
        accountNumber: trimmed(payTo.accountNumber),
      }
    : null;

// 1. The order exists and nothing has been paid. This is the only letter the
//    buyer gets before money moves, and it is the one that has to carry the
//    way to pay: the order page is reachable only through a link that exists
//    nowhere else, so a buyer who closes the tab without this email has lost
//    the order for good.
export function orderPlacedEmail({
  name,
  title,
  quantity,
  totalMinor,
  currency,
  reference,
  orderUrl,
  // { bankName, accountName, accountNumber }, when we have somewhere to be
  // paid. Absent until the account details are configured, and the letter
  // stays truthful either way rather than naming an account that is not ours.
  payTo = null,
}) {
  const book = short(title) || "your book";
  const url = linked(orderUrl);
  const account = payableTo(payTo);
  const ref = trimmed(reference);

  const rows = [
    ...ordered({ title, quantity, totalMinor, currency }),
    ...(account
      ? [
          ["Bank", account.bankName],
          ["Account name", account.accountName],
          ["Account number", account.accountNumber],
          ["Reference", ref],
        ]
      : []),
  ];

  // Three states, not two. With an account and a reference, say both. With an
  // account and no reference, still say where to send it. With neither, send
  // them to the page rather than describing an account that is not above.
  const howToPay = account
    ? ref
      ? `Send the total to the account above and put ${strong(
          ref
        )} as the reference, so we can match your payment to this order. We will email you the moment it lands.`
      : "Send the total to the account above. We will email you the moment it lands."
    : "Open your order below for how to pay.";

  const howToPayPlain = account
    ? ref
      ? `Send the total to the account above and put ${ref} as the reference, so we can match your payment to this order. We will email you the moment it lands.`
      : "Send the total to the account above. We will email you the moment it lands."
    : "Open your order below for how to pay.";

  const body = `
    ${p(`Hi ${escape(who(name))},`, { top: 0 })}
    ${p(`Your order is placed. ${strong("Nothing has been charged yet.")}`)}
    ${facts(rows)}
    ${p(howToPay)}
    ${url ? button("Follow your order", url) : ""}
    ${
      url
        ? p(
            "Keep this email. The link above is the only way back to this order, and we cannot send you another one.",
            { size: 14 }
          )
        : ""
    }
  `;

  const total = money(totalMinor, currency);

  return {
    subject: `How to pay for ${book}`,
    html: shell({
      preview: `Nothing has been charged yet.${total ? ` ${total} to pay.` : ""}`,
      body,
    }),
    text: [
      `Hi ${who(name)},`,
      "",
      "Your order is placed. Nothing has been charged yet.",
      "",
      factLines(rows),
      "",
      howToPayPlain,
      ...(url
        ? [
            "",
            url,
            "",
            "Keep this email. The link above is the only way back to this order, and we cannot send you another one.",
          ]
        : []),
    ].join("\n"),
  };
}

// 2. The money arrived, however it arrived: a card, a transfer somebody
//    matched by hand. The buyer does not need to know which.
export function paymentReceivedEmail({ name, title, amountMinor, currency, orderUrl }) {
  const book = short(title) || "your book";
  const url = linked(orderUrl);
  const paid = money(amountMinor, currency);
  const rows = [
    ["Book", short(title, 120)],
    ["Paid", paid],
  ];

  const body = `
    ${p(`Hi ${escape(who(name))},`, { top: 0 })}
    ${p("We have your payment. Thank you.")}
    ${facts(rows)}
    ${p("Your book goes to a print shop next. We will email you with a tracking number once it ships.")}
    ${url ? button("Follow your order", url) : ""}
  `;

  return {
    subject: `Payment received for ${book}`,
    html: shell({ preview: paid ? `We have your ${paid}.` : "We have your payment.", body }),
    text: [
      `Hi ${who(name)},`,
      "",
      "We have your payment. Thank you.",
      "",
      factLines(rows),
      "",
      "Your book goes to a print shop next. We will email you with a tracking number once it ships.",
      ...(url ? ["", url] : []),
    ].join("\n"),
  };
}

// 3. Shipped. The tracking number is the whole point of this letter, so it
//    is in the subject line as well: a buyer looking for it a week later
//    should not have to open anything.
export function orderShippedEmail({ name, title, courier, trackingNumber, orderUrl }) {
  const book = short(title);
  const url = linked(orderUrl);
  const tracking = short(trackingNumber, 60);
  const rows = [
    ["Book", short(title, 120)],
    ["Courier", short(courier, 60)],
    ["Tracking number", tracking],
  ];

  const body = `
    ${p(`Hi ${escape(who(name))},`, { top: 0 })}
    ${p(`${strong(book || "Your book")} has been printed and is on its way to you.`)}
    ${facts(rows)}
    ${url ? button("Follow your order", url) : ""}
  `;

  return {
    subject: `${book || "Your order"} is on its way${tracking ? `, tracking ${tracking}` : ""}`,
    html: shell({ preview: tracking ? `Tracking ${tracking}` : "On its way", body }),
    text: [
      `Hi ${who(name)},`,
      "",
      `${book || "Your book"} has been printed and is on its way to you.`,
      "",
      factLines(rows),
      ...(url ? ["", url] : []),
    ].join("\n"),
  };
}

// 4. Somebody bought a creator's book. Short on purpose: the number they
//    want is their share, and the one thing they need to understand is that
//    it is not spendable yet.
export function bookSoldEmail({ user, title, quantity, shareMinor, currency, ordersUrl }) {
  const name = firstName(user);
  const book = short(title) || "your book";
  const url = linked(ordersUrl);
  const share = money(shareMinor, currency);
  const rows = [
    ["Book", short(title, 120)],
    ["Quantity", quantity || quantity === 0 ? safe(quantity) : ""],
    ["Your share", share],
  ];

  const body = `
    ${p(`Hi ${escape(name)},`, { top: 0 })}
    ${p(`Somebody just bought ${strong(book)}.`)}
    ${facts(rows)}
    ${p(
      "Your share is held until the book reaches the reader. Nothing is claimable before then, and we will tell you when it is."
    )}
    ${url ? button("See your orders", url) : ""}
  `;

  return {
    subject: `Somebody bought ${book}`,
    html: shell({
      preview: share ? `Your share: ${share}, held until it arrives.` : "Held until it arrives.",
      body,
    }),
    text: [
      `Hi ${name},`,
      "",
      `Somebody just bought ${book}.`,
      "",
      factLines(rows),
      "",
      "Your share is held until the book reaches the reader. Nothing is claimable before then, and we will tell you when it is.",
      ...(url ? ["", url] : []),
    ].join("\n"),
  };
}

// 5. Money has left us. Named account and reference, because the first thing
//    somebody does when a payout has not landed is go looking for a
//    reference to quote at their bank.
export function payoutSentEmail({ user, amountMinor, currency, bankName, last4, reference }) {
  const name = firstName(user);
  const amount = money(amountMinor, currency);
  const bank = trimmed(bankName);
  const tail = trimmed(last4);
  const rows = [
    ["Amount", amount],
    ["To", bank && tail ? `${bank}, ending ${tail}` : bank],
    ["Reference", trimmed(reference)],
  ];

  const body = `
    ${p(`Hi ${escape(name)},`, { top: 0 })}
    ${p(
      amount
        ? `We have sent ${strong(amount)} to your account.`
        : "We have sent your payout to your account."
    )}
    ${facts(rows)}
    ${p(
      "Allow one business day for it to show up. If it has not arrived after that, reply to this email with the reference above."
    )}
  `;

  return {
    subject: "We have sent your payout",
    html: shell({ preview: amount ? `${amount} on its way to you.` : "On its way to you.", body }),
    text: [
      `Hi ${name},`,
      "",
      amount
        ? `We have sent ${amount} to your account.`
        : "We have sent your payout to your account.",
      "",
      factLines(rows),
      "",
      "Allow one business day for it to show up. If it has not arrived after that, reply to this email with the reference above.",
    ].join("\n"),
  };
}

// 6. A print shop applied. No button: there is nothing for them to do yet,
//    and a letter that asks for nothing should not pretend otherwise.
export function printerApplicationReceivedEmail({ contactName, shopName }) {
  const shop = short(shopName);
  const opening = shop
    ? `We have your application for ${strong(shop)} to print for VantaOrigin.`
    : "We have your application to print for VantaOrigin.";
  const openingPlain = shop
    ? `We have your application for ${shop} to print for VantaOrigin.`
    : "We have your application to print for VantaOrigin.";

  const body = `
    ${p(`Hi ${escape(who(contactName))},`, { top: 0 })}
    ${p(opening)}
    ${p(
      "Somebody reads every one of these by hand, so give us a few days. You will hear from us either way, at this address."
    )}
  `;

  return {
    subject: "We have your application to print for VantaOrigin",
    html: shell({
      preview: shop ? `Your application for ${shop} is with us.` : "Your application is with us.",
      body,
    }),
    text: [
      `Hi ${who(contactName)},`,
      "",
      openingPlain,
      "",
      "Somebody reads every one of these by hand, so give us a few days. You will hear from us either way, at this address.",
    ].join("\n"),
  };
}

// 7. Accepted. The portal link is the point: without it a shop that has been
//    taken on has no way to find the work waiting for it.
export function printerApplicationAcceptedEmail({ contactName, shopName, inviteUrl, days }) {
  const shop = short(shopName);
  const url = linked(inviteUrl);
  const opening = shop
    ? `${strong(shop)} is now printing for VantaOrigin.`
    : "You are now printing for VantaOrigin.";
  const openingPlain = shop
    ? `${shop} is now printing for VantaOrigin.`
    : "You are now printing for VantaOrigin.";

  // Without a link there is no "below" to point at, and no account to set
  // up either: the invitation is the whole of the next step.
  const next = url
    ? "Open the link below to accept the printing agreement and set up your sign-in. After that, jobs appear in your portal as they are paid for, with the book's files and the address to ship to."
    : "We will send you a link to accept the printing agreement and set up your sign-in. Jobs appear in your portal after that, with the book's files and the address to ship to.";

  const expiry = url && Number.isFinite(Number(days)) && Number(days) > 0
    ? `This link works once and expires in ${strong(`${Number(days)} days`)}. If it runs out, tell us and we will send another.`
    : "";
  const expiryPlain = url && Number.isFinite(Number(days)) && Number(days) > 0
    ? `This link works once and expires in ${Number(days)} days. If it runs out, tell us and we will send another.`
    : "";

  const body = `
    ${p(`Hi ${escape(who(contactName))},`, { top: 0 })}
    ${p(opening)}
    ${p(next)}
    ${url ? button("Accept and set up your account", url) : ""}
    ${expiry ? p(expiry, { size: 14 }) : ""}
  `;

  return {
    subject: "You are printing for VantaOrigin",
    html: shell({
      preview: shop ? `${shop} is approved. One step left.` : "You are approved. One step left.",
      body,
    }),
    text: [
      `Hi ${who(contactName)},`,
      "",
      openingPlain,
      "",
      next,
      ...(url ? ["", url] : []),
      ...(expiryPlain ? ["", expiryPlain] : []),
    ].join("\n"),
  };
}

// 8. Declined. Plain, short, and it does not pretend to be good news. The
//    reason is included when there is one worth giving, and the door is left
//    open because a shop that could not meet one requirement this quarter
//    may meet it next.
export function printerApplicationDeclinedEmail({ contactName, shopName, reason }) {
  const shop = short(shopName);
  const why = trimmed(reason);
  const opening = shop
    ? `We are not able to take ${strong(shop)} on at the moment.`
    : "We are not able to take your shop on at the moment.";
  const openingPlain = shop
    ? `We are not able to take ${shop} on at the moment.`
    : "We are not able to take your shop on at the moment.";

  const body = `
    ${p(`Hi ${escape(who(contactName))},`, { top: 0 })}
    ${p(opening)}
    ${why ? p(escape(why)) : ""}
    ${p(
      "That is not a judgement on your work. If something changes at your end, apply again and we will look at it fresh."
    )}
  `;

  return {
    subject: "About your application to print for VantaOrigin",
    html: shell({
      preview: shop ? `We cannot take ${shop} on at the moment.` : "About your application.",
      body,
    }),
    text: [
      `Hi ${who(contactName)},`,
      "",
      openingPlain,
      ...(why ? ["", why] : []),
      "",
      "That is not a judgement on your work. If something changes at your end, apply again and we will look at it fresh.",
    ].join("\n"),
  };
}

// 9. There is work. Deliberately thin on detail: the address and the files
//    live behind the sign-in, not in an inbox, because an email forwarded
//    once would otherwise carry a reader's home address with it.
export function printJobEmail({ contactName, title, quantity, town, jobUrl }) {
  const book = short(title) || "a book";
  const url = linked(jobUrl);
  const where = short(town, 60);
  const rows = [
    ["Book", short(title, 120)],
    ["Quantity", quantity || quantity === 0 ? safe(quantity) : ""],
    ["Shipping to", where],
  ];

  const body = `
    ${p(`Hi ${escape(who(contactName))},`, { top: 0 })}
    ${p("There is a job waiting for you.")}
    ${facts(rows)}
    ${p("The files and the full delivery address are in the portal.")}
    ${url ? button("Open the job", url) : ""}
  `;

  return {
    subject: `New print job: ${book}`,
    html: shell({
      preview: where ? `To print, shipping to ${where}` : "A job is waiting for you.",
      body,
    }),
    text: [
      `Hi ${who(contactName)},`,
      "",
      "There is a job waiting for you.",
      "",
      factLines(rows),
      "",
      "The files and the full delivery address are in the portal.",
      ...(url ? ["", url] : []),
    ].join("\n"),
  };
}
