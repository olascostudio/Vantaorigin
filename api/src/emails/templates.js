// The messages themselves. Each returns { subject, html, text }. The plain
// version matters: an email with no text part is treated as more likely to be
// junk, and some people read their mail that way.
import { button, codeBlock, escape, link, p, shell, strong } from "./layout.js";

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
