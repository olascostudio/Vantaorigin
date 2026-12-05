import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Pricing a book threw "api.put is not a function" for as long as this
// screen existed, so nothing it does after a successful save had ever
// run. Fixing that made three quieter faults reachable, and the first of
// them wrote a price onto the wrong book without saying anything.

vi.mock("../data/AuthContext", () => ({ useAuth: () => ({ user: { username: "@artist" } }) }));

vi.mock("../data/books", async () => {
  const real = await vi.importActual("../data/books");
  return {
    ...real,
    listBooks: vi.fn(),
    loadBook: vi.fn(),
    quoteBook: vi.fn(),
    priceBook: vi.fn(),
  };
});

const { listBooks, loadBook, quoteBook, priceBook } = await import("../data/books");
const { default: StudioPricing } = await import("./StudioPricing.jsx");

const NIGERIA = {
  countryCode: "NG",
  name: "Nigeria",
  currency: "NGN",
  printingMinor: 450000,
  deliveryMinor: 150000,
  floorMinor: 700000,
  estDaysMin: 2,
  estDaysMax: 4,
};

// The engine leaves the two fee fields out when it is asked without a
// price, and sends them when it is asked with one. That difference is
// what emptied the Fees column, so the stub has to keep it.
const unpriced = { countries: [{ ...NIGERIA }] };
const priced = (retailMinor) => ({
  countries: [
    {
      ...NIGERIA,
      gatewayFeeMinor: 21525,
      platformFeeMinor: 63500,
      creatorMinor: Number(retailMinor) - 685025,
      belowFloor: Number(retailMinor) < NIGERIA.floorMinor,
      losesMoney: false,
    },
  ],
});

const book = (publicId, title, prices = []) => ({ publicId, title, pageCount: 180, prices });

const A = book("bk_a", "The Salt Road", [{ countryCode: "NG", retailMinor: 1435000 }]);
const B = book("bk_b", "Second Book");

beforeEach(() => {
  vi.clearAllMocks();
  listBooks.mockResolvedValue({ books: [A, B] });
  loadBook.mockImplementation(async (id) => (id === "bk_a" ? A : B));
  quoteBook.mockImplementation(async (_id, minor) => (minor ? priced(minor) : unpriced));
  priceBook.mockResolvedValue({ sellable: true, waitingOn: [] });
});

const show = () =>
  render(
    <MemoryRouter>
      <StudioPricing />
    </MemoryRouter>,
  );

const priceField = () => screen.getByLabelText("Your price for Nigeria");

describe("picking a different book", () => {
  it("does not carry the last book's price into an unpriced one", async () => {
    show();
    await waitFor(() => expect(priceField()).toHaveValue("14350"));

    fireEvent.change(screen.getByLabelText("Book"), { target: { value: "bk_b" } });

    await waitFor(() => expect(loadBook).toHaveBeenCalledWith("bk_b"));
    await waitFor(() => expect(priceField()).toHaveValue(""));
  });

  it("does not save the last book's price onto it when the field is left", async () => {
    show();
    await waitFor(() => expect(priceField()).toHaveValue("14350"));

    fireEvent.change(screen.getByLabelText("Book"), { target: { value: "bk_b" } });
    await waitFor(() => expect(priceField()).toHaveValue(""));

    fireEvent.blur(priceField());

    expect(priceBook).not.toHaveBeenCalled();
  });
});

describe("a row with no price yet", () => {
  it("says so in the fees column instead of leaving it blank", async () => {
    listBooks.mockResolvedValue({ books: [B] });
    loadBook.mockResolvedValue(B);
    show();

    const fees = await screen.findByText("Not set", { selector: "td span" });
    expect(fees).toBeInTheDocument();
  });

  it("fills the fees in once a price is typed", async () => {
    listBooks.mockResolvedValue({ books: [B] });
    loadBook.mockResolvedValue(B);
    show();
    await waitFor(() => expect(priceField()).toHaveValue(""));

    fireEvent.change(priceField(), { target: { value: "14350" } });

    // 21,525 + 63,500 kobo
    await waitFor(() => expect(screen.getByText("₦850.25")).toBeInTheDocument());
  });
});

describe("a price under the floor", () => {
  it("names the price it is refusing, rather than starting mid-sentence", async () => {
    listBooks.mockResolvedValue({ books: [B] });
    loadBook.mockResolvedValue(B);
    show();
    await waitFor(() => expect(priceField()).toHaveValue(""));

    fireEvent.change(priceField(), { target: { value: "100" } });

    const said = await screen.findByRole("alert");
    expect(said).toHaveTextContent("₦100 is below the ₦7,000 floor");
  });

  it("does not send a save it has already said it will refuse", async () => {
    listBooks.mockResolvedValue({ books: [B] });
    loadBook.mockResolvedValue(B);
    show();
    await waitFor(() => expect(priceField()).toHaveValue(""));

    fireEvent.change(priceField(), { target: { value: "100" } });
    await screen.findByRole("alert");
    fireEvent.blur(priceField());

    expect(priceBook).not.toHaveBeenCalled();
  });
});

describe("while a save is in flight", () => {
  it("says it is saving", async () => {
    let finish;
    priceBook.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    listBooks.mockResolvedValue({ books: [B] });
    loadBook.mockResolvedValue(B);
    show();
    await waitFor(() => expect(priceField()).toHaveValue(""));

    fireEvent.change(priceField(), { target: { value: "14350" } });
    await waitFor(() => expect(screen.getByText("₦850.25")).toBeInTheDocument());
    fireEvent.blur(priceField());

    expect(await screen.findByText("Saving...")).toBeInTheDocument();
    finish({ sellable: true, waitingOn: [] });
  });
});
