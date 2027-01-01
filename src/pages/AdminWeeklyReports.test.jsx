import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { WeeklyReports } from "./Admin.jsx";

const last = { range: "28 Dec 2026 to 3 Jan 2027", sent: 42, waiting: 0, missed: 0, failed: 1, skipped: 0 };

describe("the weekly reports line", () => {
  it("says how the latest week went, leaving out what is nought", () => {
    render(<WeeklyReports on last={last} />);
    expect(screen.getByText("28 Dec 2026 to 3 Jan 2027: 42 sent, 1 failed.")).toBeInTheDocument();
    expect(screen.queryByText(/Sending is off/)).not.toBeInTheDocument();
  });

  it("does not call a letter waiting once it is too late", () => {
    render(<WeeklyReports on last={{ ...last, failed: 0, missed: 3 }} />);
    expect(screen.getByText(/42 sent, 3 not sent in time\.$/)).toBeInTheDocument();
  });

  it("says when they start, and when they will not", () => {
    render(<WeeklyReports on={false} last={null} />);
    expect(screen.getByText(/None yet/)).toBeInTheDocument();
    expect(screen.getByText(/Sending is off/)).toBeInTheDocument();
  });
});
