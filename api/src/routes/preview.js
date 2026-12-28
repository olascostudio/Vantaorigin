// Pages for machines: link previews, search engines and AI agents.
//
// The app itself is a single page that draws everything in the browser, so a
// crawler that does not run JavaScript sees an empty shell. Facebook, X,
// WhatsApp, Discord and every AI crawler are exactly that kind of reader, so
// each character and each creator page also exists here as plain HTML: the tags a
// preview needs, the same words a visitor reads, and schema.org notes saying
// who made what.
//
// Vercel sends those readers here; a person opening the link still gets the
// app. What they read is the same either way, which is the only honest way to
// do this.
import { and, desc, eq } from "drizzle-orm";
import { config } from "../config.js";
import { db } from "../db/client.js";
import {
  blogPosts, characterAssets, characters, highlights, users } from "../db/schema.js";
import { userByHandle } from "../db/handles.js";
import { characterByIdOrSlug } from "../db/slugs.js";
import { exploreLink, linkHost } from "../explore-link.js";

export const SITE = (config.SITE_URL || "https://www.vantaorigin.com").replace(/\/$/, "");

// The places creators gather. Kept here as well as on the page itself: two
// short lists that rarely change beat a request to the app for its own copy.
const COMMUNITY = [
  ["Discord", "https://discord.gg/4E5dFcaEAa"],
  ["TikTok", "https://www.tiktok.com/@vantaorigin"],
  ["Instagram", "https://www.instagram.com/vantaoriginstudio/"],
  ["Facebook", "https://facebook.com/groups/1640856640355085/"],
  ["X", "https://x.com/studio_Vorigin"],
];

// The studio's portfolio, published by the app's build at /portfolio.json.
// Held for ten minutes so a crawl of a hundred pages fetches it once.
let portfolioCache = { at: 0, data: null };

// Held between requests, which is the point, and a thing a test must be
// able to put back, or one test decides what the next one sees.
export function forgetPortfolio() {
  portfolioCache = { at: 0, data: null };
}

async function studioPortfolio() {
  const fresh = Date.now() - portfolioCache.at < 10 * 60_000;
  if (fresh && portfolioCache.data) return portfolioCache.data;

  const response = await fetch(`${SITE}/portfolio.json`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`portfolio.json came back ${response.status}`);

  const data = await response.json();
  portfolioCache = { at: Date.now(), data };
  return data;
}

export const escape = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// A preview box shows a couple of lines; this keeps a whole backstory from
// spilling into it while leaving whole words intact.
export function summarise(text, limit = 200) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit);
  return `${cut.slice(0, cut.lastIndexOf(" ") || limit)}…`;
}

const fullName = (user) =>
  [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
  user.username.replace(/^@/, "");

// The same links out of every page drawn for a crawler.
//
// A character page is the commonest page on this site and the one most often
// shared, and it had no link to anything but itself. Search engines read the
// sitemap, but the crawlers that feed language models mostly follow links,
// so a reader arriving at one character could not be led to the next one, or
// to the blog, or to what the site is. The browser pages have carried a
// footer like this all along; these did not.
const ONWARD = [
  ["/", "VantaOrigin"],
  ["/discover", "Explore characters"],
  ["/creators", "Browse creators"],
  ["/blog", "Blog"],
  ["/marketplace", "Marketplace"],
  ["/community", "Community"],
  ["/about", "About VantaOrigin"],
  ["/help", "Help"],
];

// A trailing slash is the same page, and the front page is canonical
// without one, so both sides are compared without it.
const trim = (url) => String(url || "").replace(/\/$/, "");

const onwardHtml = (canonical) =>
  `<footer>
      <nav aria-label="VantaOrigin">
        ${ONWARD.filter(([path]) => trim(`${SITE}${path}`) !== trim(canonical))
          .map(([path, label]) => `<a href="${SITE}${path}">${escape(label)}</a>`)
          .join("\n        ")}
      </nav>
    </footer>`;

export function page({ title, description, canonical, image, jsonLd, body }) {
  const tags = [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}" />`,
    `<link rel="canonical" href="${escape(canonical)}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:site_name" content="VantaOrigin" />`,
    `<meta property="og:title" content="${escape(title)}" />`,
    `<meta property="og:description" content="${escape(description)}" />`,
    `<meta property="og:url" content="${escape(canonical)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    // The account the card is credited to, so a link shared on X carries the
    // handle rather than nothing.
    `<meta name="twitter:site" content="@studio_Vorigin" />`,
    `<meta name="twitter:title" content="${escape(title)}" />`,
    `<meta name="twitter:description" content="${escape(description)}" />`,
  ];

  if (image) {
    tags.push(
      `<meta property="og:image" content="${escape(image)}" />`,
      `<meta property="og:image:alt" content="${escape(title)}" />`,
      `<meta name="twitter:image" content="${escape(image)}" />`
    );
  }

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    ${tags.join("\n    ")}
    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  </head>
  <body>
    ${body}
    ${onwardHtml(canonical)}
  </body>
</html>
`;
}

// Abilities and stats read as a list, which is what a crawler wants.
function detailsHtml(details = {}) {
  const parts = [];
  const entry = (label, value) =>
    value?.name || value?.description
      ? `<li><strong>${escape(label)}:</strong> ${escape(value.name || "")}${
          value.description ? `, ${escape(value.description)}` : ""
        }</li>`
      : "";

  const abilities = [
    entry("Core ability", details.core),
    ...(details.core?.extras || []).map((extra) => entry("Also", extra)),
    entry("Signature move", details.signature),
    entry("Weakness", details.weakness),
    entry("Alignment", details.alignment),
  ].filter(Boolean);

  if (abilities.length) parts.push(`<h2>Abilities</h2>\n<ul>${abilities.join("")}</ul>`);

  const stats = (details.stats || []).filter((stat) => stat?.attribute);
  if (stats.length) {
    parts.push(
      `<h2>Stats</h2>\n<ul>${stats
        .map(
          (stat) =>
            `<li><strong>${escape(stat.attribute)}:</strong> ${escape(String(stat.level))}/10${
              stat.note ? `, ${escape(stat.note)}` : ""
            }</li>`
        )
        .join("")}</ul>`
    );
  }

  return parts.join("\n");
}

export default async function previewRoutes(app) {
  // ---- one character ----
  app.get("/preview/character/:idOrSlug", async (request, reply) => {
    const found = await characterByIdOrSlug(request.params.idOrSlug);
    if (!found || !found.isPublic) {
      return reply.code(404).type("text/html").send(notFound("character"));
    }

    const [creator] = await db.select().from(users).where(eq(users.id, found.userId)).limit(1);
    if (!creator) return reply.code(404).type("text/html").send(notFound("character"));
    const character = found;
    const [artwork, alsoBy] = await Promise.all([
      db
        .select({ url: characterAssets.url })
        .from(characterAssets)
        .where(eq(characterAssets.characterId, character.id)),
      // The rest of this creator's work, so a reader, and a crawler, has
      // somewhere to go from here rather than a dead end.
      db
        .select({ id: characters.id, slug: characters.slug, name: characters.name, tagline: characters.tagline })
        .from(characters)
        .where(and(eq(characters.userId, creator.id), eq(characters.isPublic, true)))
        .orderBy(desc(characters.createdAt))
        .limit(13),
    ]);

    const handle = creator.username.replace(/^@/, "");
    const canonical = `${SITE}/character/${character.slug || character.id}`;
    const creatorUrl = `${SITE}/creator/${handle}`;
    const maker = fullName(creator);
    const title = `${character.name}${character.universe ? ` · ${character.universe}` : ""} | VantaOrigin`;
    const description = summarise(
      character.tagline
        ? `${character.tagline} A character by ${maker} (${creator.username}) on VantaOrigin. ${character.backstory}`
        : `A character by ${maker} (${creator.username}) on VantaOrigin. ${character.backstory}`
    );

    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: character.name,
      alternateName: character.tagline || undefined,
      url: canonical,
      description: summarise(character.backstory, 500) || character.tagline || undefined,
      image: character.coverUrl || undefined,
      dateCreated: character.createdAt,
      dateModified: character.updatedAt,
      inLanguage: "en",
      isPartOf: character.universe
        ? { "@type": "CreativeWorkSeries", name: character.universe }
        : undefined,
      author: {
        "@type": "Person",
        name: maker,
        alternateName: creator.username,
        url: creatorUrl,
      },
      creator: {
        "@type": "Person",
        name: maker,
        alternateName: creator.username,
        url: creatorUrl,
      },
      publisher: { "@type": "Organization", name: "VantaOrigin", url: SITE },
    };

    const breadcrumbs = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "VantaOrigin", item: SITE },
        { "@type": "ListItem", position: 2, name: "Characters", item: `${SITE}/discover` },
        { "@type": "ListItem", position: 3, name: maker, item: creatorUrl },
        { "@type": "ListItem", position: 4, name: character.name, item: canonical },
      ],
    };

    const asDay = (value) =>
      new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    const published = asDay(character.createdAt);
    const updated = asDay(character.updatedAt);
    const others = alsoBy.filter((other) => other.id !== character.id).slice(0, 12);
    const more = exploreLink(character.linkUrl);

    const body = `
    <article>
      <h1>${escape(character.name)}</h1>
      ${character.tagline ? `<p><em>${escape(character.tagline)}</em></p>` : ""}
      <p>Created by <a href="${escape(creatorUrl)}">${escape(maker)} (${escape(
        creator.username
      )})</a>${character.universe ? ` · Universe: ${escape(character.universe)}` : ""}</p>
      ${character.coverUrl ? `<img src="${escape(character.coverUrl)}" alt="${escape(character.name)}" width="400" />` : ""}
      ${more ? `<p><a href="${escape(more)}" rel="nofollow ugc noopener">Explore more on ${escape(linkHost(more))}</a></p>` : ""}
      ${character.backstory ? `<h2>Origin story</h2>\n<p>${escape(character.backstory)}</p>` : ""}
      ${detailsHtml(character.details)}
      ${
        artwork.length
          ? `<h2>Artwork</h2>\n${artwork
              .map(
                (asset) =>
                  `<img src="${escape(asset.url)}" alt="${escape(character.name)} artwork" width="400" />`
              )
              .join("\n")}`
          : ""
      }
      ${
        others.length
          ? `<h2>More characters by ${escape(maker)}</h2>
      <ul>${others
        .map(
          (other) =>
            `<li><a href="${SITE}/character/${escape(other.slug || other.id)}">${escape(other.name)}</a>${
              other.tagline ? `, ${escape(other.tagline)}` : ""
            }</li>`
        )
        .join("")}</ul>`
          : ""
      }
      <p>Published ${published}${
        updated && updated !== published ? `, last updated ${updated}` : ""
      } by <a href="${escape(creatorUrl)}">${escape(maker)}</a> on VantaOrigin.</p>
      <p><a href="${escape(creatorUrl)}">See every character by ${escape(maker)}</a> · <a href="${SITE}/discover">Browse all characters</a></p>
      <p><a href="${escape(canonical)}">See ${escape(character.name)} on VantaOrigin</a></p>
    </article>`;

    const trail = `
    <nav aria-label="Breadcrumb"><a href="${SITE}">VantaOrigin</a> › <a href="${SITE}/discover">Characters</a> › <a href="${escape(creatorUrl)}">${escape(maker)}</a> › ${escape(character.name)}</nav>`;

    return reply
      .type("text/html; charset=utf-8")
      .header("cache-control", "public, max-age=60, s-maxage=300")
      .send(
        page({
          title,
          description,
          canonical,
          image: character.coverUrl,
          jsonLd: [jsonLd, breadcrumbs],
          body: trail + body,
        })
      );
  });

  // ---- one creator's page ----
  app.get("/preview/creator/:username", async (request, reply) => {
    const creator = await userByHandle(request.params.username);
    if (!creator) return reply.code(404).type("text/html").send(notFound("page"));

    const [published, posts] = await Promise.all([
      db
        .select()
        .from(characters)
        .where(and(eq(characters.userId, creator.id), eq(characters.isPublic, true)))
        .orderBy(desc(characters.createdAt)),
      db
        .select({ title: highlights.title, content: highlights.content })
        .from(highlights)
        .where(eq(highlights.userId, creator.id))
        .orderBy(desc(highlights.createdAt))
        .limit(10),
    ]);

    const handle = creator.username.replace(/^@/, "");
    const canonical = `${SITE}/creator/${handle}`;
    const maker = fullName(creator);
    const title = `${maker} (${creator.username}) | VantaOrigin`;
    const description = summarise(
      creator.bio ||
        `${maker} shares ${published.length} character${
          published.length === 1 ? "" : "s"
        } on VantaOrigin${published.length ? `: ${published.map((c) => c.name).join(", ")}` : ""}.`
    );

    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url: canonical,
      mainEntity: {
        "@type": "Person",
        name: maker,
        alternateName: creator.username,
        url: canonical,
        description: creator.bio || undefined,
        image: creator.avatarUrl || undefined,
      },
      hasPart: published.map((character) => ({
        "@type": "CreativeWork",
        name: character.name,
        url: `${SITE}/character/${character.slug || character.id}`,
        description: character.tagline || undefined,
        image: character.coverUrl || undefined,
      })),
    };

    const body = `
    <main>
      <h1>${escape(maker)} (${escape(creator.username)})</h1>
      ${creator.bio ? `<p>${escape(creator.bio)}</p>` : ""}
      ${creator.avatarUrl ? `<img src="${escape(creator.avatarUrl)}" alt="${escape(maker)}" width="200" />` : ""}
      <h2>Characters</h2>
      ${
        published.length
          ? `<ul>${published
              .map(
                (character) =>
                  `<li><a href="${SITE}/character/${escape(character.slug || character.id)}">${escape(
                    character.name
                  )}</a>${character.tagline ? `, ${escape(character.tagline)}` : ""}${
                    character.universe ? ` (${escape(character.universe)})` : ""
                  }</li>`
              )
              .join("")}</ul>`
          : "<p>No characters published yet.</p>"
      }
      ${
        posts.length
          ? `<h2>Highlights</h2>\n<ul>${posts
              .map(
                (post) =>
                  `<li><strong>${escape(post.title || "Untitled")}</strong> ${escape(
                    summarise(post.content, 300)
                  )}</li>`
              )
              .join("")}</ul>`
          : ""
      }
      <p><a href="${escape(canonical)}">Visit this page on VantaOrigin</a></p>
    </main>`;

    return reply
      .type("text/html; charset=utf-8")
      .header("cache-control", "public, max-age=60, s-maxage=300")
      .send(
        page({
          title,
          description,
          canonical,
          image: creator.bannerUrl || creator.avatarUrl,
          jsonLd,
          body,
        })
      );
  });

  // ---- the discovery page, as a crawler reads it ----
  //
  // The way in. A crawler that lands here should be able to walk to every
  // published character without running a line of JavaScript, which is what
  // turns "who is Urokojin?" into a page it can actually quote.
  app.get("/preview/discover", async (request, reply) => {
    const rows = await db
      .select({ character: characters, creator: users })
      .from(characters)
      .innerJoin(users, eq(users.id, characters.userId))
      .where(eq(characters.isPublic, true))
      .orderBy(desc(characters.createdAt))
      .limit(500);

    const canonical = `${SITE}/discover`;
    const names = rows.slice(0, 12).map(({ character }) => character.name);
    const description = summarise(
      rows.length
        ? `Discover ${rows.length} character${rows.length === 1 ? "" : "s"} published by creators on VantaOrigin${
            names.length ? `, including ${names.join(", ")}` : ""
          }.`
        : "Characters published by creators on VantaOrigin."
    );

    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Discover characters on VantaOrigin",
      url: canonical,
      description,
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: rows.length,
        itemListElement: rows.map(({ character, creator }, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: `${SITE}/character/${character.slug || character.id}`,
          name: character.name,
          author: { "@type": "Person", name: fullName(creator), alternateName: creator.username },
        })),
      },
    };

    const body = `
    <main>
      <h1>Discover characters on VantaOrigin</h1>
      <p>Every character below is published by the creator who made it. Each one has a page of its own.</p>
      ${
        rows.length
          ? `<ul>${rows
              .map(({ character, creator }) => {
                const handle = creator.username.replace(/^@/, "");
                return `<li>
        <a href="${SITE}/character/${escape(character.slug || character.id)}">${escape(character.name)}</a>${
                  character.universe ? ` of ${escape(character.universe)}` : ""
                }${character.tagline ? `, ${escape(character.tagline)}` : ""}, created by
        <a href="${SITE}/creator/${escape(handle)}">${escape(fullName(creator))} (${escape(
          creator.username
        )})</a>.${character.backstory ? ` ${escape(summarise(character.backstory, 240))}` : ""}
      </li>`;
              })
              .join("\n")}</ul>`
          : "<p>No characters published yet.</p>"
      }
      <p><a href="${escape(canonical)}">Browse discovery on VantaOrigin</a></p>
    </main>`;

    return reply
      .type("text/html; charset=utf-8")
      .header("cache-control", "public, max-age=60, s-maxage=300")
      .send(page({ title: "Discover characters | VantaOrigin", description, canonical, jsonLd, body }));
  });

  // The creators, rather than the characters. Built the same way the page
  // is: from published work, so nobody who has published nothing is listed.
  app.get("/preview/creators", async (request, reply) => {
    const rows = await db
      .select({ character: characters, creator: users })
      .from(characters)
      .innerJoin(users, eq(users.id, characters.userId))
      .where(eq(characters.isPublic, true))
      .orderBy(desc(characters.createdAt))
      .limit(500);

    const byCreator = new Map();
    for (const { character, creator } of rows) {
      let held = byCreator.get(creator.id);
      if (!held) {
        held = { creator, characters: [] };
        byCreator.set(creator.id, held);
      }
      held.characters.push(character);
    }
    const creators = [...byCreator.values()];

    const canonical = `${SITE}/creators`;
    const names = creators.slice(0, 12).map(({ creator }) => fullName(creator));
    const description = summarise(
      creators.length
        ? `${creators.length} creator${creators.length === 1 ? "" : "s"} publishing characters on VantaOrigin${
            names.length ? `, including ${names.join(", ")}` : ""
          }.`
        : "The creators publishing characters on VantaOrigin."
    );

    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Creators on VantaOrigin",
      url: canonical,
      description,
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: creators.length,
        itemListElement: creators.map(({ creator, characters: theirs }, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: `${SITE}/creator/${creator.username.replace(/^@/, "")}`,
          name: fullName(creator),
          item: {
            "@type": "Person",
            name: fullName(creator),
            alternateName: creator.username,
            url: `${SITE}/creator/${creator.username.replace(/^@/, "")}`,
            ...(creator.bio ? { description: summarise(creator.bio, 240) } : {}),
            ...(theirs.length
              ? {
                  subjectOf: theirs.map((character) => ({
                    "@type": "CreativeWork",
                    name: character.name,
                    url: `${SITE}/character/${character.slug || character.id}`,
                  })),
                }
              : {}),
          },
        })),
      },
    };

    const body = `
    <main>
      <h1>Creators on VantaOrigin</h1>
      <p>Everyone below has published at least one character. Each has a page of their own.</p>
      ${
        creators.length
          ? `<ul>${creators
              .map(({ creator, characters: theirs }) => {
                const handle = creator.username.replace(/^@/, "");
                const made = theirs
                  .map(
                    (character) =>
                      `<a href="${SITE}/character/${escape(
                        character.slug || character.id
                      )}">${escape(character.name)}</a>`
                  )
                  .join(", ");
                return `<li>
        <a href="${SITE}/creator/${escape(handle)}">${escape(fullName(creator))} (${escape(
                  creator.username
                )})</a>${creator.bio ? `: ${escape(summarise(creator.bio, 240))}` : ""} Published ${
                  theirs.length === 1 ? "one character" : `${theirs.length} characters`
                }: ${made}.
      </li>`;
              })
              .join("\n")}</ul>`
          : "<p>Nobody has published a character yet.</p>"
      }
      <p><a href="${escape(canonical)}">Browse creators on VantaOrigin</a></p>
    </main>`;

    return reply
      .type("text/html; charset=utf-8")
      .header("cache-control", "public, max-age=60, s-maxage=300")
      .send(page({ title: "Creators | VantaOrigin", description, canonical, jsonLd, body }));
  });

  // ---- how a crawler finds all of it ----
  app.get("/sitemap.xml", async (request, reply) => {
    const [published, creators, posts] = await Promise.all([
      db
        .select({ id: characters.id, slug: characters.slug, updatedAt: characters.updatedAt })
        .from(characters)
        .where(eq(characters.isPublic, true))
        .orderBy(desc(characters.updatedAt)),
      // Only creators who have actually published something.
      //
      // A page that says "No characters published yet" is a page nobody
      // searched for, and offering a pile of them in the sitemap asks Google
      // to spend its crawling here on nothing. It answers by not indexing
      // them, which is the right answer and fills the report with warnings
      // about pages that were never worth submitting.
      //
      // They come back by themselves the moment somebody publishes.
      db
        .selectDistinct({ username: users.username, updatedAt: users.updatedAt })
        .from(users)
        .innerJoin(characters, eq(characters.userId, users.id))
        .where(eq(characters.isPublic, true)),
      db
        .select({ slug: blogPosts.slug, updatedAt: blogPosts.updatedAt })
        .from(blogPosts)
        .where(eq(blogPosts.status, "published"))
        .orderBy(desc(blogPosts.publishedAt)),
    ]);

    const urls = [
      { loc: SITE, priority: "1.0" },
      { loc: `${SITE}/discover`, priority: "0.8" },
      { loc: `${SITE}/creators`, priority: "0.8" },
      { loc: `${SITE}/blog`, priority: "0.8" },
      { loc: `${SITE}/marketplace`, priority: "0.6" },
      { loc: `${SITE}/marketplace/how-it-works`, priority: "0.5" },
      { loc: `${SITE}/marketplace/project-request`, priority: "0.5" },
      { loc: `${SITE}/community`, priority: "0.5" },
      { loc: `${SITE}/help`, priority: "0.4" },
      { loc: `${SITE}/about`, priority: "0.4" },
      // Above help and about, because it is the page that answers "what does
      // this do" in full, and that is the question most often asked of a
      // site nobody has used yet.
      { loc: `${SITE}/docs`, priority: "0.6" },
      ...creators.map((creator) => ({
        loc: `${SITE}/creator/${creator.username.replace(/^@/, "")}`,
        lastmod: creator.updatedAt,
        priority: "0.7",
      })),
      ...posts.map((post) => ({
        loc: `${SITE}/blog/${post.slug}`,
        lastmod: post.updatedAt,
        priority: "0.8",
      })),
      ...published.map((character) => ({
        loc: `${SITE}/character/${character.slug || character.id}`,
        lastmod: character.updatedAt,
        priority: "0.9",
      })),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    ({ loc, lastmod, priority }) =>
      `  <url><loc>${escape(loc)}</loc>${
        lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ""
      }<priority>${priority}</priority></url>`
  )
  .join("\n")}
</urlset>
`;

    return reply
      .type("application/xml")
      .header("cache-control", "public, max-age=300, s-maxage=3600")
      .send(xml);
  });

  // ---- a plain list for agents that would rather read than crawl ----
  // ---- the studio's work for hire ----
  //
  // The marketplace draws itself from a file bundled into the app, which a
  // crawler never sees. The same file is published at /portfolio.json, so it
  // is read from there, once every ten minutes rather than once per crawler.
  app.get("/preview/marketplace", async (request, reply) => {
    const portfolio = await studioPortfolio().catch(() => null);
    if (!portfolio) {
      return reply.code(503).type("text/html").send(notFound("marketplace"));
    }

    const albums = portfolio.albums || [];
    const projects = portfolio.projects || [];
    const canonical = `${SITE}/marketplace`;
    const description = summarise(
      `Character art, 3D, props, covers, cards and comic work by VantaOrigin Studio. ${projects.length} pieces across ${albums.length} kinds of work, made for creators.`
    );

    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "VantaOrigin Studio",
      url: canonical,
      description,
      about: albums.map((album) => ({ "@type": "Thing", name: album.title })),
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: projects.length,
        itemListElement: projects.slice(0, 100).map((project, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: project.title,
          url: project.permalink,
        })),
      },
    };

    const byAlbum = albums
      .map((album) => {
        const inside = projects.filter((project) => project.albumId === album.id);
        if (!inside.length) return "";
        return `<h2>${escape(album.title)}</h2>
      <ul>${inside
        .slice(0, 60)
        .map(
          (project) =>
            `<li>${escape(project.title)}${project.artist ? `, by ${escape(project.artist)}` : ""}</li>`
        )
        .join("")}</ul>`;
      })
      .filter(Boolean)
      .join("\n");

    const body = `
    <main>
      <h1>VantaOrigin Studio</h1>
      <p>Creative services for creators: character illustration, 3D characters and assets, prop design, book and cover design, cards and TCG assets, comic art, worldbuilding and brand design.</p>
      ${byAlbum}
      <p><a href="${SITE}/marketplace/how-it-works">How commissioning works</a>, or
      <a href="${SITE}/marketplace/project-request">request a project</a>.</p>
      <p><a href="${escape(canonical)}">See the studio on VantaOrigin</a></p>
    </main>`;

    return reply
      .type("text/html; charset=utf-8")
      .header("cache-control", "public, max-age=300, s-maxage=3600")
      .send(page({ title: "VantaOrigin Studio: creative services", description, canonical, jsonLd, body }));
  });

  // ---- where creators gather ----
  app.get("/preview/community", async (request, reply) => {
    const canonical = `${SITE}/community`;
    const description =
      "Join the VantaOrigin community of creators on Discord, TikTok, Instagram and Facebook.";

    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "VantaOrigin community",
      url: canonical,
      description,
      mainEntity: {
        "@type": "Organization",
        name: "VantaOrigin",
        url: SITE,
        sameAs: COMMUNITY.map(([, url]) => url),
      },
    };

    const body = `
    <main>
      <h1>The VantaOrigin community</h1>
      <p>${escape(description)}</p>
      <ul>${COMMUNITY.map(
        ([name, url]) => `<li><a href="${escape(url)}">${escape(name)}</a></li>`
      ).join("")}</ul>
      <p><a href="${escape(canonical)}">Open the community page on VantaOrigin</a></p>
    </main>`;

    return reply
      .type("text/html; charset=utf-8")
      .header("cache-control", "public, max-age=300, s-maxage=3600")
      .send(page({ title: "Community | VantaOrigin", description, canonical, jsonLd, body }));
  });

  // The file written for language models, which listed the characters and
  // nothing else: not the blog, not what the site is, not how to use it. An
  // agent asked about VantaOrigin could name a character and say nothing
  // about the place the character lives on.
  app.get("/llms.txt", async (request, reply) => {
    const written = await db
      .select({
        title: blogPosts.title,
        slug: blogPosts.slug,
        excerpt: blogPosts.excerpt,
        category: blogPosts.category,
        publishedAt: blogPosts.publishedAt,
      })
      .from(blogPosts)
      .where(eq(blogPosts.status, "published"))
      .orderBy(desc(blogPosts.publishedAt))
      .limit(100);

    const rows = await db
      .select({ character: characters, creator: users })
      .from(characters)
      .innerJoin(users, eq(users.id, characters.userId))
      .where(eq(characters.isPublic, true))
      .orderBy(desc(characters.createdAt))
      .limit(500);

    const lines = [
      "# VantaOrigin",
      "",
      "> A home for characters. Creators make character cards, organise them,",
      "> and share one page with anyone who wants to discover them.",
      "",
      `Site: ${SITE}`,
      `Sitemap: ${SITE}/sitemap.xml`,
      "",
      "## About this site",
      "",
      // First, because it is the one page written to answer this exact
      // question in full, and a model that reads one link should read it.
      `- [Everything it does](${SITE}/docs): every feature, by area, and a roadmap saying what is built, what is next, and what it is waiting on.`,
      `- [What VantaOrigin is](${SITE}/about): a home for the characters a creator makes, grouped by project and shared from one page.`,
      `- [How to use it](${SITE}/help): making a character, publishing it, sharing your page.`,
      `- [Discover](${SITE}/discover): every character creators have published.`,
      `- [Creators](${SITE}/creators): the people publishing here, and a page for each of them.`,
      `- [Marketplace](${SITE}/marketplace): commission work from the creators here.`,
      `- [Community](${SITE}/community): where the creators gather.`,
      "",
      ...(written.length
        ? [
            "## Writing",
            "",
            `- [The VantaOrigin blog](${SITE}/blog): craft, process and the occasional opinion.`,
            ...written.map((post) => {
              const when = post.publishedAt
                ? new Date(post.publishedAt).toISOString().slice(0, 10)
                : "";
              const about = summarise(post.excerpt, 220);
              return `- [${post.title}](${SITE}/blog/${post.slug})${
                post.category ? `, ${post.category}` : ""
              }${when ? `, ${when}` : ""}${about ? `. ${about}` : ""}`;
            }),
            "",
          ]
        : []),
      "## Characters",
      "",
      ...rows.map(({ character, creator }) => {
        const maker = fullName(creator);
        const about = summarise(character.backstory || character.tagline, 220);
        return `- [${character.name}](${SITE}/character/${character.slug || character.id}): created by ${maker} (${creator.username})${
          character.universe ? `, of ${character.universe}` : ""
        }${about ? `. ${about}` : ""}`;
      }),
    ];

    return reply
      .type("text/plain; charset=utf-8")
      .header("cache-control", "public, max-age=300, s-maxage=3600")
      .send(`${lines.join("\n")}\n`);
  });
}

const notFound = (what) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>Not found | VantaOrigin</title><meta name="robots" content="noindex" /></head><body><h1>Not found</h1><p>That ${what} is private, removed, or the link is wrong.</p><p><a href="${SITE}">VantaOrigin</a></p></body></html>`;
