// Turning a shop's own quoted prices into cost bands the engine can read.
//
// This is money, and it is money in two directions: a band too low and the
// creator loses on every sale, a band too high and the book will not go on
// sale at all. So the mapping is tested on its own, with no database
// anywhere near it.
//
// Nothing here imports db/client.js, so this file needs none of the PGlite
// teardown the route tests do.
import { test } from "node:test";
import assert from "node:assert/strict";

const { CATALOGUE_FOR, bandFrom, canMake, costsFor } = await import(
  "../src/distribution/application-costs.js"
);

// The three the catalogue actually sells, as migration 0032 seeds them.
const COMIC = {
  slug: "comic-6625x1025",
  name: "6.625 x 10.25in full colour comic",
  colour: "colour",
  binding: "saddle",
  minPages: 16,
  maxPages: 64,
  enabled: true,
};
const TRADE = {
  slug: "pb-6x9-bw",
  name: "6 x 9in B&W paperback",
  colour: "bw",
  binding: "perfect",
  minPages: 24,
  maxPages: 828,
  enabled: true,
};
const DIGEST = {
  slug: "pb-55x85-bw",
  name: "5.5 x 8.5in B&W paperback",
  colour: "bw",
  binding: "perfect",
  minPages: 24,
  maxPages: 828,
  enabled: true,
};
const CATALOGUE = [COMIC, TRADE, DIGEST];

// A shop with the fixture's prices: 18 naira a mono page, 55 a colour page,
// 400 to saddle stitch, 900 to perfect bind, 250 to pack. In kobo.
const SHOP = {
  id: "app-1",
  formats: ["comic", "trade", "a5"],
  minPages: 8,
  maxPages: 900,
  priceMonoMinor: 1800,
  priceColourMinor: 5500,
  priceSaddleMinor: 40000,
  pricePerfectMinor: 90000,
  pricePackMinor: 25000,
};

// The format says which of the five numbers it wants. This is the whole
// reason none of it is guessed.
test("a colour saddle format is priced off the colour page and the stitch", () => {
  assert.deepEqual(bandFrom({ application: SHOP, format: COMIC }), {
    unitCostMinor: 40000,
    perPageMinor: 5500,
    packagingMinor: 25000,
  });
});

test("a mono perfect format is priced off the mono page and the binding", () => {
  assert.deepEqual(bandFrom({ application: SHOP, format: TRADE }), {
    unitCostMinor: 90000,
    perPageMinor: 1800,
    packagingMinor: 25000,
  });
});

// Getting these two the wrong way round is the expensive mistake available
// here: a comic priced off the mono page is less than a third of the real
// cost, and every copy sold would lose the difference.
test("the colour page and the mono page are not interchangeable", () => {
  const comic = bandFrom({ application: SHOP, format: COMIC });
  const trade = bandFrom({ application: SHOP, format: TRADE });
  assert.notEqual(comic.perPageMinor, trade.perPageMinor);
  assert.ok(comic.perPageMinor > trade.perPageMinor, "colour costs more than mono");
  assert.ok(trade.unitCostMinor > comic.unitCostMinor, "perfect binding costs more than a stitch");
});

test("only the three shapes we sell have a format behind them", () => {
  assert.deepEqual(Object.keys(CATALOGUE_FOR).sort(), ["comic", "digest", "trade"]);
  for (const slug of Object.values(CATALOGUE_FOR)) {
    assert.ok(
      CATALOGUE.some((format) => format.slug === slug),
      `${slug} is not a format the catalogue has`
    );
  }
});

// A band has no page dimension, so holding one is a promise to print that
// format at any length in the catalogue's range.
test("a shop must cover the whole range the format is sold at", () => {
  assert.equal(canMake({ application: SHOP, format: COMIC }), true, "8 to 900 covers 16 to 64");
  assert.equal(
    canMake({ application: { ...SHOP, maxPages: 320 }, format: TRADE }),
    false,
    "320 pages does not cover a paperback that runs to 828"
  );
  assert.equal(
    canMake({ application: { ...SHOP, minPages: 32 }, format: COMIC }),
    false,
    "a shop that will not go below 32 cannot take a 16 page comic"
  );
});

test("a missing page range is not quietly treated as covering everything", () => {
  assert.equal(canMake({ application: { ...SHOP, maxPages: null }, format: COMIC }), false);
  assert.equal(canMake({ application: { ...SHOP, minPages: undefined }, format: COMIC }), false);
});

test("what a whole application comes to", () => {
  const { bands, skipped } = costsFor({ application: SHOP, formats: CATALOGUE });

  assert.equal(bands.length, 2, "comic and trade, not a5");
  assert.deepEqual(
    bands.map((band) => band.formatSlug).sort(),
    ["comic-6625x1025", "pb-6x9-bw"]
  );

  for (const band of bands) {
    assert.equal(band.minQuantity, 1, "one band from a single copy upwards");
    assert.equal(band.isPlaceholder, true, "filled in from the shop's figures, and switched off");
    assert.match(band.notes, /From application app-1, not yet confirmed/);
  }

  assert.equal(skipped.length, 1);
  assert.equal(skipped[0].applied, "a5");
  assert.match(skipped[0].why, /do not sell that shape yet/);
});

// Filled in, and switched off until somebody confirms them.
//
// A placeholder cannot produce a sellable price, and bandFor gives ties to
// the dearest band, so a real band here would go live the instant it was
// written: the floor under every book of this format would move on the
// strength of an application nobody had read twice. Approving a shop and
// changing what printing costs are two decisions, and this keeps them two.
test("the bands arrive switched off, so approving changes no prices", () => {
  const { bands } = costsFor({ application: SHOP, formats: CATALOGUE });
  assert.ok(bands.length > 0);
  assert.equal(
    bands.every((band) => band.isPlaceholder === true),
    true,
    "a band that went live on approval would move the floor with nobody looking"
  );
});

test("a shop whose pages fall short is told that, not just left out", () => {
  const short = { ...SHOP, maxPages: 320, formats: ["trade", "digest"] };
  const { bands, skipped } = costsFor({ application: short, formats: CATALOGUE });

  assert.equal(bands.length, 0, "both paperbacks run past 320 pages");
  assert.equal(skipped.length, 2);
  for (const one of skipped) {
    assert.match(one.why, /runs to 24 to 828 pages and they make 8 to 320/);
  }
});

test("a format that is turned off is not quoted against", () => {
  const off = CATALOGUE.map((format) =>
    format.slug === "comic-6625x1025" ? { ...format, enabled: false } : format
  );
  const { bands, skipped } = costsFor({ application: SHOP, formats: off });

  assert.deepEqual(bands.map((band) => band.formatSlug), ["pb-6x9-bw"]);
  assert.ok(skipped.some((one) => /is turned off/.test(one.why)));
});

test("a catalogue that has lost a format says so rather than throwing", () => {
  const { bands, skipped } = costsFor({ application: SHOP, formats: [TRADE] });
  assert.deepEqual(bands.map((band) => band.formatSlug), ["pb-6x9-bw"]);
  assert.ok(skipped.some((one) => /catalogue has no comic-6625x1025/.test(one.why)));
});

test("an application that ticked nothing we sell gets no bands and no crash", () => {
  const { bands, skipped } = costsFor({
    application: { ...SHOP, formats: ["a5", "a4", "mag", "letter", "square"] },
    formats: CATALOGUE,
  });
  assert.equal(bands.length, 0);
  assert.equal(skipped.length, 5);
});

test("an empty or missing format list is not a crash either", () => {
  assert.deepEqual(costsFor({ application: { ...SHOP, formats: [] }, formats: CATALOGUE }), {
    bands: [],
    skipped: [],
  });
  assert.deepEqual(costsFor({ application: { ...SHOP, formats: null }, formats: CATALOGUE }), {
    bands: [],
    skipped: [],
  });
  assert.deepEqual(costsFor({ application: SHOP, formats: null }).bands, []);
});
