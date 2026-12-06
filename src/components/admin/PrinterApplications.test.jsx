import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";

// Deciding whether a print shop works with us.
//
// Two things here are not cosmetic. The invitation token comes back once
// and is never readable again, because we keep only its hash, so a screen
// that loses it costs somebody a withdrawn invite and a new one. And a
// reviewer decides whether this is a real shop, which does not need
// somebody's national identification number on screen to do.

vi.mock("../../data/printerApplications", async () => {
  const real = await vi.importActual("../../data/printerApplications");
  return {
    ...real,
    loadApplications: vi.fn(),
    decideApplication: vi.fn(),
  };
});

const { loadApplications, decideApplication, against, naira } = await import(
  "../../data/printerApplications"
);
const { default: PrinterApplications } = await import("./PrinterApplications.jsx");

const SHOP = {
  id: "app-1",
  status: "waiting",
  tradingName: "iPrints Yaba",
  email: "shop@example.test",
  phone: "0803 555 0110",
  where: "Yaba, Lagos",
  countryCode: "NG",
  kind: "company",
  who: "iPrints Nigeria Limited",
  registration: "RC 1234567",
  identified: true,
  formats: ["comic", "a5"],
  pages: { from: 8, to: 320 },
  turnaroundDays: 2,
  prices: {
    monoMinor: 1800,
    colourMinor: 5500,
    saddleMinor: 40000,
    perfectMinor: 90000,
    packMinor: 25000,
  },
  presses: "Konica Minolta AccurioPress C4070",
  street: "14 Herbert Macaulay Way",
  askFor: "Chidi",
};

const show = () => render(<PrinterApplications />);
const card = (name) => screen.getByText(name).closest("article");

beforeEach(() => {
  vi.clearAllMocks();
  loadApplications.mockResolvedValue([SHOP]);
});

describe("The printer application queue", () => {
  it("shows what waits, and asks the API for that", async () => {
    show();
    await screen.findByText("iPrints Yaba");
    expect(loadApplications).toHaveBeenCalledWith("waiting");
    expect(screen.getByText(/shop@example.test/)).toBeInTheDocument();
  });

  it("says when nobody is waiting rather than showing an empty list", async () => {
    loadApplications.mockResolvedValue([]);
    show();
    expect(await screen.findByText("Nobody is waiting")).toBeInTheDocument();
  });

  it("asks again when the filter changes", async () => {
    show();
    await screen.findByText("iPrints Yaba");
    fireEvent.click(screen.getByRole("button", { name: "Approved" }));
    await waitFor(() => expect(loadApplications).toHaveBeenCalledWith("approved"));
  });

  it("says a refusal rather than an empty screen", async () => {
    loadApplications.mockRejectedValue(new Error("nope"));
    show();
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not read the queue/i);
  });

  // The identification is said, never shown. The API already withholds the
  // number; this makes sure the screen would not print one if it arrived.
  it("says identification was given without printing it", async () => {
    loadApplications.mockResolvedValue([{ ...SHOP, nin: "12345678901" }]);
    show();
    await screen.findByText("iPrints Yaba");
    fireEvent.click(screen.getByRole("button", { name: "Everything they sent" }));

    expect(screen.getByText("Given")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("12345678901");
  });

  it("puts a quoted price beside our guide", async () => {
    loadApplications.mockResolvedValue([
      { ...SHOP, prices: { ...SHOP.prices, monoMinor: 2900 } },
    ]);
    show();
    await screen.findByText("iPrints Yaba");
    fireEvent.click(screen.getByRole("button", { name: "Everything they sent" }));

    expect(screen.getByText("₦29")).toBeInTheDocument();
    expect(screen.getByText("+61%")).toBeInTheDocument();
    // And the ones that match it say so rather than showing a bare zero.
    expect(screen.getAllByText("at guide").length).toBeGreaterThan(0);
  });

  // Approving creates a shop and an invitation, and deciding again is
  // refused, so a stray click is not something we can take back.
  it("does not approve on one click", async () => {
    show();
    await screen.findByText("iPrints Yaba");
    fireEvent.click(within(card("iPrints Yaba")).getByRole("button", { name: "Approve" }));

    expect(decideApplication).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: /Yes, approve and make the invitation/ })
    ).toBeInTheDocument();
  });

  it("sends the decision and the note once it is confirmed", async () => {
    decideApplication.mockResolvedValue({ decided: "declined" });
    show();
    await screen.findByText("iPrints Yaba");

    fireEvent.change(screen.getByLabelText(/A note, for us/), {
      target: { value: "Too far from a courier." },
    });
    fireEvent.click(within(card("iPrints Yaba")).getByRole("button", { name: "Decline" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, decline it" }));

    await waitFor(() =>
      expect(decideApplication).toHaveBeenCalledWith("app-1", "declined", "Too far from a courier.")
    );
  });

  it("shows no invitation link for a decline, because there is none", async () => {
    decideApplication.mockResolvedValue({ decided: "declined" });
    show();
    await screen.findByText("iPrints Yaba");
    fireEvent.click(within(card("iPrints Yaba")).getByRole("button", { name: "Decline" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, decline it" }));

    await waitFor(() => expect(decideApplication).toHaveBeenCalled());
    expect(screen.queryByText(/Send them this link/)).not.toBeInTheDocument();
  });

  // The one that matters.
  it("shows the invitation link once, and says it is once", async () => {
    decideApplication.mockResolvedValue({
      decided: "approved",
      printer: { id: "p1", name: "iPrints Yaba" },
      email: "shop@example.test",
      token: "a-token-returned-once",
    });
    show();
    await screen.findByText("iPrints Yaba");
    fireEvent.click(within(card("iPrints Yaba")).getByRole("button", { name: "Approve" }));
    fireEvent.click(
      screen.getByRole("button", { name: /Yes, approve and make the invitation/ })
    );

    const banner = await screen.findByRole("status");
    expect(banner).toHaveTextContent(/cannot be shown again/i);
    expect(banner).toHaveTextContent("shop@example.test");
    expect(banner).toHaveTextContent("/print/invite/a-token-returned-once");
    // And it says plainly that this is not the same as them accepting.
    expect(banner).toHaveTextContent(/Approving is not accepting/i);
  });

  it("keeps the link on screen until it is dismissed", async () => {
    decideApplication.mockResolvedValue({
      decided: "approved",
      printer: { name: "iPrints Yaba" },
      email: "shop@example.test",
      token: "a-token-returned-once",
    });
    show();
    await screen.findByText("iPrints Yaba");
    fireEvent.click(within(card("iPrints Yaba")).getByRole("button", { name: "Approve" }));
    fireEvent.click(
      screen.getByRole("button", { name: /Yes, approve and make the invitation/ })
    );

    const banner = await screen.findByRole("status");
    // A reload of the queue happens behind it and must not take it away.
    await waitFor(() => expect(loadApplications).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("status")).toBe(banner);

    fireEvent.click(screen.getByRole("button", { name: "I have sent it" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});

describe("Reading a quote", () => {
  it("compares against the guide, and says nothing when it cannot", () => {
    expect(against(1800, "monoMinor")).toBe(0);
    expect(against(2900, "monoMinor")).toBe(61);
    expect(against(900, "monoMinor")).toBe(-50);
    expect(against(undefined, "monoMinor")).toBe(null);
    expect(against(1800, "nonsense")).toBe(null);
  });

  it("writes kobo as naira, and nothing as nothing", () => {
    expect(naira(1800)).toBe("₦18");
    expect(naira(150000)).toBe("₦1,500");
    expect(naira(undefined)).toBe("");
    expect(naira(NaN)).toBe("");
  });
});

// Three holes a reviewer found after the above was written.
describe("What a reviewer found", () => {
  // The address deliberately does not contain the token: it did, and
  // every query for the token matched the email too.
  const approving = (name, token) => ({
    decided: "approved",
    printer: { name },
    email: "shop@example.test",
    token,
  });

  const links = () => screen.getAllByRole("status").map((one) => one.textContent);
  const linkWith = (token) => links().filter((text) => text.includes(token));

  beforeEach(() => {
    loadApplications.mockResolvedValue([
      SHOP,
      { ...SHOP, id: "app-2", tradingName: "Kano Press", email: "kano@example.test" },
    ]);
  });

  const approve = async (name) => {
    fireEvent.click(within(card(name)).getByRole("button", { name: "Approve" }));
    fireEvent.click(
      within(card(name)).getByRole("button", { name: /Yes, approve and make the invitation/ })
    );
  };

  // The worst of the three. The token exists nowhere else: we keep only
  // its hash, so a banner replaced is an invitation gone for good.
  it("approving a second shop does not throw away the first link", async () => {
    decideApplication
      .mockResolvedValueOnce(approving("iPrints Yaba", "token-one"))
      .mockResolvedValueOnce(approving("Kano Press", "token-two"));

    show();
    await screen.findByText("iPrints Yaba");

    await approve("iPrints Yaba");
    await waitFor(() => expect(linkWith("token-one")).toHaveLength(1));

    await approve("Kano Press");
    await waitFor(() => expect(linkWith("token-two")).toHaveLength(1));

    // Both still there, and both still readable.
    expect(screen.getAllByRole("status")).toHaveLength(2);
    expect(linkWith("token-one")).toHaveLength(1);
  });

  it("dismissing one link leaves the other alone", async () => {
    decideApplication
      .mockResolvedValueOnce(approving("iPrints Yaba", "token-one"))
      .mockResolvedValueOnce(approving("Kano Press", "token-two"));

    show();
    await screen.findByText("iPrints Yaba");
    await approve("iPrints Yaba");
    await waitFor(() => expect(linkWith("token-one")).toHaveLength(1));
    await approve("Kano Press");
    await waitFor(() => expect(linkWith("token-two")).toHaveLength(1));

    const first = screen
      .getAllByRole("status")
      .find((one) => one.textContent.includes("token-one"));
    fireEvent.click(within(first).getByRole("button", { name: "I have sent it" }));

    expect(linkWith("token-one")).toHaveLength(0);
    expect(linkWith("token-two")).toHaveLength(1);
  });

  // A string is falsy only when empty, so `|| []` let one through to
  // .join and took the whole admin tab down.
  it("a malformed row does not take the screen down with it", async () => {
    loadApplications.mockResolvedValue([
      { ...SHOP, formats: "comic", pages: {}, prices: undefined, who: null },
    ]);
    show();
    await screen.findByText("iPrints Yaba");
    fireEvent.click(screen.getByRole("button", { name: "Everything they sent" }));

    // Still standing, and saying nothing rather than saying nonsense.
    expect(screen.getByText("iPrints Yaba")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("undefined");
  });

  it("a slow answer for a filter you left does not overwrite the one you chose", async () => {
    let releaseFirst;
    loadApplications
      .mockImplementationOnce(
        () => new Promise((resolve) => (releaseFirst = () => resolve([SHOP])))
      )
      .mockResolvedValueOnce([
        { ...SHOP, id: "app-9", tradingName: "Only Approved", status: "approved" },
      ]);

    show();
    fireEvent.click(screen.getByRole("button", { name: "Approved" }));
    await screen.findByText("Only Approved");

    // The first request finally answers, with the list nobody is looking at.
    releaseFirst();
    await waitFor(() => expect(loadApplications).toHaveBeenCalledTimes(2));
    expect(screen.getByText("Only Approved")).toBeInTheDocument();
    expect(screen.queryByText("iPrints Yaba")).not.toBeInTheDocument();
  });
  // The one-time link, and a button that must not lie about it.
  //
  // writeText rejects on its own whenever the page is not a secure
  // context, which is what an admin screen opened over http from another
  // machine on the network is. The button used to call it, ignore the
  // promise, and say "Copied" regardless. Somebody reads that, clicks "I
  // have sent it", and the only readable copy of the invitation is gone.
  it("says Copied only when the clipboard actually took it", async () => {
    decideApplication.mockResolvedValueOnce(approving("iPrints Yaba", "token-one"));
    const writeText = vi.fn().mockRejectedValue(new Error("not a secure context"));
    const held = navigator.clipboard;
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

    try {
      show();
      await screen.findByText("iPrints Yaba");
      await approve("iPrints Yaba");
      await waitFor(() => expect(linkWith("token-one")).toHaveLength(1));

      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

      await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining("token-one")));
      expect(screen.queryByRole("button", { name: "Copied" })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
      expect(screen.getByText(/would not let us reach the clipboard/)).toBeInTheDocument();

      // And the link itself is still on the screen to be copied by hand.
      expect(linkWith("token-one")).toHaveLength(1);
    } finally {
      Object.defineProperty(navigator, "clipboard", { value: held, configurable: true });
    }
  });

  it("and says Copied when it did", async () => {
    decideApplication.mockResolvedValueOnce(approving("iPrints Yaba", "token-one"));
    const writeText = vi.fn().mockResolvedValue(undefined);
    const held = navigator.clipboard;
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

    try {
      show();
      await screen.findByText("iPrints Yaba");
      await approve("iPrints Yaba");
      await waitFor(() => expect(linkWith("token-one")).toHaveLength(1));

      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

      await screen.findByRole("button", { name: "Copied" });
      expect(screen.queryByText(/would not let us reach the clipboard/)).not.toBeInTheDocument();
    } finally {
      Object.defineProperty(navigator, "clipboard", { value: held, configurable: true });
    }
  });

  // What the shop can be given, said on the screen rather than left to the
  // admin to work out. A shop that ticked three formats and got one band
  // looks broken until something explains the other two.
  it("says which rates are waiting to be confirmed, and what was dropped", async () => {
    decideApplication.mockResolvedValueOnce({
      ...approving("iPrints Yaba", "token-one"),
      costs: {
        made: [
          {
            formatSlug: "comic-6625x1025",
            unitCostMinor: 40000,
            perPageMinor: 5500,
            packagingMinor: 25000,
          },
        ],
        skipped: [
          { applied: "a5", why: "we do not sell that shape yet" },
          { applied: "trade", why: "it runs to 828 pages and they make 8 to 320" },
        ],
      },
    });

    show();
    await screen.findByText("iPrints Yaba");
    await approve("iPrints Yaba");

    await screen.findByText(/One set of rates is waiting for you to confirm/);
    expect(screen.getByText("comic-6625x1025")).toBeInTheDocument();
    expect(screen.getByText(/2 formats it ticked/)).toBeInTheDocument();
    expect(screen.getByText(/we do not sell that shape yet/)).toBeInTheDocument();
    expect(screen.getByText(/they make 8 to 320/)).toBeInTheDocument();

    // The whole reason the bands land switched off: approving a shop and
    // changing what printing costs are two decisions, and the screen has to
    // say so or somebody will think the first one did the second.
    expect(screen.getByText(/saved but not in use/)).toBeInTheDocument();
    expect(screen.getByText(/moves the price floor/)).toBeInTheDocument();
  });

  // The case that matters most: approved, and able to do nothing. Saying
  // nothing here would leave somebody waiting for an order that cannot come.
  it("says plainly when nothing the shop ticked could be used", async () => {
    decideApplication.mockResolvedValueOnce({
      ...approving("Kano Press", "token-two"),
      costs: {
        made: [],
        skipped: [{ applied: "a5", why: "we do not sell that shape yet" }],
      },
    });

    show();
    await screen.findByText("Kano Press");
    await approve("Kano Press");

    await screen.findByText(/Nothing they ticked turned into rates we can use/);
    expect(screen.getByText(/no order will be routed their way/)).toBeInTheDocument();
    // And the invitation is still the point of the panel.
    expect(linkWith("token-two")).toHaveLength(1);
  });

  // An older response, or one from a decline, carries no costs at all. The
  // panel should simply not mention them.
  it("says nothing about costs when the response carries none", async () => {
    decideApplication.mockResolvedValueOnce(approving("iPrints Yaba", "token-one"));

    show();
    await screen.findByText("iPrints Yaba");
    await approve("iPrints Yaba");

    await waitFor(() => expect(linkWith("token-one")).toHaveLength(1));
    expect(screen.queryByText(/waiting for you to confirm/)).not.toBeInTheDocument();
    expect(screen.queryByText(/turned into rates we can use/)).not.toBeInTheDocument();
  });
});
