// Proving a message came from our own Amazon topic.
//
// Amazon signs with a private key and links to the matching certificate. Two
// things make that safe to believe. The link may only point at Amazon's own
// SNS address. And the topic has to be ours: anybody with an AWS account can
// have Amazon sign a message, just not from our topic.
//
// The signed text is chosen fields in alphabetical order, each as
// `Name\nValue\n`. From Amazon's documentation on verifying SNS signatures.
import { createPublicKey, createVerify } from "node:crypto";

const SIGNED = {
  Notification: ["Message", "MessageId", "Subject", "Timestamp", "TopicArn", "Type"],
  SubscriptionConfirmation: [
    "Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type",
  ],
};
SIGNED.UnsubscribeConfirmation = SIGNED.SubscriptionConfirmation;

const HASH = { 1: "RSA-SHA1", 2: "RSA-SHA256" };
const FETCH_TIMEOUT_MS = 5_000;

export const signedText = (message) =>
  SIGNED[message.Type]
    .filter((name) => typeof message[name] === "string")
    .map((name) => `${name}\n${message[name]}\n`)
    .join("");

// The link, if it is https on Amazon's SNS address for our region.
const amazons = (link, region) => {
  try {
    const url = new URL(link);
    return url.origin === `https://sns.${region}.amazonaws.com` && !url.username ? url : null;
  } catch {
    return null;
  }
};

const keys = new Map();
const keyAt = async (url) => {
  if (!keys.has(url.href)) {
    const answer = await fetch(url.href, {
      redirect: "error",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!answer.ok) throw new Error(`certificate answered ${answer.status}`);
    keys.set(url.href, createPublicKey(await answer.text()));
  }
  return keys.get(url.href);
};

// Null when it is genuine; a sentence for the log otherwise. Throws when the
// certificate could not be fetched, which says nothing either way.
export async function whyNotOurs(message, { topic, region }) {
  if (!topic || !region) return "no topic is set, so nothing can be trusted";
  if (message?.TopicArn !== topic) return "not our topic";
  if (!Object.hasOwn(SIGNED, String(message.Type))) return "not a type we know";
  const hash = HASH[message.SignatureVersion];
  if (!hash || typeof message.Signature !== "string") return "not signed in a way we know";
  if (typeof message.MessageId !== "string" || !message.MessageId) return "no id";

  const cert = amazons(message.SigningCertURL, region);
  if (!cert || cert.search || !/^\/SimpleNotificationService-[\w-]+\.pem$/.test(cert.pathname)) {
    return "certificate is not Amazon's";
  }
  const genuine = createVerify(hash)
    .update(signedText(message), "utf8")
    .verify(await keyAt(cert), message.Signature, "base64");
  return genuine ? null : "signature does not match";
}

// Tells Amazon yes, this address wants the topic. Only for a message that
// has already passed the check above.
export async function confirmSubscription(message, region) {
  const url = amazons(message.SubscribeURL, region);
  if (!url) throw new Error("the confirmation link is not Amazon's");
  const answer = await fetch(url.href, {
    redirect: "error",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!answer.ok) throw new Error(`confirming answered ${answer.status}`);
}
