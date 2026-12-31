// Every sentence in the weekly report that depends on the week's numbers.
//
// This file exists because of one line. The report used to say:
//
//   {topCharacter} got {topLikes} of your {likes} likes, more than
//   everything else put together.
//
// The numbers were interpolated and the claim was typed. So the week a
// character took 5 of 34 likes, that email told a creator something false,
// in their inbox, with their own name at the top. A template may hold
// labels, which are true forever, and must not hold claims, which are
// true only for the week that produced them.
//
// So every clause that asserts something is computed here and returns ""
// when it cannot be justified, and the report prints whatever comes back.
// Nothing in the JSX decides what is true.

// "1 subscriber", "12 subscribers". The old template had the plural
// spelled into the string, so a week with one new reader read
// "1 subscribers" and a week that lost three read "3 person left".
//
// Number() rather than a bare === 1, because these figures arrive from
// COUNT(*) and postgres returns bigint, which postgres.js hands back as a
// string. "1" === 1 is false, so without this the very first subscriber
// would still have read "1 subscribers" once it was wired to real data.
export const plural = (count, one, many) =>
  `${count} ${Number(count) === 1 ? one : many}`;

// Only the first report explains what a weekly report is. Every one after
// it opens on the number, because a reader who has had four of these does
// not need to be told again what Monday means, and being told anyway is
// how an automated letter starts to feel automated.
export function intro({ weekNumber, name }) {
  if (weekNumber !== 1) return "";
  return `Hi ${name}, this is your first weekly report. It is a short summary of how your page did last week, sent on Mondays. Here is week one.`;
}

// The headline figure. Growth leads when there is growth. On a flat week
// "You gained 0 subscribers" under a 44px headline is a weekly reminder
// of nothing happening, so the total leads instead: still true, still
// theirs, and not an accusation.
export function headline({ gained, total }) {
  if (gained > 0) {
    return { label: "You gained", value: plural(gained, "subscriber", "subscribers") };
  }
  return { label: "You have", value: plural(total, "subscriber", "subscribers") };
}

// The line under the headline. It reports people leaving, which most
// weekly emails quietly drop: hiding it is how a creator discovers their
// list is shrinking three months late. It is dropped only when it is
// zero, where there is nothing to report rather than something to hide.
export function subline({ gained, total, lost }) {
  const bits = [];
  if (gained > 0) bits.push(`${total} in total.`);
  if (lost > 0) bits.push(`${plural(lost, "person", "people")} left.`);
  if (bits.length === 0) return "No change this week.";
  return bits.join(" ");
}

// The goal. Random, but not random every time it is rendered: the seed
// is the creator and the week, so the letter in the inbox, the web view
// of it and a resend all show the same goal. Math.random() here would
// mean a creator who opened the same email twice was set two different
// targets, which is worse than no goal at all.
const seedFrom = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const randomFrom = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// An integer somewhere in the band, inclusive, never below one.
//
// Number(x) || 1 catches a NaN and a zero but not an Infinity, and an
// infinite band makes hi - lo a NaN of its own, which arrives in
// somebody's inbox as the literal word "NaN". A figure that is not a
// real number is not a target.
const real = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback);

const pick = (rand, low, high) => {
  const lo = Math.max(1, Math.round(real(low, 1)));
  const hi = Math.max(lo, Math.round(real(high, lo)));
  return lo + Math.floor(rand() * (hi - lo + 1));
};

// A share of what somebody has, held between a floor and a ceiling.
// A plain percentage breaks at both ends: a fifth of eight people is two,
// which is no goal at all, and a fifth of twelve thousand is 2,400 in a
// week, which nobody does. The floor stops the first, the ceiling the
// second.
const SHARE_FLOOR = [3, 8];
const SHARE_CEILING = [40, 150];

const held = ([low, high], floor, ceiling) => {
  const top = Math.min(Math.max(high, floor[1]), ceiling[1]);
  const bottom = Math.min(Math.max(low, floor[0]), ceiling[0]);
  // The two ends are clamped apart, so a band that arrives inverted
  // would leave inverted, and a band is not a band once its floor sits
  // above its roof.
  return [Math.min(bottom, top), top];
};

// Likes compound, which a fixed multiple did not account for. Taking 1.8
// times last week is a fair week's work at thirty likes and impossible at
// three thousand, and because this week's target becomes next week's
// baseline, a creator who keeps hitting it is eventually set a number no
// week could reach. So the lift shrinks as the figure it applies to
// grows: close to its full size on a small page, close to flat on a large
// one, a real week's work on either.
const LIFT_HALVES_AT = 200;
const lift = (likes, most) => 1 + most / (1 + Math.max(0, Number(likes) || 0) / LIFT_HALVES_AT);

// Each target is a band rather than a figure, and the band is drawn from
// what this creator already has. "Get 100 new subscribers" to somebody
// with eight of them is not ambition, it is a number picked by a machine
// that did not look, and the week they miss it is the week they stop
// reading. A goal has to be reachable by the person being set it.
const GOALS = [
  {
    id: "share",
    fits: () => true,
    band: ({ total }) =>
      held([Math.round(total * 0.05), Math.round(total * 0.2)], SHARE_FLOOR, SHARE_CEILING),
    line: (n) => `Share your page somewhere you have not before, and bring in ${plural(n, "new subscriber", "new subscribers")}.`,
  },
  {
    id: "updates",
    // Two a month is what the free plan sends, so nobody is asked for more
    // than they have left.
    fits: ({ total, updatesLeft = 2 }) => Number(total) > 0 && updatesLeft > 0,
    band: ({ updatesLeft = 2 }) => [1, Math.min(3, updatesLeft)],
    line: (n) => `Send ${plural(n, "update", "updates")} to the people who already follow you.`,
  },
  {
    id: "publish",
    fits: () => true,
    band: () => [1, 3],
    line: (n) => `Publish ${plural(n, "new character", "new characters")} this week.`,
  },
  {
    id: "highlights",
    fits: () => true,
    band: () => [2, 5],
    line: (n) => `Post ${plural(n, "highlight", "highlights")} about work you have already made.`,
  },
  {
    id: "likes",
    fits: ({ likes }) => Number(likes) > 0,
    band: ({ likes }) => [
      Math.round(likes * lift(likes, 0.2)) + 1,
      Math.round(likes * lift(likes, 0.8)) + 2,
    ],
    line: (n) => `Beat last week, and take ${plural(n, "like", "likes")} across your page.`,
  },
];

// One goal a week, drawn from the ones that make sense for this creator.
export function goal(week) {
  const { weekNumber = 1, handle = "" } = week;
  const rand = randomFrom(seedFrom(`${handle}:${weekNumber}`));
  const eligible = GOALS.filter((g) => g.fits(week));
  const chosen = eligible[Math.floor(rand() * eligible.length)] || GOALS[0];
  const [low, high] = chosen.band(week);
  return { id: chosen.id, title: "Your goal this week", body: chosen.line(pick(rand, low, high)) };
}


// The busiest-character panel is removed on a week with no likes, rather
// than shown with a dash or a zero in it. A panel headed "your busiest
// character" with nothing in it is worse than no panel.
export const showsBusiest = ({ topCharacter, topLikes }) =>
  Boolean(topCharacter) && topLikes > 0;
