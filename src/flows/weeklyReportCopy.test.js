import { describe, it, expect } from "vitest";
import {
  plural,
  intro,
  headline,
  subline,
  topClause,
  suggestion,
  showsBusiest,
} from "./weeklyReportCopy";

const week = (over = {}) => ({
  weekNumber: 1,
  name: "Ola",
  gained: 12,
  total: 148,
  lost: 1,
  likes: 34,
  characters: 2,
  highlights: 3,
  topCharacter: "Urokojin",
  topLikes: 19,
  ...over,
});

describe("plural", () => {
  it("keeps one singular", () => {
    expect(plural(1, "subscriber", "subscribers")).toBe("1 subscriber");
    expect(plural(1, "person", "people")).toBe("1 person");
  });

  it("makes everything else plural, zero included", () => {
    expect(plural(0, "subscriber", "subscribers")).toBe("0 subscribers");
    expect(plural(3, "person", "people")).toBe("3 people");
  });
});

describe("intro", () => {
  it("explains itself in week one", () => {
    expect(intro(week())).toContain("your first weekly report");
  });

  it("never says first again", () => {
    for (const weekNumber of [2, 3, 4, 52]) {
      expect(intro(week({ weekNumber }))).toBe("");
    }
  });
});

describe("headline", () => {
  it("leads with growth when there is growth", () => {
    expect(headline(week())).toEqual({ label: "You gained", value: "12 subscribers" });
  });

  it("leads with the total when nothing was gained", () => {
    expect(headline(week({ gained: 0, total: 152 }))).toEqual({
      label: "You have",
      value: "152 subscribers",
    });
  });

  it("does not print a headline of one as a plural", () => {
    expect(headline(week({ gained: 1 })).value).toBe("1 subscriber");
  });
});

describe("subline", () => {
  it("reports the people who left", () => {
    expect(subline(week())).toBe("148 in total. 1 person left.");
  });

  it("pluralises them", () => {
    expect(subline(week({ lost: 3 }))).toBe("148 in total. 3 people left.");
  });

  it("says nothing about leaving when nobody left", () => {
    expect(subline(week({ lost: 0 }))).toBe("148 in total.");
  });

  it("calls a flat week flat", () => {
    expect(subline(week({ gained: 0, lost: 0 }))).toBe("No change this week.");
  });

  it("drops the total when the headline already carries it", () => {
    expect(subline(week({ gained: 0, lost: 2 }))).toBe("2 people left.");
  });
});

describe("topClause", () => {
  // The bug this whole file exists for.
  it("claims the lead only when the lead is real", () => {
    expect(topClause({ topLikes: 19, likes: 34 })).toBe("more than everything else put together");
  });

  it("will not claim it on a nose", () => {
    expect(topClause({ topLikes: 5, likes: 11 })).toBe("your strongest this week");
  });

  it("says nothing at all when the character barely featured", () => {
    expect(topClause({ topLikes: 2, likes: 34 })).toBe("");
  });

  it("holds at the exact boundary", () => {
    // 17 of 34 is half, which is not more than the rest.
    expect(topClause({ topLikes: 17, likes: 34 })).toBe("your strongest this week");
    expect(topClause({ topLikes: 18, likes: 34 })).toBe("more than everything else put together");
  });

  it("says nothing when there were no likes", () => {
    expect(topClause({ topLikes: 0, likes: 0 })).toBe("");
  });
});

describe("suggestion", () => {
  it("names the character and the true clause", () => {
    const { title, body } = suggestion(week());
    expect(title).toBe("One thing to try this week");
    expect(body).toContain("Urokojin took 19 of your 34 likes, more than everything else put together.");
  });

  it("never prints the strong claim when it is false", () => {
    const { body } = suggestion(week({ topLikes: 5, likes: 11 }));
    expect(body).not.toContain("more than everything else put together");
    expect(body).toContain("your strongest this week");
  });

  it("notices a week with no new characters", () => {
    const { body } = suggestion(week({ characters: 0 }));
    expect(body).toContain("You added no characters");
  });

  it("changes shape entirely on a dead week", () => {
    const { title, body } = suggestion(
      week({ likes: 0, characters: 0, highlights: 0, topLikes: 0, topCharacter: null })
    );
    expect(title).toBe("A quiet week");
    expect(body).toContain("That happens.");
    expect(body).not.toContain("0 of your 0 likes");
  });

  it("speaks to a week that published but got nothing back", () => {
    const { body } = suggestion(week({ likes: 0, topLikes: 0, topCharacter: null, characters: 1 }));
    expect(body).toContain("You added 1 character and nothing was liked yet");
  });
});

describe("showsBusiest", () => {
  it("shows the panel when something was liked", () => {
    expect(showsBusiest(week())).toBe(true);
  });

  it("removes it rather than print a zero", () => {
    expect(showsBusiest(week({ topLikes: 0 }))).toBe(false);
    expect(showsBusiest(week({ topCharacter: null }))).toBe(false);
  });
});

// Everything below was found by the checker after the first pass. Each one
// is a sentence that was grammatically broken on input a real creator can
// produce, which is the same class of bug this file was written to end.
describe("the plurals the first pass missed", () => {
  it("does not say 1 likes", () => {
    const { body } = suggestion(week({ likes: 1, topLikes: 1 }));
    expect(body).not.toContain("1 likes");
    expect(body).toContain("Urokojin took your only like this week.");
  });

  it("does not say 1 subscribers, in any of the four places that say it", () => {
    const bodies = [
      suggestion(week({ total: 1, likes: 0, characters: 0, highlights: 0, topLikes: 0 })).body,
      suggestion(week({ total: 1, characters: 0 })).body,
      suggestion(week({ total: 1, likes: 0, topLikes: 0, topCharacter: null, characters: 1 })).body,
      suggestion(week({ total: 1, likes: 0, topLikes: 0, topCharacter: null, highlights: 2 })).body,
    ];
    for (const body of bodies) {
      expect(body).not.toContain("1 subscribers");
      expect(body).toContain("1 subscriber");
    }
  });

  it("agrees the verb with the one subscriber", () => {
    const { body } = suggestion(week({ total: 1, characters: 0 }));
    expect(body).toContain("your 1 subscriber hears from you");
    const many = suggestion(week({ total: 148, characters: 0 }));
    expect(many.body).toContain("your 148 subscribers hear from you");
  });

  it("counts a single character singular", () => {
    const { body } = suggestion(
      week({ likes: 0, topLikes: 0, topCharacter: null, characters: 1 })
    );
    expect(body).toContain("You added 1 character and");
  });
});

describe("figures that arrive as strings", () => {
  // COUNT(*) is bigint, and postgres.js hands bigint back as a string, so
  // "1" === 1 is false and the very first subscriber read "1 subscribers".
  it("treats a string one as singular", () => {
    expect(plural("1", "subscriber", "subscribers")).toBe("1 subscriber");
    expect(headline({ gained: "1", total: "1" }).value).toBe("1 subscriber");
    expect(subline({ gained: 0, total: "1", lost: "1" })).toBe("1 person left.");
  });

  it("still pluralises a string many", () => {
    expect(plural("12", "subscriber", "subscribers")).toBe("12 subscribers");
  });
});

describe("likes with no character to credit them to", () => {
  // A character deleted or renamed mid-week leaves likes with no name on
  // them. The fall-through used to assert nothing was liked, over the top
  // of real likes.
  it("never claims nothing was liked when something was", () => {
    const cases = [
      week({ likes: 12, topLikes: 6, topCharacter: null, characters: 2 }),
      week({ likes: 12, topLikes: 0, topCharacter: "Mira", characters: 0 }),
      week({ likes: 1, topLikes: 0, topCharacter: null, characters: 0 }),
    ];
    for (const w of cases) {
      const { body } = suggestion(w);
      expect(body).not.toContain("nothing was liked");
      expect(body).not.toContain("Nothing was liked");
      expect(body).not.toContain("nothing was liked yet");
    }
  });

  it("reports the likes it cannot attribute", () => {
    const { body } = suggestion(week({ likes: 12, topLikes: 0, topCharacter: null, characters: 0 }));
    expect(body).toContain("Your page took 12 likes this week.");
  });

  it("keeps the singular there too", () => {
    const { body } = suggestion(week({ likes: 1, topLikes: 0, topCharacter: null, characters: 0 }));
    expect(body).toContain("Your page took 1 like this week.");
  });
});
