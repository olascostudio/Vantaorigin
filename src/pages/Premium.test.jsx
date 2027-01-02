import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

const auth = { user: null };
vi.mock("../data/AuthContext.jsx", () => ({ useAuth: () => auth }));
vi.mock("../data/creatorDashboard", () => ({ loadInterest: vi.fn(), registerInterest: vi.fn() }));
vi.mock("../data/premium", () => ({
  premiumOpen: vi.fn(),
  loadPremium: vi.fn(),
  checkPremium: vi.fn(),
  startCheckout: vi.fn(),
  managePremium: vi.fn(),
  goTo: vi.fn(),
}));
const { loadInterest, registerInterest } = await import("../data/creatorDashboard");
const { premiumOpen, loadPremium, checkPremium, startCheckout, managePremium, goTo } = await import(
  "../data/premium"
);
const { default: Premium } = await import("./Premium.jsx");

const Where = () => <p data-testid="where">{useLocation().search}</p>;
const show = (at = "/premium") =>
  render(
    <MemoryRouter initialEntries={[at]}>
      <Premium />
      <Where />
    </MemoryRouter>
  );
const free = { open: true, plan: "free", paid: null };
const paying = (extra) => ({
  open: true,
  plan: "premium",
  paid: { every: "month", until: "2027-02-02T12:00:00Z", ending: false, late: false, ...extra },
});

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = { id: "1", username: "ada" };
  auth.loading = false;
  loadPremium.mockResolvedValue({ ...free, open: false });
  premiumOpen.mockResolvedValue({ open: false });
  loadInterest.mockResolvedValue({ features: [] });
  registerInterest.mockResolvedValue({ ok: true });
  startCheckout.mockResolvedValue({ url: "https://polar.test/pay" });
  managePremium.mockResolvedValue({ url: "https://polar.test/portal" });
});

describe("before payments open", () => {
  it("shows both prices, and says nothing is charged yet", async () => {
    show();
    expect(screen.getByText("$5")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Yearly"));
    expect(screen.getByText("$50")).toBeInTheDocument();
    expect(screen.getByText("Two months free.")).toBeInTheDocument();
    expect(await screen.findByText(/Nothing to pay yet/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/[\u2013\u2014]/);
    await screen.findByText("You’re on Free");
  });

  it("sends a stranger to log in, and back", () => {
    auth.user = null;
    show();
    expect(screen.getByRole("link", { name: "Log in to join the list" })).toHaveAttribute(
      "href",
      "/signin?next=/premium"
    );
    expect(screen.getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/signup");
    expect(loadPremium).not.toHaveBeenCalled();
  });

  it("takes a name down once, and says when that failed", async () => {
    registerInterest.mockRejectedValueOnce(new Error("No connection"));
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Tell me when it opens" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No connection");
    fireEvent.click(screen.getByRole("button", { name: "Tell me when it opens" }));
    fireEvent.click(await screen.findByRole("button", { name: "You’re on the list" }));
    expect(screen.getByText("You’re on the list.")).toBeInTheDocument();
    expect(registerInterest).toHaveBeenCalledTimes(2);
  });

  it("claims nothing when the server never answered", async () => {
    loadPremium.mockRejectedValue(new Error("down"));
    show();
    expect(screen.queryByText("Tell me when it opens")).toBeNull();
    expect(await screen.findByRole("button", { name: "Check again" })).toBeInTheDocument();
    expect(screen.queryByText(/You’re on Free|Nothing to pay|Tell me when/)).toBeNull();
  });
});

describe("paying", () => {
  beforeEach(() => {
    loadPremium.mockResolvedValue(free);
    premiumOpen.mockResolvedValue({ open: true });
  });

  it("goes to the payment page for what was picked, once", async () => {
    show();
    fireEvent.click(screen.getByLabelText("Yearly"));
    const button = await screen.findByRole("button", { name: "Upgrade to Premium" });
    expect(screen.getByText(/Renews until you cancel/)).toBeInTheDocument();
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(goTo).toHaveBeenCalledWith("https://polar.test/pay"));
    expect(startCheckout.mock.calls).toEqual([["year"]]);
  });

  it("says why when the payment page would not open", async () => {
    startCheckout.mockRejectedValue(new Error("We can’t reach the payment page right now."));
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Upgrade to Premium" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("can’t reach the payment page");
    expect(screen.getByRole("button", { name: "Upgrade to Premium" })).toBeInTheDocument();
  });

  it("asks a stranger to log in first", async () => {
    auth.user = null;
    show();
    expect(await screen.findByRole("link", { name: "Log in to upgrade" })).toBeInTheDocument();
  });

  it("turns Premium on when they come back, and tidies the address", async () => {
    checkPremium.mockResolvedValue(paying());
    show("/premium?paid=1");
    expect(screen.getByText("Turning on Premium…")).toBeInTheDocument();
    expect(await screen.findByText(/You’re on Premium. Go make some noise/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("where")).toBeEmptyDOMElement());
    expect(screen.getByRole("button", { name: "Manage Premium" })).toBeInTheDocument();
  });

  it("is not undone by an older answer that arrives late", async () => {
    let late;
    loadPremium.mockReturnValue(new Promise((done) => (late = done)));
    checkPremium.mockResolvedValue(paying());
    show("/premium?paid=1");
    await screen.findByText(/Go make some noise/);
    late(free);
    await Promise.resolve();
    expect(await screen.findByRole("button", { name: "Manage Premium" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Upgrade to Premium" })).toBeNull();
  });

  it("never invites a second payment while the first is on its way", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    checkPremium.mockResolvedValue(free);
    show("/premium?paid=1");
    expect(screen.queryByRole("button", { name: "Upgrade to Premium" })).toBeNull();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await screen.findByText(/don’t pay again/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check again" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Upgrade to Premium" })).toBeNull();
    vi.useRealTimers();
  });
});

describe("already on Premium", () => {
  it("says when it renews and opens the page to change it", async () => {
    loadPremium.mockResolvedValue(paying({ every: "year" }));
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Manage Premium" }));
    expect(screen.getByText(/^Renews on .*2027\.$/)).toBeInTheDocument();
    expect(screen.getByText("$50")).toBeInTheDocument();
    await waitFor(() => expect(goTo).toHaveBeenCalledWith("https://polar.test/portal"));
  });

  it("says how long is left after cancelling, and when a card fails", async () => {
    loadPremium.mockResolvedValue(paying({ ending: true }));
    const { unmount } = show();
    expect(await screen.findByText(/Premium is yours until/)).toBeInTheDocument();
    unmount();
    loadPremium.mockResolvedValue(paying({ late: true }));
    show();
    expect(await screen.findByText(/Update your card/)).toBeInTheDocument();
  });

  it("does not say it renews while it is paused", async () => {
    loadPremium.mockResolvedValue({ ...paying(), plan: "free" });
    show();
    expect(await screen.findByText("Your Premium is paused.")).toBeInTheDocument();
  });

  it("sells nothing to somebody given it", async () => {
    loadPremium.mockResolvedValue({ open: true, plan: "premium", paid: null });
    show();
    expect(await screen.findByRole("link", { name: "You’re on Premium" })).toBeInTheDocument();
    expect(screen.queryByText(/Renews|opens soon/)).toBeNull();
  });
});

describe("arriving and leaving", () => {
  // Chrome's scrollTo hands back a promise. Returned from an effect, it is
  // taken for the cleanup and leaving the page blanks the whole site.
  it("can be left again", () => {
    const scroll = vi.spyOn(window, "scrollTo").mockReturnValue(Promise.resolve());
    const { unmount } = show();
    expect(scroll).toHaveBeenCalledWith(0, 0);
    expect(() => unmount()).not.toThrow();
    scroll.mockRestore();
  });

  it("waits to know who is here", () => {
    auth.user = null;
    auth.loading = true;
    show();
    expect(screen.queryByText(/Log in to/)).toBeNull();
  });
});
