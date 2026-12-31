// The Monday report, as it would land in an inbox.
//
// design-drift: allow
//
// Written in tables and inline styles rather than Tailwind, on purpose.
// This is a picture of an email, and an email is not the web: Outlook runs
// on Word's rendering engine, so a class is worth nothing and every cell
// needs its own background. Keeping the preview in the shape the real
// template will take means approving this approves something portable,
// rather than something that has to be rebuilt to be sent.
//
// The colours are api/src/emails/layout.js's own, which were measured
// against white rather than picked: ink 15.9:1, body 9.9:1, muted 4.7:1,
// and the two pinks, one for links in running text and one for button
// fills behind white bold text.
//
// Not one sentence below decides what is true. Every clause that asserts
// something comes from weeklyReportCopy.js, which computes it from the
// week's own figures and returns nothing when the numbers do not support
// it. See that file for the line that made it necessary.
import { usePrivatePage } from "../data/pageMeta";
import { intro, headline, subline, goal, showsBusiest, plural } from "./weeklyReportCopy";

const INK = "#1b2233";
const BODY = "#39435a";
const MUTED = "#6b7585";
const PINK = "#df1871";
const BRAND_PINK = "#EB1C8D";
const RULE = "#e4e7ec";
const PAGE = "#f4f5f7";
const PANEL = "#ffffff";

// What a week on VantaOrigin actually consists of. Every figure here is
// something the database already counts: subscribers from
// creator_subscriptions, likes from character_likes, and the two content
// tables. Nothing counts a page view, so no view appears below.
//
// weekNumber is how the letter knows not to introduce itself twice.
const WEEK = {
  weekNumber: 1,
  range: "23 Nov to 29 Nov 2026",
  name: "Ola",
  handle: "Vtgshadowscribe",
  gained: 12,
  total: 148,
  likes: 34,
  characters: 2,
  highlights: 3,
  lost: 1,
  topCharacter: "Urokojin",
  topLikes: 19,
};

const Cell = ({ label, value }) => (
  <td
    width="33.33%"
    style={{
      padding: "16px 8px",
      textAlign: "center",
      backgroundColor: PANEL,
      borderRight: `1px solid ${RULE}`,
    }}
  >
    <div
      style={{
        fontSize: "11px",
        fontWeight: 600,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        color: MUTED,
      }}
    >
      {label}
    </div>
    <div style={{ marginTop: "7px", fontSize: "26px", fontWeight: 600, color: INK }}>{value}</div>
  </td>
);

// The week is a prop so a test can render the weeks the preview cannot
// reach: week two with no introduction, and a week where nothing
// happened at all. Those branches are the whole point of the change, and
// until this existed nothing rendered them.
export default function WeeklyReport({ week = WEEK }) {
  usePrivatePage();

  const opening = intro(week);
  const lead = headline(week);
  const under = subline(week);
  const advice = goal(week);
  const busiest = showsBusiest(week);

  return (
    <div style={{ minHeight: "100%", backgroundColor: PAGE, padding: "28px 16px 56px" }}>
      <table
        role="presentation"
        width="100%"
        cellPadding="0"
        cellSpacing="0"
        style={{ maxWidth: "600px", margin: "0 auto", borderCollapse: "collapse" }}
      >
        <tbody>
          {/* The real masthead, the same image every other VantaOrigin
              email opens with. This typed the word in Bricolage at first,
              which would have made the one email a creator gets every week
              the only one that did not look like us. Not the Daily banner:
              that masthead belongs to the newsletter, and a weekly report
              is not an issue of it. */}
          <tr>
            <td style={{ padding: "0 0 16px", backgroundColor: PAGE }}>
              <img
                src="/emails/masthead.png"
                width="600"
                alt="VantaOrigin"
                style={{
                  display: "block",
                  width: "100%",
                  maxWidth: "600px",
                  height: "auto",
                  border: 0,
                }}
              />
            </td>
          </tr>

          <tr>
            <td
              style={{
                padding: "28px 28px 32px",
                backgroundColor: PANEL,
                borderRadius: "12px",
                border: `1px solid ${RULE}`,
              }}
            >
              <p style={{ margin: 0, fontSize: "13px", color: MUTED }}>
                Weekly report &middot; {week.range}
              </p>

              <h1
                style={{
                  margin: "10px 0 0",
                  fontFamily: "'Bricolage Grotesque', Inter, sans-serif",
                  fontSize: "30px",
                  fontWeight: 700,
                  lineHeight: 1.2,
                  letterSpacing: "-0.02em",
                  color: INK,
                }}
              >
                Your week on VantaOrigin
              </h1>

              {/* Week one only. From week two the letter opens on the
                  number, because a reader on their fifth report does not
                  need Monday explained to them again, and being told
                  anyway is how an automated letter starts to feel it. */}
              {opening ? (
                <p style={{ margin: "14px 0 0", fontSize: "15px", lineHeight: 1.6, color: BODY }}>
                  {opening}
                </p>
              ) : null}

              {/* The headline figure. On a character platform the thing
                  that matters is somebody choosing to follow the work, so
                  that is the number at the top rather than a count of
                  anything we happen to store. On a flat week it becomes
                  the total instead: "you gained 0" is not a headline. */}
              <p
                style={{
                  margin: "26px 0 0",
                  fontSize: "11px",
                  fontWeight: 600,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: MUTED,
                }}
              >
                {lead.label}
              </p>
              <p
                style={{
                  margin: "6px 0 0",
                  fontSize: "44px",
                  fontWeight: 700,
                  lineHeight: 1.05,
                  letterSpacing: "-0.02em",
                  color: INK,
                }}
              >
                {lead.value}
              </p>
              <p style={{ margin: "6px 0 0", fontSize: "14px", color: MUTED }}>{under}</p>

              <table
                role="presentation"
                width="100%"
                cellPadding="0"
                cellSpacing="0"
                style={{
                  margin: "24px 0 0",
                  borderCollapse: "collapse",
                  border: `1px solid ${RULE}`,
                  borderRadius: "10px",
                }}
              >
                <tbody>
                  <tr>
                    <Cell label="Likes" value={week.likes} />
                    <Cell label="New characters" value={week.characters} />
                    <Cell label="Highlights" value={week.highlights} />
                  </tr>
                </tbody>
              </table>

              {/* The goal. This box used to report which character drew
                  attention, which the busiest-character row below already
                  says in one line. A report tells somebody what happened;
                  the thing worth the widest box on the page is what to do
                  next, so the box asks for something and the row reports. */}
              <table
                role="presentation"
                width="100%"
                cellPadding="0"
                cellSpacing="0"
                style={{ margin: "20px 0 0", borderCollapse: "collapse" }}
              >
                <tbody>
                  <tr>
                    <td
                      style={{
                        padding: "16px 18px",
                        backgroundColor: PAGE,
                        borderLeft: `3px solid ${BRAND_PINK}`,
                        borderRadius: "0 8px 8px 0",
                      }}
                    >
                      <p style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: INK }}>
                        {advice.title}
                      </p>
                      <p
                        style={{
                          margin: "7px 0 0",
                          fontSize: "14px",
                          lineHeight: 1.6,
                          color: BODY,
                        }}
                      >
                        {advice.body}
                      </p>
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Removed outright on a week with no likes, rather than
                  shown with a dash or a zero in it. A panel headed "your
                  busiest character" with nothing in it is worse than no
                  panel, and it is the panel a quiet week would fill. */}
              {busiest ? (
                <table
                  role="presentation"
                  width="100%"
                  cellPadding="0"
                  cellSpacing="0"
                  style={{ margin: "20px 0 0", borderCollapse: "collapse" }}
                >
                  <tbody>
                    <tr>
                      <td
                        style={{
                          padding: "14px 18px",
                          backgroundColor: PAGE,
                          borderRadius: "8px",
                        }}
                      >
                        <p
                          style={{
                            margin: 0,
                            fontSize: "11px",
                            fontWeight: 600,
                            letterSpacing: "0.08em",
                            textTransform: "uppercase",
                            color: MUTED,
                          }}
                        >
                          Your busiest character
                        </p>
                        <table
                          role="presentation"
                          width="100%"
                          cellPadding="0"
                          cellSpacing="0"
                          style={{ margin: "8px 0 0", borderCollapse: "collapse" }}
                        >
                          <tbody>
                            <tr>
                              <td style={{ fontSize: "15px", fontWeight: 500, color: INK }}>
                                {week.topCharacter}
                              </td>
                              <td
                                align="right"
                                style={{ fontSize: "15px", fontWeight: 600, color: INK }}
                              >
                                {plural(week.topLikes, "like", "likes")}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : null}

              <table
                role="presentation"
                cellPadding="0"
                cellSpacing="0"
                style={{ margin: "26px 0 0", borderCollapse: "collapse" }}
              >
                <tbody>
                  <tr>
                    <td
                      style={{
                        backgroundColor: BRAND_PINK,
                        borderRadius: "8px",
                      }}
                    >
                      <a
                        href="/creators-hub/subscribers"
                        style={{
                          display: "inline-block",
                          padding: "14px 26px",
                          fontSize: "15px",
                          fontWeight: 700,
                          color: "#ffffff",
                          textDecoration: "none",
                        }}
                      >
                        See your full dashboard
                      </a>
                    </td>
                  </tr>
                </tbody>
              </table>

              <p style={{ margin: "22px 0 0", fontSize: "14px", color: MUTED }}>
                Your page:{" "}
                <a href={`/creator/${week.handle}`} style={{ color: PINK, fontWeight: 500 }}>
                  vantaorigin.com/creator/{week.handle}
                </a>
              </p>
            </td>
          </tr>

          <tr>
            <td style={{ padding: "20px 4px 0", backgroundColor: PAGE }}>
              <p style={{ margin: 0, fontSize: "12px", lineHeight: 1.6, color: MUTED }}>
                You are getting this because you have a creator page on VantaOrigin. It comes once
                a week at most.
              </p>
              <p style={{ margin: "8px 0 0", fontSize: "12px", color: MUTED }}>
                <a href="/newsletter/preferences" style={{ color: MUTED }}>
                  Turn off weekly reports
                </a>{" "}
                &middot;{" "}
                <a href="/terms" style={{ color: MUTED }}>
                  Terms
                </a>{" "}
                &middot;{" "}
                <a href="/privacy" style={{ color: MUTED }}>
                  Privacy
                </a>
              </p>
              <p style={{ margin: "8px 0 0", fontSize: "12px", color: MUTED }}>
                &copy; 2026 VantaOrigin
              </p>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
