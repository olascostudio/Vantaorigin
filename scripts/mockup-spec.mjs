// Turn a Design-canvas artboard into a spec you can build from.
//
// The artboards are 6 to 15KB of inline-styled HTML each, and 22 of them is
// a quarter of a megabyte. Almost none of that is decision: it is the same
// sidebar repeated, and the same six colours spelled out two hundred times.
// This pulls out what actually differs, which is the page's own structure
// and its distinct values, so the thing you read to build a screen is a
// page rather than a chapter.
//
//   node scripts/mockup-spec.mjs <dir-of-.dc.html> [name ...]
//   node scripts/mockup-spec.mjs <dir> --json
//
// With no names it does every artboard in the directory.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const [dir, ...only] = args.filter((arg) => arg !== "--json");

if (!dir) {
  console.error("usage: node scripts/mockup-spec.mjs <dir-of-.dc.html> [name ...] [--json]");
  process.exit(1);
}

// The shell every artboard repeats. Counting it as content would bury the
// handful of lines that make each screen different.
const CHROME = /^(Dashboard|Your books|Add a book|Regional pricing|Embed code|Orders|Creator Studio)$/;

const files = readdirSync(dir)
  .filter((name) => name.endsWith(".dc.html"))
  .filter((name) => !only.length || only.some((want) => name.toLowerCase().includes(want.toLowerCase())));

const strip = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<!--[\s\S]*?-->/g, " ");

const textOf = (html) =>
  strip(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/&times;/g, "x")
    .replace(/&middot;/g, "·")
    .replace(/&amp;/g, "&")
    .replace(/&pound;/g, "£")
    .replace(/&#8358;/g, "₦")
    .replace(/&[a-z]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Every distinct value of a CSS property across the file, in the order it
// first appears, so the common one leads.
function valuesOf(html, property) {
  const found = [];
  const re = new RegExp(`${property}\\s*:\\s*([^;"']+)`, "gi");
  let hit;
  while ((hit = re.exec(html))) {
    const value = hit[1].trim();
    if (value && !found.includes(value)) found.push(value);
  }
  return found;
}

// Collected in one pass over OPEN tags, keeping each tag's document
// position, then sorted back into reading order. Matching a container
// together with its contents swallows its own children, which is how the
// first version of this reported four sections and nothing inside them.
function outline(html) {
  const found = [];
  const re = /<(h1|h2|h3|section|aside|button|input|select|textarea|th|label|pre|ol|code)\b([^>]*)>/gi;
  let hit;

  // The text of an element, read from where it opens to its matching close.
  // Good enough for these artboards, which never nest a heading in a
  // heading or a button in a button.
  const closingText = (tag, from) => {
    const end = html.indexOf(`</${tag}>`, from);
    return end === -1 ? "" : textOf(html.slice(from, end)).slice(0, 100);
  };

  while ((hit = re.exec(html))) {
    const [whole, rawTag, attrs] = hit;
    const tag = rawTag.toLowerCase();
    const at = hit.index;
    const after = at + whole.length;
    const label = /aria-label="([^"]+)"/.exec(attrs)?.[1];
    const placeholder = /placeholder="([^"]+)"/.exec(attrs)?.[1];
    const value = /value="([^"]+)"/.exec(attrs)?.[1];
    const type = /type="([^"]+)"/.exec(attrs)?.[1];

    if (tag === "section" || tag === "aside") {
      if (label) found.push({ at, line: `  [${tag}] ${label}` });
    } else if (/^h[123]$/.test(tag)) {
      const text = closingText(tag, after);
      if (text) found.push({ at, line: `    ${tag.toUpperCase()}  ${text}` });
    } else if (tag === "th") {
      const text = closingText(tag, after);
      if (text) found.push({ at, line: `      col: ${text}` });
    } else if (tag === "button") {
      const text = closingText(tag, after);
      if (text && !CHROME.test(text)) found.push({ at, line: `    [button] ${text}` });
    } else if (tag === "label") {
      const text = closingText(tag, after);
      if (text) found.push({ at, line: `    label: ${text}` });
    } else if (tag === "pre" || tag === "code") {
      const text = closingText(tag, after);
      if (text && text.length > 12) found.push({ at, line: `    code: ${text}` });
    } else if (tag === "ol") {
      const text = closingText(tag, after);
      if (text) found.push({ at, line: `    list: ${text}` });
    } else {
      found.push({
        at,
        line: `    <${tag}${type ? ` type=${type}` : ""}> ${placeholder ?? value ?? label ?? ""}`.trimEnd(),
      });
    }
  }

  found.sort((a, b) => a.at - b.at);
  // The nav repeats on every artboard; one copy of a line is enough.
  return [...new Set(found.map((entry) => entry.line))];
}

const specs = files.map((name) => {
  const html = readFileSync(join(dir, name), "utf8");
  const body = html.slice(html.indexOf("<x-dc>"));

  return {
    artboard: basename(name, ".dc.html"),
    title: /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "",
    colours: [...new Set([...valuesOf(body, "background"), ...valuesOf(body, "background-color"), ...valuesOf(body, "color"), ...valuesOf(body, "border")])]
      .filter((value) => /#[0-9a-f]{3,8}/i.test(value))
      .map((value) => value.match(/#[0-9a-f]{3,8}/i)[0].toLowerCase())
      .filter((value, index, all) => all.indexOf(value) === index),
    fonts: [...new Set(valuesOf(body, "font-family").map((f) => f.split(",")[0].replace(/['"]/g, "")))],
    fontSizes: valuesOf(body, "font-size").sort((a, b) => parseFloat(b) - parseFloat(a)),
    radii: [...new Set(valuesOf(body, "border-radius"))],
    outline: outline(body),
  };
});

if (asJson) {
  console.log(JSON.stringify(specs, null, 2));
} else {
  for (const spec of specs) {
    console.log(`\n=== ${spec.artboard} :: ${spec.title}`);
    console.log(`colours  ${spec.colours.join(" ")}`);
    console.log(`fonts    ${spec.fonts.join(" | ")}`);
    console.log(`sizes    ${spec.fontSizes.join(" ")}`);
    console.log(`radii    ${spec.radii.join(" ")}`);
    console.log(spec.outline.join("\n"));
  }
  console.log(`\n${specs.length} artboard(s).`);
}
