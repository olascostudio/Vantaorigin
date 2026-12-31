// The Monday report, as it lands in an inbox. The design is the one approved
// at /flows/weekly-report; the sentences come from weekly-report-copy.js.
import { BODY, BRAND_PINK, INK, MUTED, PINK, RULE, escape, mastheadUrl } from "./layout.js";
import { headline, intro, plural, showsBusiest, subline } from "./weekly-report-copy.js";

const PAGE = "#f4f5f7";
const FONT = "Inter,Helvetica,Arial,sans-serif";
const LABEL = `font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${MUTED};`;

const cell = (label, value, last) => `
  <td width="33.33%" valign="bottom" style="padding:16px 3px;word-break:normal;text-align:center;background:#ffffff;${last ? "" : `border-right:1px solid ${RULE};`}">
    <div style="font-size:10px;font-weight:600;letter-spacing:0.02em;text-transform:uppercase;color:${MUTED};">${label}</div>
    <div style="margin-top:7px;font-size:26px;font-weight:600;color:${INK};">${escape(value)}</div>
  </td>`;

export function weeklyReport({ week, dashboardUrl, pageUrl, siteUrl, offUrl }) {
  const opening = intro(week);
  const lead = headline(week);
  const under = subline(week);
  const busiest = showsBusiest(week);
  const pageName = pageUrl.replace(/^https?:\/\/(www\.)?/, "");
  const subject =
    week.gained > 0
      ? `Your week on VantaOrigin: ${plural(week.gained, "new subscriber", "new subscribers")}`
      : "Your week on VantaOrigin";
  const small = `style="color:${MUTED};text-decoration:underline;"`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${escape(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:${PAGE};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escape(`${lead.label} ${lead.value}. ${under}`)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${PAGE};">
      <tr>
        <td align="center" style="padding:24px 12px 40px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;font-family:${FONT};">
            <tr>
              <td style="padding:0 0 16px;font-size:0;line-height:0;">
                <img src="${mastheadUrl()}" width="600" alt="VantaOrigin" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:${INK};font-size:20px;line-height:1.4;" />
              </td>
            </tr>
            <tr>
              <td style="padding:28px 28px 32px;background:#ffffff;border:1px solid ${RULE};border-radius:12px;word-break:break-word;">
                <p style="margin:0;font-size:13px;color:${MUTED};">Weekly report &middot; ${escape(week.range)}</p>
                <h1 style="margin:10px 0 0;font-family:'Bricolage Grotesque',${FONT};font-size:30px;font-weight:700;line-height:1.2;letter-spacing:-0.02em;color:${INK};">Your week on VantaOrigin</h1>
                ${opening ? `<p style="margin:14px 0 0;font-size:15px;line-height:1.6;color:${BODY};">${escape(opening)}</p>` : ""}
                <p style="margin:26px 0 0;${LABEL}">${escape(lead.label)}</p>
                <p style="margin:6px 0 0;font-size:44px;font-weight:700;line-height:1.05;letter-spacing:-0.02em;color:${INK};">${escape(lead.value)}</p>
                <p style="margin:6px 0 0;font-size:14px;color:${MUTED};">${escape(under)}</p>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0;border:1px solid ${RULE};border-radius:10px;">
                  <tr>${cell("Likes", week.likes)}${cell("New characters", week.characters)}${cell("Highlights", week.highlights, true)}
                  </tr>
                </table>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0;">
                  <tr>
                    <td style="padding:16px 18px;background:${PAGE};border-left:3px solid ${BRAND_PINK};border-radius:0 8px 8px 0;">
                      <p style="margin:0;font-size:15px;font-weight:600;color:${INK};">${escape(week.goal.title)}</p>
                      <p style="margin:7px 0 0;font-size:14px;line-height:1.6;color:${BODY};">${escape(week.goal.body)}</p>
                    </td>
                  </tr>
                </table>
                ${
                  busiest
                    ? `
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0;">
                  <tr>
                    <td style="padding:14px 18px;background:${PAGE};border-radius:8px;">
                      <p style="margin:0;${LABEL}">Your busiest character</p>
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0;">
                        <tr>
                          <td style="font-size:15px;font-weight:500;color:${INK};word-break:break-word;">${escape(week.topCharacter)}</td>
                          <td align="right" style="padding-left:12px;font-size:15px;font-weight:600;color:${INK};white-space:nowrap;">${escape(plural(week.topLikes, "like", "likes"))}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>`
                    : ""
                }

                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 0;">
                  <tr>
                    <td style="background:${BRAND_PINK};border-radius:8px;">
                      <a href="${escape(dashboardUrl)}" style="display:inline-block;padding:14px 26px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;">See your full dashboard</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:22px 0 0;font-size:14px;color:${MUTED};">Your page: <a href="${escape(pageUrl)}" style="color:${PINK};font-weight:500;">${escape(pageName)}</a></p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 4px 0;font-size:12px;line-height:1.6;color:${MUTED};">
                <p style="margin:0;">You are getting this because you have a creator page on VantaOrigin. It comes once a week at most.</p>
                <p style="margin:8px 0 0;"><a href="${escape(offUrl)}" ${small}>Turn off weekly reports</a> &middot; <a href="${siteUrl}/terms" ${small}>Terms</a> &middot; <a href="${siteUrl}/privacy" ${small}>Privacy</a></p>
                <p style="margin:8px 0 0;">&copy; ${new Date().getFullYear()} VantaOrigin</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `Your week on VantaOrigin\n${week.range}`,
    opening,
    `${lead.label} ${lead.value}. ${under}`,
    `Likes: ${week.likes}\nNew characters: ${week.characters}\nHighlights: ${week.highlights}`,
    `${week.goal.title}\n${week.goal.body}`,
    busiest ? `Your busiest character: ${week.topCharacter}, ${plural(week.topLikes, "like", "likes")}` : "",
    `Your dashboard: ${dashboardUrl}\nYour page: ${pageUrl}`,
    `Turn off weekly reports: ${offUrl}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { subject, html, text };
}
