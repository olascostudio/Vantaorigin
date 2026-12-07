import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// The rail every Creator Studio screen sits in.
//
// It carried a "Back to the admin" card from the days when the admin was
// the only door into Studio, and the card said so. Invitations changed
// that: a creator we invite lands here directly, has never seen the admin
// and cannot open it, so the card was sending them to a page that answers
// "not found". What a person cannot use, they should not be shown.

vi.mock("../data/studio", () => ({ amIInStudio: vi.fn() }));
vi.mock("../assets/landing/hero/logo-mark.svg", () => ({ default: "logo.svg" }));

const { amIInStudio } = await import("../data/studio");
const { default: StudioShell } = await import("./StudioShell.jsx");

const show = () =>
  render(
    <StudioShell title="Payout account">
      <p>The screen</p>
    </StudioShell>,
    { wrapper: MemoryRouter }
  );

const adminCard = () => screen.queryByText("Back to the admin");

describe("The studio rail", () => {
  beforeEach(() => vi.clearAllMocks());

  it("draws the screen whoever is looking", async () => {
    amIInStudio.mockResolvedValue({ studio: true, admin: false });
    show();
    expect(screen.getByText("The screen")).toBeInTheDocument();
    // By role, because the rail links to this screen under the same words.
    expect(screen.getByRole("heading", { name: "Payout account" })).toBeInTheDocument();
  });

  it("offers the admin a way back to it", async () => {
    amIInStudio.mockResolvedValue({ studio: true, admin: true });
    show();
    await waitFor(() => expect(adminCard()).toBeInTheDocument());
    expect(adminCard().closest("a")).toHaveAttribute("href", "/admin");
  });

  // The one that matters.
  it("does not point an invited creator at a door they cannot open", async () => {
    amIInStudio.mockResolvedValue({ studio: true, admin: false });
    show();
    await waitFor(() => expect(screen.getByText("The screen")).toBeInTheDocument());
    expect(adminCard()).not.toBeInTheDocument();
  });

  // Not knowing is not a reason to offer it. The quiet answer is the safe
  // one: an admin loses a shortcut they have another way to, and a creator
  // is not sent somewhere they cannot go.
  it("shows nothing when the answer never comes", async () => {
    amIInStudio.mockRejectedValue(new Error("offline"));
    show();
    await waitFor(() => expect(screen.getByText("The screen")).toBeInTheDocument());
    expect(adminCard()).not.toBeInTheDocument();
  });

  it("does not flash the card before the answer arrives", () => {
    let settle;
    amIInStudio.mockReturnValue(new Promise((resolve) => (settle = resolve)));
    show();
    expect(adminCard()).not.toBeInTheDocument();
    settle({ studio: true, admin: true });
  });
});
