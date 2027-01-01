// An email from a creator to somebody who subscribed to them.
//
// Their name and face at the top rather than our banner, because that is who
// it is from. Ours is in the last line, with the way out.
//
// `body` has been through creator-html.js before it was stored. Everything
// else here is typed by a person and is escaped.
import { BODY, INK, MUTED, RULE, button, escape } from "./layout.js";
import { styleForEmail } from "./issue.js";
import { plainWords } from "../creator-html.js";

const face = (name, url, size, round) =>
  url
    ? `<img src="${escape(url)}" width="${size}" height="${size}" alt="" style="display:block;width:${size}px;height:${size}px;border-radius:${round};object-fit:cover;border:0;" />`
    : `<div style="width:${size}px;height:${size}px;line-height:${size}px;border-radius:${round};background:${INK};color:#ffffff;font-size:${Math.round(size / 2.2)}px;font-weight:bold;text-align:center;">${escape(
        [...name][0]?.toUpperCase() ?? ""
      )}</div>`;

const characterCard = ({ name, imageUrl, url }) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 0;border:1px solid ${RULE};border-radius:12px;">
    <tr>
      <td width="64" style="padding:12px 0 12px 12px;"><a href="${escape(url)}" style="text-decoration:none;">${face(name, imageUrl, 64, "8px")}</a></td>
      <td style="padding:12px 16px;">
        <a href="${escape(url)}" style="color:${INK};font-size:16px;font-weight:bold;text-decoration:none;word-break:break-word;">${escape(name)}</a><br />
        <a href="${escape(url)}" style="color:${MUTED};font-size:14px;text-decoration:none;">Meet this character</a>
      </td>
    </tr>
  </table>`;

const highlightCard = ({ title, text, imageUrl, url }) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 0;border:1px solid ${RULE};border-radius:12px;">
    ${
      imageUrl
        ? `<tr><td style="padding:12px 12px 0;"><a href="${escape(url)}" style="text-decoration:none;"><img src="${escape(imageUrl)}" width="506" alt="" style="display:block;width:100%;max-width:506px;height:auto;border-radius:8px;border:0;" /></a></td></tr>`
        : ""
    }
    <tr>
      <td style="padding:14px 16px 16px;word-break:break-word;">
        <a href="${escape(url)}" style="color:${INK};font-size:16px;font-weight:bold;text-decoration:none;">${escape(title)}</a>
        ${text ? `<div style="margin-top:4px;color:${BODY};font-size:15px;line-height:1.55;">${escape(text)}</div>` : ""}
        <div style="margin-top:6px;"><a href="${escape(url)}" style="color:${MUTED};font-size:14px;text-decoration:underline;">See the highlight</a></div>
      </td>
    </tr>
  </table>`;

export function creatorEmail({ creator, subject, body, character, highlight, action, unsubscribeUrl }) {
  const words = plainWords(body);

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${escape(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f5f7;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escape(words.slice(0, 140))}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f5f7;">
      <tr>
        <td align="center" style="padding:24px 0 32px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${RULE};border-radius:14px;overflow:hidden;font-family:Helvetica,Arial,sans-serif;">
            <tr>
              <td style="padding:18px 34px;border-bottom:1px solid ${RULE};">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td width="40">${face(creator.name, creator.avatarUrl, 40, "20px")}</td>
                    <td style="padding-left:12px;color:${INK};font-size:16px;font-weight:bold;word-break:break-word;">${escape(creator.name)}</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:34px 34px 40px;color:${BODY};font-size:16px;line-height:1.65;word-break:break-word;">
                <h1 style="margin:0 0 20px;color:${INK};font-size:24px;line-height:1.3;font-weight:bold;">${escape(subject)}</h1>
                ${styleForEmail(body)}
                ${character ? characterCard(character) : ""}
                ${highlight ? highlightCard(highlight) : ""}
                ${action ? button(action.text, action.url) : ""}
              </td>
            </tr>
            <tr>
              <td style="border-top:1px solid ${RULE};background:#fafbfc;padding:24px;text-align:center;color:${MUTED};font-size:13px;line-height:1.6;">
                You subscribed to ${escape(creator.name)} on VantaOrigin.
                <a href="${escape(unsubscribeUrl)}" style="color:${MUTED};text-decoration:underline;">Unsubscribe</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    creator.name,
    subject,
    words,
    character ? `${character.name}: ${character.url}` : "",
    highlight ? [highlight.title, highlight.text, highlight.url].filter(Boolean).join("\n") : "",
    action ? `${action.text}: ${action.url}` : "",
    `You subscribed to ${creator.name} on VantaOrigin.\nUnsubscribe: ${unsubscribeUrl}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { subject, html, text };
}
