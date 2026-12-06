// Turning what a print shop said on its application into what the pricing
// engine reads.
//
// These are two different vocabularies on purpose. The application asks a
// print shop the questions a print shop answers: which shapes do you make,
// what does a mono page cost, what does a colour page cost, what do you
// charge to saddle stitch, to perfect bind, to pack a parcel. printer_costs
// holds what the engine needs to price an order: a cost for each copy, a
// cost for each page, and packaging once for the whole parcel.
//
// Nothing here is guessed. book_formats records whether a format is colour
// and how it is bound, so the format itself says which of the shop's five
// numbers apply to it.

// What a shop ticked, and what we actually sell.
//
// The application offers eight shapes in the language a shop uses. The
// catalogue holds three, named by trim size. Three of the eight are the
// same thing under a different name: a shop that ticks "trade" has quoted
// for the 6 x 9in paperback. The other five are real shapes nobody can
// order from us yet, so a shop that ticks only those has told us something
// true that we have nothing to do with.
//
// Written out rather than matched on the millimetres. The two lists are
// written by different hands for different readers, and a clever match
// would start pairing things on its own the day somebody adds a format.
export const CATALOGUE_FOR = {
  trade: "pb-6x9-bw",
  digest: "pb-55x85-bw",
  comic: "comic-6625x1025",
};

// Which of the shop's numbers this format is asking for.
//
// A colour format is priced off the colour page, a mono one off the mono
// page, and the binding decides which of the two binding prices applies.
// Returns minor units, since that is how both sides store money.
export const bandFrom = ({ application, format }) => ({
  unitCostMinor:
    format.binding === "saddle" ? application.priceSaddleMinor : application.pricePerfectMinor,
  perPageMinor:
    format.colour === "colour" ? application.priceColourMinor : application.priceMonoMinor,
  packagingMinor: application.pricePackMinor,
});

// Can this shop actually make this format, at every length we would sell?
//
// printer_costs has no page dimension: a band says "I will make this format
// at the price below", for any book in the catalogue's range. So a shop
// whose own range stops short of that cannot hold a band for it. The 6 x 9
// paperback runs to 828 pages, and a shop that said it tops out at 320 must
// not end up quoted for a 600 page novel.
//
// This matters more than it looks because of how bandFor picks: ties go to
// the dearest band, so a band nobody can honour does not sit there unused,
// it raises the floor on every book of that format.
export const canMake = ({ application, format }) =>
  Number.isFinite(application.minPages) &&
  Number.isFinite(application.maxPages) &&
  application.minPages <= format.minPages &&
  application.maxPages >= format.maxPages;

// Everything the approval needs to know, worked out before it writes
// anything: the bands to create, and the reason for each format left out.
//
// Said rather than silently dropped. A shop that ticked six formats and got
// one band is going to ask why, and "we do not sell that shape yet" and
// "your page range does not cover it" are different answers with different
// things to do about them.
export const costsFor = ({ application, formats }) => {
  const bySlug = new Map((formats ?? []).map((row) => [row.slug, row]));
  const ticked = Array.isArray(application?.formats) ? application.formats : [];

  const bands = [];
  const skipped = [];

  for (const applied of ticked) {
    const slug = CATALOGUE_FOR[applied];

    if (!slug) {
      skipped.push({ applied, why: "we do not sell that shape yet" });
      continue;
    }

    const format = bySlug.get(slug);
    if (!format) {
      skipped.push({ applied, slug, why: `the catalogue has no ${slug}` });
      continue;
    }

    if (!format.enabled) {
      skipped.push({ applied, slug, why: `${format.name} is turned off` });
      continue;
    }

    if (!canMake({ application, format })) {
      skipped.push({
        applied,
        slug,
        why:
          `${format.name} runs to ${format.minPages} to ${format.maxPages} pages ` +
          `and they make ${application.minPages} to ${application.maxPages}`,
      });
      continue;
    }

    bands.push({
      formatSlug: slug,
      // The application asks for one set of prices, not a ladder, so this is
      // one band from a single copy upwards. A shop that wants a cheaper
      // rate for fifty gets that entered by hand, which is what the costs
      // screen is for.
      minQuantity: 1,
      ...bandFrom({ application, format }),
      // A placeholder, so approving a shop does not change what anything
      // costs until somebody has looked at the numbers.
      //
      // These are the shop's own figures, typed by the shop, so calling
      // them a placeholder understates them: this table uses the word for
      // our own guess at printing costs before anybody has quoted. The
      // reason it is the right setting anyway is what the flag does rather
      // than what it is called. A placeholder cannot produce a sellable
      // price, and bandFor gives ties to the dearest band, so a real band
      // written here would be live the moment it was saved: the floor under
      // every book of this format would move, on the strength of an
      // application nobody has read twice.
      //
      // So the band arrives filled in and switched off. Confirming it is
      // the existing costs screen, which already turns a placeholder into a
      // real quote and stamps quoted_at when it does.
      isPlaceholder: true,
      notes: `From application ${application.id}, not yet confirmed`,
    });
  }

  return { bands, skipped };
};
