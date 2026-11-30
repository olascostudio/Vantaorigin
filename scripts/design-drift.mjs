// Every colour spelled out in a component that the design system does not
// know about.
//
// This exists because of a specific failure. Creator Studio had a measured
// palette sitting in a mockup, and the screens were built in a different
// one, because nothing stopped a component writing #a855f7 by hand. A token
// is only a token if using something else is visible.
//
//   node scripts/design-drift.mjs            report
//   node scripts/design-drift.mjs --strict   exit 1 if anything is off-palette
//   node scripts/design-drift.mjs src/pages/StudioEmbed.jsx
//
// Known-good colours are every hex in tailwind.config.js. A file may opt out
// with a line containing `design-drift: allow` (for one-off brand assets).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const args = process.argv.slice(2);
const strict = args.includes("--strict");
const targets = args.filter((arg) => !arg.startsWith("--"));

const config = readFileSync(join(root, "tailwind.config.js"), "utf8");
const known = new Set((config.match(/#[0-9a-fA-F]{3,8}/g) ?? []).map((hex) => hex.toLowerCase()));

// Shorthand and longhand of the same colour are the same colour.
const widen = (hex) =>
  hex.length === 4
    ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
    : hex.length === 9
      ? hex.slice(0, 7)
      : hex;

for (const hex of [...known]) known.add(widen(hex));

function walk(path, found = []) {
  if (statSync(path).isFile()) {
    if (/\.(jsx?|tsx?|css)$/.test(path)) found.push(path);
    return found;
  }
  for (const entry of readdirSync(path)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    walk(join(path, entry), found);
  }
  return found;
}

const files = (targets.length ? targets : ["src"]).flatMap((target) => walk(join(root, target)));

const offences = [];

for (const file of files) {
  const text = readFileSync(file, "utf8");
  if (text.includes("design-drift: allow")) continue;

  text.split(/\r?\n/).forEach((line, index) => {
    if (line.includes("design-drift: allow")) return;
    // Not preceded by &, or every HTML numeric entity is a colour: the
    // naira sign is &#8358; and "8358" is six valid hex digits short of an
    // argument. This cost a round of false positives to notice.
    for (const hex of line.match(/(?<!&)#[0-9a-fA-F]{3,8}\b/g) ?? []) {
      const colour = widen(hex.toLowerCase());
      if (known.has(colour) || known.has(hex.toLowerCase())) continue;
      offences.push({
        file: relative(root, file).replace(/\\/g, "/"),
        line: index + 1,
        hex,
        source: line.trim().slice(0, 100),
      });
    }
  });
}

const byFile = new Map();
for (const offence of offences) {
  if (!byFile.has(offence.file)) byFile.set(offence.file, []);
  byFile.get(offence.file).push(offence);
}

const ranked = [...byFile.entries()].sort((a, b) => b[1].length - a[1].length);

for (const [file, list] of ranked) {
  console.log(`\n${file}  (${list.length})`);
  for (const offence of list) console.log(`  ${offence.line}: ${offence.hex}  ${offence.source}`);
}

const colours = new Set(offences.map((offence) => widen(offence.hex.toLowerCase())));
console.log(
  `\n${offences.length} off-palette colour${offences.length === 1 ? "" : "s"}, ` +
    `${colours.size} distinct, across ${byFile.size} file${byFile.size === 1 ? "" : "s"}.`
);
console.log(`${known.size} colours are known to tailwind.config.js.`);

if (strict && offences.length) process.exit(1);
