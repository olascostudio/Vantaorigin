// Reading the address a creator typed, so a mistake is explained beside the
// field rather than after a trip to the server. The rule itself is the API's,
// in api/src/explore-link.js: anything passed here has to pass there.

const LONGEST_LINK = 2048;
const DOMAIN = /^([a-z0-9-]+\.)+[a-z][a-z0-9-]*[a-z0-9]$/;

const NOT_AN_ADDRESS =
  "That is not a full web address. Try one like https://yoursite.com/your-story";

// Hands back { url, host } for an address that works, or { error } saying
// what to do about one that does not.
export function readLink(text) {
  const raw = String(text ?? "").trim();
  if (!raw) return { error: "Paste a link first." };
  if (/^http:/i.test(raw)) {
    return { error: "That link is not secure. Use one that starts with https." };
  }
  // Nobody types https:// by hand, so it is added for them.
  const full = /^https:/i.test(raw) ? raw : `https://${raw}`;
  if (/\s/.test(raw)) return { error: NOT_AN_ADDRESS };
  try {
    const url = new URL(full);
    if (url.username || url.password || !DOMAIN.test(url.hostname)) {
      return { error: NOT_AN_ADDRESS };
    }
    if (url.href.length > LONGEST_LINK) return { error: "That link is too long. Use a shorter one." };
    return { url: url.href, host: url.hostname.replace(/^www\./, "") };
  } catch {
    return { error: NOT_AN_ADDRESS };
  }
}
