import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import WeeklyReport from "./WeeklyReport.jsx";

// The report's three shapes, rendered. The copy functions have their own
// tests; these prove the screen actually uses them, because the preview is
// fixed to one busy week and the branches that matter most, a second week
// and a week where nothing happened, were not reachable from it at all.

const week = (over = {}) => ({
  weekNumber: 1,
  range: "23 Nov to 29 Nov 2026",
  name: "Ola",
  handle: "Vtgshadowscribe",
  gained: 12,
  total: 148,
  likes: 34,
  characters: 2,
  highlights: 3,
  lost: 1,
  topCharacter: "Urokojin",
  topLikes: 19,
  ...over,
});

const quiet = week({
  weekNumber: 7,
  gained: 0,
  lost: 0,
  likes: 0,
  characters: 0,
  highlights: 0,
  topCharacter: null,
  topLikes: 0,
});

describe("The weekly report, week one", () => {
  it("introduces itself and leads with the gain", () => {
    render(<WeeklyReport week={week()} />);
    expect(screen.getByText(/this is your first weekly report/)).toBeTruthy();
    expect(screen.getByText("You gained")).toBeTruthy();
    expect(screen.getByText("12 subscribers")).toBeTruthy();
    expect(screen.getByText("148 in total. 1 person left.")).toBeTruthy();
  });

  it("carries the masthead rather than the name as type", () => {
    const { container } = render(<WeeklyReport week={week()} />);
    const img = container.querySelector('img[src="/emails/masthead.png"]');
    expect(img).toBeTruthy();
    expect(img.getAttribute("alt")).toBe("VantaOrigin");
  });
});

describe("The weekly report, every week after the first", () => {
  it("stops saying first", () => {
    render(<WeeklyReport week={week({ weekNumber: 2 })} />);
    expect(screen.queryByText(/first weekly report/)).toBeNull();
  });

  it("drops the clause about leaving when nobody left", () => {
    render(<WeeklyReport week={week({ weekNumber: 2, lost: 0, total: 152 })} />);
    expect(screen.getByText("152 in total.")).toBeTruthy();
    expect(screen.queryByText(/person left|people left/)).toBeNull();
  });
});

describe("The weekly report, a week where nothing happened", () => {
  it("does not put a zero under a headline", () => {
    render(<WeeklyReport week={quiet} />);
    expect(screen.queryByText("You gained")).toBeNull();
    expect(screen.queryByText("0 subscribers")).toBeNull();
    expect(screen.getByText("You have")).toBeTruthy();
    expect(screen.getByText("148 subscribers")).toBeTruthy();
    expect(screen.getByText("No change this week.")).toBeTruthy();
  });

  it("still sets a goal, because a quiet week is when one is worth having", () => {
    render(<WeeklyReport week={quiet} />);
    expect(screen.getByText("Your goal this week")).toBeTruthy();
  });

  it("removes the busiest character panel rather than fill it with a zero", () => {
    render(<WeeklyReport week={quiet} />);
    expect(screen.queryByText("Your busiest character")).toBeNull();
    expect(screen.queryByText(/0 likes/)).toBeNull();
  });

  it("still offers the way out", () => {
    render(<WeeklyReport week={quiet} />);
    expect(screen.getByText("Turn off weekly reports")).toBeTruthy();
  });
});

describe("The weekly report sets a goal rather than recapping attention", () => {
  it("asks for something, in the widest box on the page", () => {
    render(<WeeklyReport week={week()} />);
    expect(screen.getByText("Your goal this week")).toBeTruthy();
    expect(screen.queryByText("One thing to try this week")).toBeNull();
  });

  it("leaves the reporting to the row that reports", () => {
    render(<WeeklyReport week={week()} />);
    expect(screen.getByText("Your busiest character")).toBeTruthy();
    expect(screen.getByText("Urokojin")).toBeTruthy();
    expect(screen.getByText("19 likes")).toBeTruthy();
  });

  it("renders a goal for every week without breaking", () => {
    for (let weekNumber = 1; weekNumber <= 25; weekNumber += 1) {
      const { container, unmount } = render(<WeeklyReport week={week({ weekNumber })} />);
      expect(container.textContent).toContain("Your goal this week");
      expect(container.textContent).not.toContain("NaN");
      expect(container.textContent).not.toContain("undefined");
      unmount();
    }
  });
});

describe("The weekly report, somebody's first like", () => {
  it("does not render 1 likes anywhere on the page", () => {
    const { container } = render(
      <WeeklyReport week={week({ likes: 1, topLikes: 1, total: 1, gained: 1, lost: 0 })} />
    );
    expect(container.textContent).not.toContain("1 likes");
    expect(container.textContent).not.toContain("1 subscribers");
    expect(screen.getByText("1 subscriber")).toBeTruthy();
    expect(screen.getByText("1 like")).toBeTruthy();
  });
});
