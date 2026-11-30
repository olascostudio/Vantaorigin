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
export const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

// Only the first report explains what a weekly report is. Every one after
// it opens on the number, because a reader who has had four of these does
// not need to be told again what Monday means, and being told anyway is
// how an automated letter starts to feel automated.
export function intro({ weekNumber, name }) {
  if (weekNumber !== 1) return "";
  return `Hi ${name}, this is your first weekly report. Every Monday you will get a short summary of how your page did the week before. Here is week one.`;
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

// How the top character did, said only as strongly as the numbers allow.
// Three outcomes, and the empty one matters most: when a character leads
// by a nose there is no phrase for it that is both true and worth
// printing, so nothing is printed.
export function topClause({ topLikes, likes }) {
  if (likes <= 0 || topLikes <= 0) return "";
  const rest = likes - topLikes;
  if (topLikes > rest) return "more than everything else put together";
  if (topLikes * 3 >= likes) return "your strongest this week";
  return "";
}

// The one suggestion, picked from what actually happened. The old version
// gave the same advice every week regardless of the data, which is a tip
// of the week wearing a report's clothes.
export function suggestion({ likes, characters, highlights, topCharacter, topLikes, total }) {
  if (likes === 0 && characters === 0 && highlights === 0) {
    return {
      title: "A quiet week",
      body: `Nothing new went up and nothing was liked. That happens. Your ${total} subscribers are still there, and the quickest way back is one highlight on a character you already have.`,
    };
  }

  if (topCharacter && topLikes > 0) {
    const clause = topClause({ topLikes, likes });
    const opening = clause
      ? `${topCharacter} took ${topLikes} of your ${likes} likes, ${clause}.`
      : `${topCharacter} took ${topLikes} of your ${likes} likes.`;
    const follow =
      characters === 0
        ? `You added no characters, and your ${total} subscribers hear from you when you do.`
        : "A highlight about how you made them tends to bring the rest of your page along with it.";
    return { title: "One thing to try this week", body: `${opening} ${follow}` };
  }

  if (characters > 0) {
    return {
      title: "One thing to try this week",
      body: `You added ${plural(characters, "character", "characters")} and nothing was liked yet. A highlight saying what they are gives your ${total} subscribers a reason to look.`,
    };
  }

  return {
    title: "A quiet week",
    body: `Nothing was liked this week. Your ${total} subscribers are still there, and one highlight on a character you already have is the quickest way back.`,
  };
}

// The busiest-character panel is removed on a week with no likes, rather
// than shown with a dash or a zero in it. A panel headed "your busiest
// character" with nothing in it is worse than no panel.
export const showsBusiest = ({ topCharacter, topLikes }) =>
  Boolean(topCharacter) && topLikes > 0;
