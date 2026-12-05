import { describe, it, expect, afterEach, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { api } from "./api.js";
import { priceBook, toMinor } from "./books.js";

// `api` had no put, and books.js called api.put to set a price. Pricing a
// book threw "api.put is not a function" on the one screen a creator has
// to use before they can sell anything, and it threw in the browser only:
// the build was clean, the page rendered, and nothing in the suite went
// near it. The first test here is the general form of that, so the next
// verb somebody reaches for is caught by a run rather than by a creator.

// From this file, not from wherever the runner was started. vite.config.js
// already learned this lesson for setupFiles; a relative "src" here made
// the whole sweep fall over when vitest ran from any other directory.
const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");

// A mention of api.head() in a comment, or the string "use api.head(path)"
// in a help message, is not a call. Strings and comments go before the
// scan so neither can fail a run for code that is fine.
const codeOnly = (source) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:/])\/\/[^\n]*/g, "$1")
    .replace(/'(?:\\.|[^'\\\n])*'/g, "''")
    .replace(/"(?:\\.|[^"\\\n])*"/g, '""');

// Matches api.put(, api?.put(, api .put( and api\n.put(, but not
// sdk.api.put( or myapi.put(, which are a different object.
const CALLS = /(?<![.\w$])api\s*\??\.\s*([A-Za-z_$][\w$]*)\s*\(/g;

const sourcesUnder = (dir) => {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...sourcesUnder(path));
    else if (/\.(js|jsx)$/.test(entry.name) && !/\.test\./.test(entry.name)) found.push(path);
  }
  return found;
};

describe("every verb the app reaches for is one the client has", () => {
  it("no file calls an api method that does not exist", () => {
    const missing = [];
    for (const file of sourcesUnder(SRC)) {
      const source = codeOnly(readFileSync(file, "utf8"));
      for (const call of source.matchAll(CALLS)) {
        if (typeof api[call[1]] !== "function") {
          const line = source.slice(0, call.index).split("\n").length;
          missing.push(`${file.replace(SRC, "src")}:${line} calls api.${call[1]}()`);
        }
      }
    }
    expect(missing, `api has ${Object.keys(api).join(", ")}`).toEqual([]);
  });

  it("carries the verbs the API's own routes use", () => {
    for (const verb of ["get", "post", "put", "patch", "delete"]) {
      expect(api[verb], `api.${verb} is missing`).toBeTypeOf("function");
    }
  });
});

// The sweep above proves the method exists. These prove it is wired to the
// right verb and that the body is the shape the route will accept: a put
// that quietly sent POST, or sent a number where the route demands a
// string of digits, would pass the sweep and still fail every save.
describe("pricing a book", () => {
  afterEach(() => vi.unstubAllGlobals());

  const answering = (body = {}, status = 200) =>
    vi.fn(async () => ({ ok: status < 400, status, json: async () => body }));

  // What StudioPricing actually passes: toMinor's output, never a number.
  const PRICE = toMinor("14350");

  it("sends what the route accepts, not a tidier-looking number", () => {
    // api/src/routes/books.js:286 is z.string().trim().regex(/^\d{1,15}$/).
    // A number is refused with 400. If toMinor is ever 'cleaned up' to
    // return one, this is the line that should go red.
    expect(PRICE).toBeTypeOf("string");
    expect(PRICE).toMatch(/^\d{1,15}$/);
    expect(PRICE).toBe("1435000");
  });

  it("sends a PUT to the price route, with the price in the body", async () => {
    const fetched = answering({ sellable: true, waitingOn: [] });
    vi.stubGlobal("fetch", fetched);

    await priceBook("bk_912", "NG", PRICE);

    expect(fetched).toHaveBeenCalledTimes(1);
    const [url, sent] = fetched.mock.calls[0];
    expect(String(url)).toContain("/me/books/bk_912/price");
    expect(sent.method).toBe("PUT");
    expect(JSON.parse(sent.body)).toEqual({ countryCode: "NG", retailMinor: PRICE });
    expect(sent.headers["Content-Type"]).toBe("application/json");
    expect(sent.credentials).toBe("include");
  });

  it("escapes a public id rather than pasting it into the path", async () => {
    const fetched = answering({ sellable: true });
    vi.stubGlobal("fetch", fetched);

    await priceBook("bk 9/12", "GB", PRICE);

    expect(String(fetched.mock.calls[0][0])).toContain("/me/books/bk%209%2F12/price");
  });

  it("raises what the API said, and keeps what it sent alongside it", async () => {
    // The real refusal from that route: 409, with the floor attached so a
    // caller can say what the price should have been.
    vi.stubGlobal(
      "fetch",
      answering({ error: "That is below the floor", floorMinor: 500000, currency: "NGN" }, 409),
    );

    await expect(priceBook("bk_912", "NG", "10000")).rejects.toMatchObject({
      message: "That is below the floor",
      status: 409,
      data: { floorMinor: 500000, currency: "NGN" },
    });
  });
});
