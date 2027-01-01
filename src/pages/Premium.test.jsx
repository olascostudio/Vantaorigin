import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const auth = { user: null };
vi.mock("../data/AuthContext.jsx", () => ({ useAuth: () => auth }));
vi.mock("../data/creatorDashboard", () => ({
  loadEmails: vi.fn(),
  loadInterest: vi.fn(),
  registerInterest: vi.fn(),
}));
const { loadEmails, loadInterest, registerInterest } = await import("../data/creatorDashboard");
const { default: Premium } = await import("./Premium.jsx");

const show = () => render(<MemoryRouter><Premium /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = { username: "ada" };
  auth.loading = false;
  loadEmails.mockResolvedValue({ allowance: { plan: "free" } });
  loadInterest.mockResolvedValue({ features: [] });
  registerInterest.mockResolvedValue({ ok: true });
});

describe("the Premium page", () => {
  it("shows both prices, and says nothing is charged yet", async () => {
    show();
    expect(screen.getByText("$5")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Yearly"));
    expect(screen.getByText("$50")).toBeInTheDocument();
    expect(screen.getByText("Two months free.")).toBeInTheDocument();
    expect(screen.getByText(/Nothing to pay yet/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/[\u2013\u2014]/);
    await screen.findByText("You’re on Free");
  });

  it("sends a stranger to log in, and asks the server nothing", () => {
    auth.user = null;
    show();
    expect(screen.getByRole("link", { name: "Log in to join the list" })).toHaveAttribute("href", "/signin?next=/premium");
    expect(screen.getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/signup");
    expect(loadEmails).not.toHaveBeenCalled();
  });

  it("takes a name down once, and says when that failed", async () => {
    registerInterest.mockRejectedValueOnce(new Error("No connection"));
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Tell me when it opens" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No connection");
    fireEvent.click(screen.getByRole("button", { name: "Tell me when it opens" }));
    expect(await screen.findByRole("button", { name: "You’re on the list" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("You’re on the list.");
    fireEvent.click(screen.getByRole("button", { name: "You’re on the list" }));
    expect(registerInterest).toHaveBeenCalledTimes(2);
    expect(registerInterest).toHaveBeenLastCalledWith("premium");
  });

  // Chrome's scrollTo hands back a promise. Returned from an effect, it is
  // taken for the cleanup and leaving the page blanks the whole site.
  it("can be left again", () => {
    const scroll = vi.spyOn(window, "scrollTo").mockReturnValue(Promise.resolve());
    const { unmount } = show();
    expect(scroll).toHaveBeenCalledWith(0, 0);
    expect(() => unmount()).not.toThrow();
    scroll.mockRestore();
  });

  it("claims no plan until the server has named one", async () => {
    loadEmails.mockRejectedValue(new Error("Accept the rules first"));
    show();
    expect(screen.queryByText("Tell me when it opens")).toBeNull();
    expect(await screen.findByRole("link", { name: "Go to your hub" })).toBeInTheDocument();
    expect(screen.queryByText("You’re on Free")).toBeNull();
  });

  it("waits to know who is here", () => {
    auth.user = null;
    auth.loading = true;
    show();
    expect(screen.queryByText("Log in to join the list")).toBeNull();
  });

  it("does not sell Premium to somebody who has it", async () => {
    loadEmails.mockResolvedValue({ allowance: { plan: "premium" } });
    show();
    expect(await screen.findByRole("link", { name: "You’re on Premium" })).toBeInTheDocument();
    expect(screen.queryByText(/opens soon/)).toBeNull();
  });
});
