// One page, for everyone.
//
// The app draws itself in the browser, so for most of this site's life a
// reader that did not run scripts got a five word shell. That was patched by
// deciding, per request, whether the thing asking looked like a browser: a
// crawler got the written page and everybody else got the app.
//
// It cannot work, and it did not. A user agent does not say whether a client
// will run JavaScript; it says what the client decided to call itself. Most
// fetchers that read a page on somebody's behalf send a full Chrome string,
// precisely so they are not turned away, and every one of those got the
// shell: the homepage's title on a blog post, with no article under it.
//
// So nothing is sniffed now. Every public address returns the same document
// to every client: the written page, with its own title, canonical, meta and
// schema, and the app's script alongside. A reader that cannot run scripts
// has the whole article. A browser renders that same article, then the app
// boots and takes over the page. Both get the truth, and neither depends on
// what the request claimed to be.
//
// Private addresses are not in the matcher and have no written copy at all.
export const config = {
  matcher: [
    "/",
    "/about",
    "/help",
    "/discover",
    "/community",
    "/blog",
    "/blog/:slug",
    "/character/:slug",
    "/creator/:username",
    "/marketplace",
    "/marketplace/how-it-works",
    "/marketplace/project-request",
  ],
};

const API = "https://api.vantaorigin.com";

// Where the written copy of each address lives. A character, a creator and a
// post carry a name in the path, so those are matched rather than listed.
const writtenPage = (pathname) => {
  const fixed = {
    "/": "/preview/home",
    "/about": "/preview/about",
    "/help": "/preview/help",
    "/discover": "/preview/discover",
    "/community": "/preview/community",
    "/blog": "/preview/blog",
    "/marketplace": "/preview/marketplace",
    "/marketplace/how-it-works": "/preview/marketplace/how-it-works",
    "/marketplace/project-request": "/preview/marketplace/project-request",
  };
  if (fixed[pathname]) return `${API}${fixed[pathname]}`;

  const named = pathname.match(/^\/(character|creator|blog)\/([^/]+)$/);
  return named ? `${API}/preview/${named[1]}/${named[2]}` : null;
};

// The app's own script and stylesheet, taken from the shell this deployment
// built.
//
// Vite writes a hash into both filenames, so they change whenever the code
// does, and the shell is the only place that knows them.
//
// They used to be read once and kept for good. On 1 January 2027 a new
// deploy read the shell while the address still pointed at the old one,
// remembered the old script, and sent every public page out asking for a file
// that was no longer there. So they are kept for half a minute, and only once
// the script has answered as a script: a missing file here answers 200 with
// the shell, so the status alone says nothing.
const KEEP_MS = 30_000;
let assetTags = null;
let readAt = 0;

const tagsFromShell = async (origin) => {
  if (assetTags && Date.now() - readAt < KEEP_MS) return assetTags;
  assetTags = null;

  const res = await fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(`the shell answered ${res.status}`);
  const shell = await res.text();

  const found = shell.match(
    /<(?:script|link)[^>]*(?:src|href)="\/assets\/[^"]+"[^>]*>(?:<\/script>)?/g
  );
  if (!found?.length) throw new Error("no asset tags in the shell");

  const script = shell.match(/<script[^>]*src="(\/assets\/[^"]+)"/)?.[1];
  const there = await fetch(`${origin}${script}`, {
    method: "HEAD",
    signal: AbortSignal.timeout(4000),
  });
  if (!there.ok || !/javascript/i.test(there.headers.get("content-type") || "")) {
    throw new Error("the shell names a script that is not there");
  }

  assetTags = found.join("\n    ");
  readAt = Date.now();
  return assetTags;
};

// What the page looks like in the moment before the app takes over.
//
// Without this the written page arrives unstyled and white, and a reader on
// a slow connection sees a bare document flash before the site appears. The
// app's own stylesheet is loaded alongside, so this only has to hold the
// background and the text colour steady until it does.
//
// Every rule that dresses the content is scoped to #pre-boot, which is the
// wrapper the written article sits in and which React destroys the moment it
// mounts. That scoping is the whole point, not tidiness.
//
// These were written against #root, and #root is where React mounts: the app
// landed inside the wrapper rather than replacing it, so the rules outlived
// the boot and styled the whole site. `#root a` is one id and one type, which
// beats Tailwind's `.text-white`, so every link on the site rendered pink --
// the navbar's Sign up was pink text on a pink button, which cannot be read
// at all -- and `#root > *` capped the app at 46rem and padded it. Nothing in
// the app can defend itself against a selector that specific, so the fix is
// to make the selector stop existing instead of trying to outrank it.
const PRE_BOOT = `<style>
      html, body { margin: 0; background: #0e0e0e; color: #e8ecf5; }
      #pre-boot { font-family: Inter, system-ui, sans-serif; line-height: 1.6; }
      #pre-boot > * { max-width: 46rem; margin: 0 auto; padding: 1.5rem 1rem; }
      #pre-boot a { color: #fc187b; }
      #pre-boot img { max-width: 100%; height: auto; }
    </style>`;

// The written page, wearing the app's scripts, with its content where the
// app expects to mount.
const merge = (written, tags) => {
  const head = written.indexOf("</head>");
  const bodyOpen = written.indexOf("<body>");
  const bodyClose = written.lastIndexOf("</body>");
  if (head < 0 || bodyOpen < 0 || bodyClose < 0) return null;

  const content = written.slice(bodyOpen + "<body>".length, bodyClose).trim();

  return (
    written.slice(0, head) +
    `  ${PRE_BOOT}\n    ${tags}\n  ` +
    written.slice(head, bodyOpen + "<body>".length) +
    // React replaces whatever is in here when it mounts, so the article is
    // both what a reader without scripts keeps and what a browser shows
    // until the app is ready.
    //
    // The inner wrapper is what the pre-boot styles are hung on. It exists so
    // that those styles have something to point at that goes away: React
    // replaces the children of #root, so #pre-boot and every rule naming it
    // stop applying the instant the app mounts. Styling #root directly meant
    // they applied forever.
    `\n    <div id="root"><div id="pre-boot">${content}</div></div>\n  ` +
    written.slice(bodyClose)
  );
};

export default async function middleware(request) {
  const url = new URL(request.url);
  const target = writtenPage(url.pathname);
  if (!target) return undefined;

  // A reader arriving while the API is down, or while anything here fails,
  // gets the app exactly as before. A page is not worth breaking over the
  // written copy of it.
  try {
    const [page, tags] = await Promise.all([
      fetch(target, {
        headers: { "user-agent": request.headers.get("user-agent") || "VantaOrigin" },
        signal: AbortSignal.timeout(5000),
      }),
      tagsFromShell(url.origin),
    ]);
    if (!page.ok) return undefined;

    const merged = merge(await page.text(), tags);
    if (!merged) return undefined;

    return new Response(merged, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        // Asked for afresh each time, as the shell itself is. A copy kept past
        // a deploy names a script that no longer exists.
        "cache-control": "public, max-age=0, must-revalidate",
        // No Vary. There was one while the answer depended on who asked, and
        // it was right then: without it a proxy could hand one audience the
        // other's copy. Nothing varies now, and saying it does is not free,
        // because a cache takes it literally and keeps a separate copy per
        // user agent string. There are thousands of those, so it would split
        // one cached page into thousands of cache misses to describe a
        // variation that no longer exists.
        "x-vanta-render": "server",
      },
    });
  } catch {
    return undefined;
  }
}
