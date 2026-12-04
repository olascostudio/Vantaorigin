import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { globSync } from "node:fs";

// The house rules about words, enforced instead of remembered.
//
// Every one of these was a real mistake somebody had to spot by reading.
// A dash slipped into a screen three times before this test existed.

const FILES = globSync("src/**/*.{js,jsx}", { cwd: process.cwd() }).filter(
  (f) => !f.includes(".test."),
);

const linesOf = (file) =>
  readFileSync(file, "utf8")
    .split("\n")
    .map((text, at) => ({ text, at: at + 1 }))
    // A comment is for us, not for anybody using the thing.
    .filter(({ text }) => !/^\s*(\/\/|\*|\/\*)/.test(text));

const hits = (re) => {
  const found = [];
  for (const file of FILES) {
    for (const { text, at } of linesOf(file)) {
      if (re.test(text)) found.push(`${file}:${at}  ${text.trim().slice(0, 88)}`);
    }
  }
  return found;
};

describe("the words in the interface", () => {
  it("uses no em dashes or en dashes", () => {
    expect(hits(/[\u2013\u2014]/)).toEqual([]);
  });

  it("has no placeholder text left in it", () => {
    expect(hits(/\b(lorem ipsum|TBD|FIXME|XXX+|TODO:)\b/i)).toEqual([]);
  });

  it("does not shout at anybody", () => {
    expect(hits(/[>"]\s*[A-Z][A-Z ]{9,}[.!]?\s*[<"]/)).toEqual([]);
  });

  it("writes naira as a symbol rather than an entity or a code", () => {
    expect(hits(/&#8358;|\bNGN\s?[0-9]/)).toEqual([]);
  });

  it("has no doubled word, like the the", () => {
    expect(hits(/\b(the|a|an|and|is|to|of|it|that|for)\s+\1\b/i)).toEqual([]);
  });
});
