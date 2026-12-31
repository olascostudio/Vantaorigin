import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { plural, intro, headline, subline, goal, showsBusiest } from "./weeklyReportCopy";

const week = (over = {}) => ({
  weekNumber: 1,
  name: "Ola",
  handle: "Vtgshadowscribe",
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

// The site is built without the api folder, so it cannot import the letter's
// own copy. Edit one and this says to edit the other.
it("says the same as the letter that is really sent", () => {
  const read = (path) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
  expect(read("src/flows/weeklyReportCopy.js")).toBe(read("api/src/emails/weekly-report-copy.js"));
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

  // COUNT(*) is bigint, and postgres.js hands bigint back as a string, so
  // "1" === 1 is false and the first subscriber read "1 subscribers".
  it("treats a string one as singular", () => {
    expect(plural("1", "subscriber", "subscribers")).toBe("1 subscriber");
    expect(plural("12", "subscriber", "subscribers")).toBe("12 subscribers");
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
    expect(headline({ gained: "1", total: "1" }).value).toBe("1 subscriber");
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

describe("the goal", () => {
  it("always asks for something, under one heading", () => {
    const g = goal(week());
    expect(g.title).toBe("Your goal this week");
    expect(g.body.length).toBeGreaterThan(10);
    expect(g.body.endsWith(".")).toBe(true);
  });

  // The same letter is rendered more than once: in the inbox, in a web
  // view of it, and again on a resend. Two different targets for one
  // email is worse than no target.
  it("gives the same goal every time the same week is rendered", () => {
    for (let i = 0; i < 20; i += 1) {
      expect(goal(week())).toEqual(goal(week()));
    }
  });

  it("does not give the same goal forever", () => {
    const bodies = new Set();
    for (let weekNumber = 1; weekNumber <= 30; weekNumber += 1) {
      bodies.add(goal(week({ weekNumber })).body);
    }
    expect(bodies.size).toBeGreaterThan(5);
  });

  it("gives two creators different goals in the same week", () => {
    const a = goal(week({ handle: "Vtgshadowscribe" }));
    const b = goal(week({ handle: "someone-else" }));
    const c = goal(week({ handle: "a-third-person" }));
    expect(new Set([a.body, b.body, c.body]).size).toBeGreaterThan(1);
  });

  // The reason the target is a band and not a number.
  it("never sets a target a small creator cannot reach", () => {
    for (let weekNumber = 1; weekNumber <= 200; weekNumber += 1) {
      const g = goal(week({ weekNumber, total: 8, likes: 2, characters: 1 }));
      const figure = Number(g.body.match(/\d+/)?.[0] ?? 0);
      expect(figure).toBeLessThanOrEqual(10);
      expect(figure).toBeGreaterThan(0);
    }
  });

  it("scales up for a creator who is further along", () => {
    const figures = [];
    for (let weekNumber = 1; weekNumber <= 200; weekNumber += 1) {
      const g = goal(week({ weekNumber, total: 5000, likes: 400 }));
      if (g.id === "share") figures.push(Number(g.body.match(/\d+/)[0]));
    }
    expect(figures.length).toBeGreaterThan(0);
    expect(Math.max(...figures)).toBeGreaterThan(50);
  });

  it("does not tell somebody with no audience to message their audience", () => {
    for (let weekNumber = 1; weekNumber <= 200; weekNumber += 1) {
      const g = goal(week({ weekNumber, total: 0, likes: 0, characters: 0 }));
      expect(g.id).not.toBe("updates");
      expect(g.id).not.toBe("likes");
      expect(g.body).not.toContain("already follow you");
    }
  });

  it("asks a creator to beat a week only when there was one to beat", () => {
    for (let weekNumber = 1; weekNumber <= 200; weekNumber += 1) {
      const g = goal(week({ weekNumber, likes: 0 }));
      expect(g.body).not.toContain("Beat last week");
    }
  });

  it("is grammatical and sane across every week and every size", () => {
    for (const size of [0, 1, 2, 8, 50, 148, 5000, 100000]) {
      for (let weekNumber = 1; weekNumber <= 60; weekNumber += 1) {
        const g = goal(week({ weekNumber, total: size, likes: size, characters: 0 }));
        expect(g.body).not.toContain("NaN");
        expect(g.body).not.toContain("undefined");
        expect(g.body).not.toMatch(/\b1 (new subscribers|updates|new characters|highlights|likes)\b/);
        expect(g.body).not.toMatch(/\b0 \w/);
      }
    }
  });

  it("survives a creator with no handle at all", () => {
    const g = goal({ weekNumber: 1, total: 0, likes: 0, characters: 0 });
    expect(g.title).toBe("Your goal this week");
    expect(g.body).not.toContain("undefined");
  });

  // The ceiling. The band was a straight percentage with nothing on top
  // of it, so a page with twelve thousand readers was told to bring in up
  // to 2,400 more inside one week.
  it("does not ask a large page for a week nobody could have", () => {
    for (const total of [1000, 12000, 500000]) {
      for (let weekNumber = 1; weekNumber <= 200; weekNumber += 1) {
        const g = goal(week({ weekNumber, total, likes: 0 }));
        if (g.id !== "share") continue;
        expect(Number(g.body.match(/\d+/)[0])).toBeLessThanOrEqual(150);
      }
    }
  });

  // And the pages below the ceiling are untouched by it: the cap must not
  // quietly flatten everybody onto the same target.
  it("still scales for the pages the ceiling does not reach", () => {
    const figures = [];
    for (let weekNumber = 1; weekNumber <= 200; weekNumber += 1) {
      const g = goal(week({ weekNumber, total: 148, likes: 0 }));
      if (g.id === "share") figures.push(Number(g.body.match(/\d+/)[0]));
    }
    expect(figures.length).toBeGreaterThan(0);
    expect(Math.min(...figures)).toBeGreaterThanOrEqual(7);
    expect(Math.max(...figures)).toBeLessThanOrEqual(30);
  });

  // The compounding, which the ceiling alone does not fix: each week's
  // likes target becomes next week's baseline, so a fixed multiple runs
  // away. At 1.8x a week, a creator starting on thirty likes and hitting
  // the target every week for a year is asked for about ten trillion.
  // The floor, which the ceiling test above does not cover. Take the
  // floor away and a page with eight readers is asked to bring in one
  // more, which is not a goal, it is a rounding error.
  it("still sets a real target for a page with almost nobody on it", () => {
    for (const total of [0, 1, 8]) {
      for (let weekNumber = 1; weekNumber <= 200; weekNumber += 1) {
        const g = goal(week({ weekNumber, total, likes: 0 }));
        if (g.id !== "share") continue;
        const figure = Number(g.body.split("bring in ")[1].split(" ")[0]);
        expect(figure).toBeGreaterThanOrEqual(3);
        expect(figure).toBeLessThanOrEqual(8);
      }
    }
  });

  // A figure that is not a real number is not a target. An infinite
  // count used to reach the creator's inbox as the literal word "NaN".
  it("never prints a non-number into somebody's inbox", () => {
    for (const likes of [Infinity, -Infinity, "Infinity", Number.MAX_SAFE_INTEGER, NaN, null]) {
      for (const total of [Infinity, 148, NaN, null]) {
        const g = goal(week({ weekNumber: 2, total, likes }));
        for (const rubbish of ["NaN", "Infinity", "undefined", "null", "e+"]) {
          expect(g.body).not.toContain(rubbish);
        }
      }
    }
  });

  it("does not let the likes target run away over a year of hitting it", () => {
    const topOf = (likes) => {
      let most = 0;
      for (let weekNumber = 1; weekNumber <= 60; weekNumber += 1) {
        const g = goal(week({ weekNumber, likes, total: 500 }));
        if (g.id === "likes") most = Math.max(most, Number(g.body.match(/\d+/)[0]));
      }
      return most || likes;
    };
    let likes = 30;
    for (let w = 0; w < 52; w += 1) likes = topOf(likes);
    expect(likes).toBeLessThan(20000);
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
