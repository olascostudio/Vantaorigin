// What a creator may put in an email.
//
// A list of what is allowed, and everything else is taken out. The other
// cleaner here, html.js, lists what is not allowed, which is fine for the
// few people who run the site and not for anybody who signs up.
//
// Pictures have to be ones this creator uploaded to us. A picture on
// somebody else's server tells that server who opened the email and when,
// and can be swapped for a different one after it has been sent.
import sanitize from "sanitize-html";
import { storage } from "./adapters/storage.js";

const WIDEST = 532; // the inside of the sheet

// Compared as a browser would read them, so an address that only looks like
// it starts in the right place does not pass.
const livesIn = (folder, src) => {
  try {
    return new URL(src).href.startsWith(new URL(storage.urlFor(folder)).href);
  } catch {
    return false;
  }
};
const uploadedBy = (creatorId, src) => livesIn(`${creatorId}/`, src);

// A profile picture or a cover, when it is kept with us. Otherwise nothing,
// and the letter draws an initial instead.
export const ourPicture = (src) => (src && livesIn("", src) ? src : null);

// { html, strangers }: the cleaned message, and how many pictures were
// turned away for living somewhere else.
export function cleanMessage(value, creatorId) {
  let strangers = 0;

  const html = sanitize(String(value ?? ""), {
    allowedTags: [
      "p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "span",
      "ul", "ol", "li", "blockquote", "a", "img",
    ],
    allowedAttributes: { a: ["href"], img: ["src", "alt", "width"], span: ["style"] },
    // The editor writes an underline as a styled span.
    allowedStyles: { span: { "text-decoration": [/^underline$/] } },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    transformTags: {
      h1: "h2",
      // A link within a site goes nowhere from an inbox.
      a: (tagName, { href = "" }) => ({
        tagName,
        attribs: /^(https?:\/\/|mailto:)/i.test(href.trim()) ? { href } : {},
      }),
      img: (tagName, attribs) => {
        const width = Number.parseInt(attribs.width, 10);
        const { src = "", alt = "" } = attribs;
        return {
          tagName,
          attribs: {
            src,
            alt,
            ...(width > 0 ? { width: String(Math.min(width, WIDEST)) } : {}),
          },
        };
      },
    },
    exclusiveFilter: (frame) => {
      if (frame.tag !== "img") return false;
      if (uploadedBy(creatorId, frame.attribs.src || "")) return false;
      strangers += 1;
      return true;
    },
  });

  return { html: html.trim(), strangers };
}

// The words alone, for the plain part and for telling whether anything was
// written at all.
export const plainWords = (html) =>
  sanitize(
    String(html ?? "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|h2|h3|h4|li|blockquote)>/gi, "$&\n\n"),
    { allowedTags: [], allowedAttributes: {} }
  )
    .replace(/&nbsp;|\u00a0/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

export const saysNothing = (html) => !/<img\b/i.test(String(html ?? "")) && !plainWords(html);
