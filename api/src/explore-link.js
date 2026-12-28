// The one address a creator may put on a character: where to go for more of
// it, whether that is a comic, a game or a series.
//
// It becomes a real link on a public page, so this is where it is decided
// what may be one. The page checks as the creator types, in
// src/data/exploreLink.js, but only this check is the rule: https, a real
// domain name, and no sign-in details hidden in front of it, which is how an
// address is made to look like it belongs to somebody else.

export const LONGEST_LINK = 2048;

const DOMAIN = /^([a-z0-9-]+\.)+[a-z][a-z0-9-]*[a-z0-9]$/;

// The address as it should be stored, or null when it is not one we allow.
export function exploreLink(value) {
  const raw = String(value ?? "").trim();
  if (!raw || raw.length > LONGEST_LINK || /\s/.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    // An international address grows when it is encoded, so it is measured
    // again as it will be stored.
    return DOMAIN.test(url.hostname) && url.href.length <= LONGEST_LINK ? url.href : null;
  } catch {
    return null;
  }
}

export const linkHost = (link) => new URL(link).hostname.replace(/^www\./, "");
