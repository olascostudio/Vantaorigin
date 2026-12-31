// Amazon SES, which carries creators' emails and the weekly report to
// creators. Sign-in codes and everything else stay on Resend, so a creator's bad list cannot slow a password reset.
//
// It needs three settings together: a key that may send, its secret, and the
// SNS topic Amazon reports bounces and spam to. The topic is not optional.
// Sending with nobody listening for bounces is how an account is lost.
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { config } from "../config.js";

const TOPIC = /^arn:aws:sns:([a-z0-9-]+):\d{12}:[\w-]+$/;

// The topic has to be in the region that sends, so it says which that is.
export const sesRegion = () => config.SES_TOPIC_ARN.match(TOPIC)?.[1] ?? null;

// "off" with none of the settings, "ready" with all of them. Anything in
// between is "incomplete", and creators' emails wait rather than quietly
// going out some other way.
export const sesState = () => {
  const given = [config.SES_ACCESS_KEY_ID, config.SES_SECRET_ACCESS_KEY, config.SES_TOPIC_ARN];
  if (!given.some(Boolean)) return "off";
  return given.every(Boolean) && sesRegion() ? "ready" : "incomplete";
};

// A header may only carry plain ASCII, so a name like Adé is written the way
// mail apps expect. Each piece is limited to 75 characters, and a letter is
// never split across two.
export const encodedFrom = (from) => {
  const parts = from.match(/^"?([^"<]*?)"?\s*(<[^<>]+>)$/);
  if (!parts || /^[\x20-\x7e]*$/.test(parts[1])) return from;
  const pieces = [""];
  for (const letter of parts[1]) {
    if (Buffer.byteLength(pieces.at(-1) + letter) > 45) pieces.push("");
    pieces[pieces.length - 1] += letter;
  }
  const words = pieces.map((piece) => `=?UTF-8?B?${Buffer.from(piece).toString("base64")}?=`);
  return `${words.join(" ")} ${parts[2]}`;
};

// What went wrong, as the status the sender in creator-emails.js reads. 401,
// 403 and 429 mean Amazon refused us and not the letter, so the rest wait.
// Amazon answers 400 to several of those.
const REFUSED_US = new Set([
  "AccountSuspendedException",
  "SendingPausedException",
  "MailFromDomainNotVerifiedException",
]);
const statusOf = (error) => {
  const words = `${error?.name} ${error?.message}`;
  if (error?.name === "LimitExceededException" || /throttl|sending rate|rate exceeded/i.test(words)) {
    return 429;
  }
  if (
    REFUSED_US.has(error?.name) ||
    (error?.name === "MessageRejected" && /not verified|sending (suspended|paused)/i.test(words))
  ) {
    return 403;
  }
  return error?.$metadata?.httpStatusCode ?? "no answer";
};

const SEND_TIMEOUT_MS = 10_000;

let client;
const connect = () =>
  (client ??= new SESv2Client({
    region: sesRegion(),
    credentials: {
      accessKeyId: config.SES_ACCESS_KEY_ID,
      secretAccessKey: config.SES_SECRET_ACCESS_KEY,
    },
    // Once only. A try that timed out may still have gone, and trying again
    // would put the same letter in somebody's inbox twice.
    maxAttempts: 1,
  }));

const utf8 = (Data) => ({ Data, Charset: "UTF-8" });

export const sesTransport = {
  name: "ses",
  async send({ to, subject, html, text, replyTo, unsubscribeUrl, from }) {
    const command = new SendEmailCommand({
      FromEmailAddress: encodedFrom(from || config.EMAIL_FROM),
      Destination: { ToAddresses: [to] },
      ...(replyTo ? { ReplyToAddresses: [replyTo] } : {}),
      Content: {
        Simple: {
          Subject: utf8(subject),
          Body: { Html: utf8(html), ...(text ? { Text: utf8(text) } : {}) },
          ...(unsubscribeUrl
            ? {
                Headers: [
                  { Name: "List-Unsubscribe", Value: `<${unsubscribeUrl}>` },
                  { Name: "List-Unsubscribe-Post", Value: "List-Unsubscribe=One-Click" },
                ],
              }
            : {}),
        },
      },
    });
    try {
      const answer = await connect().send(command, {
        abortSignal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      return { id: answer.MessageId };
    } catch (error) {
      throw new Error(`Email failed (${statusOf(error)}): ${error?.name}: ${error?.message}`);
    }
  },
};
